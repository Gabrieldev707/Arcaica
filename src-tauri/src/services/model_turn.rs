//! Bounded protocol state. Provider output is never policy or an executable path.
use super::{ModelRouterError,ModelOutput,ToolRuntime};
use serde::{Deserialize,Serialize};
use serde_json::{json,Value};
use std::collections::HashSet;

pub const MAX_TOOL_ROUNDS:usize=4;
pub const MAX_ARGUMENT_BYTES:usize=65536;
pub const MAX_TOOL_BYTES:usize=16384;
pub const MAX_TOTAL_TOOL_BYTES:usize=65536;
pub const MAX_TRANSCRIPT_BYTES:usize=262144;

#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
pub struct ModelToolCall {pub call_id:String,pub name:String,pub key:String,#[serde(default)] pub args:super::tool_runtime::ToolArgs}
impl ModelToolCall {
    pub fn validate(call_id:&str,name:&str,arguments:&str)->Result<Self,ModelRouterError> {
        if call_id.is_empty()||call_id.len()>128||!call_id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_')||arguments.len()>MAX_ARGUMENT_BYTES {
            return Err(ModelRouterError::InvalidToolCall);
        }
        let tool=ToolRuntime::registry().iter().find(|tool|tool.key.replace('.','_'.to_string().as_str())==name).ok_or(ModelRouterError::UnknownTool)?;
        let args:Value=serde_json::from_str(arguments).map_err(|_|ModelRouterError::InvalidToolCall)?;
        let object=args.as_object().ok_or(ModelRouterError::InvalidToolCall)?;
        let mut values=super::tool_runtime::ToolArgs::new();
        for (param,value) in object { values.insert(param.clone(),value.as_str().ok_or(ModelRouterError::InvalidToolCall)?.to_string()); }
        if !super::tool_runtime::valid_args(tool,&values) { return Err(ModelRouterError::InvalidToolCall); }
        for (param,value) in values.iter_mut() { if param!="text" { *value=value.trim().to_string(); } }
        Ok(Self{call_id:call_id.into(),name:name.into(),key:tool.key.into(),args:values})
    }
    /// The call's arguments as JSON (validated again at the execution boundary).
    pub fn arguments(&self)->String { json!(self.args).to_string()
    }
}

pub struct ProviderRound {pub text:String,pub calls:Vec<ModelToolCall>,pub output:Vec<Value>,pub input_tokens:i64,pub output_tokens:i64}
impl ProviderRound {
    pub fn parse(value:&Value)->Result<Self,ModelRouterError> {
        if serde_json::to_vec(value).map_err(|_|ModelRouterError::InvalidResponse)?.len()>131072||value["status"]!="completed" { return Err(ModelRouterError::InvalidResponse); }
        let output=value["output"].as_array().ok_or(ModelRouterError::InvalidResponse)?.clone();
        if output.len()>16 { return Err(ModelRouterError::InvalidResponse); }
        let mut calls=Vec::new();let mut text=String::new();
        for item in &output {
            match item["type"].as_str() {
                Some("function_call")=>calls.push(ModelToolCall::validate(
                    item["call_id"].as_str().ok_or(ModelRouterError::InvalidToolCall)?,
                    item["name"].as_str().ok_or(ModelRouterError::InvalidToolCall)?,
                    item["arguments"].as_str().ok_or(ModelRouterError::InvalidToolCall)?,
                )?),
                Some("message")=>{
                    if item["role"].as_str().is_some_and(|role|role!="assistant") { return Err(ModelRouterError::InvalidResponse); }
                    for part in item["content"].as_array().ok_or(ModelRouterError::InvalidResponse)? {
                        if part["type"]=="output_text" { text.push_str(part["text"].as_str().ok_or(ModelRouterError::InvalidResponse)?); }
                    }
                }
                Some("reasoning")=>{}, // opaque provider state; never rendered or logged
                _=>return Err(ModelRouterError::InvalidResponse),
            }
        }
        if calls.len()>1||text.len()>65536||(calls.is_empty()&&text.trim().is_empty()) { return Err(ModelRouterError::InvalidResponse); }
        let input_tokens=value["usage"]["input_tokens"].as_i64().ok_or(ModelRouterError::InvalidResponse)?;
        let output_tokens=value["usage"]["output_tokens"].as_i64().ok_or(ModelRouterError::InvalidResponse)?;
        if input_tokens<0||output_tokens<0 { return Err(ModelRouterError::InvalidResponse); }
        Ok(Self{text,calls,output,input_tokens,output_tokens})
    }
}
pub enum TurnStep {Tool(ModelToolCall),Complete(ModelOutput)}
pub struct ModelTurn {
    instructions:String,input:Vec<Value>,seen:HashSet<String>,pending:Option<String>,rounds:usize,total_tool_bytes:usize,input_tokens:i64,output_tokens:i64,
}
impl ModelTurn {
    pub fn new(instructions:&str,user:&str)->Result<Self,ModelRouterError> {
        if instructions.len()>32000||user.is_empty()||user.len()>65536 { return Err(ModelRouterError::InvalidInput); }
        Ok(Self{instructions:instructions.into(),input:vec![json!({"role":"user","content":user})],seen:HashSet::new(),pending:None,rounds:0,total_tool_bytes:0,input_tokens:0,output_tokens:0})
    }
    pub fn payload(&self,model:&str,max_output:i64)->Result<Value,ModelRouterError> {
        if self.pending.is_some() { return Err(ModelRouterError::InvalidState); }
        let tools:Vec<Value>=ToolRuntime::registry().iter().map(|tool|{
            let properties:serde_json::Map<String,Value>=tool.params.iter().map(|param|((*param).to_string(),json!({"type":"string"}))).collect();
            let parameters=json!({"type":"object","properties":properties,"required":tool.params,"additionalProperties":false});
            json!({"type":"function","name":tool.key.replace('.',"_"),"description":tool.description,"strict":true,"parameters":parameters})
        }).collect();
        let value=json!({"model":model,"instructions":self.instructions,"input":self.input,"tools":tools,"parallel_tool_calls":false,"max_output_tokens":max_output,"store":false,"stream":true,"include":["reasoning.encrypted_content"]});
        if serde_json::to_vec(&value).map_err(|_|ModelRouterError::InvalidInput)?.len()>MAX_TRANSCRIPT_BYTES { return Err(ModelRouterError::ContextLimit); }
        Ok(value)
    }
    pub fn accept(&mut self,round:ProviderRound)->Result<TurnStep,ModelRouterError> {
        if self.pending.is_some() { return Err(ModelRouterError::InvalidState); }
        self.input_tokens=self.input_tokens.checked_add(round.input_tokens).ok_or(ModelRouterError::ContextLimit)?;
        self.output_tokens=self.output_tokens.checked_add(round.output_tokens).ok_or(ModelRouterError::ContextLimit)?;
        if let Some(call)=round.calls.into_iter().next() {
            if self.rounds>=MAX_TOOL_ROUNDS||!self.seen.insert(call.call_id.clone()) { return Err(ModelRouterError::ToolLimit); }
            self.rounds+=1;self.pending=Some(call.call_id.clone());self.input.extend(round.output);
            Ok(TurnStep::Tool(call))
        }else{Ok(TurnStep::Complete(ModelOutput{text:round.text,input_tokens:self.input_tokens,output_tokens:self.output_tokens}))}
    }
    pub fn return_tool(&mut self,call_id:&str,result:Value)->Result<(),ModelRouterError> {
        if self.pending.as_deref()!=Some(call_id) { return Err(ModelRouterError::InvalidState); }
        let bytes=serde_json::to_vec(&result).map_err(|_|ModelRouterError::InvalidResponse)?;
        if bytes.len()>MAX_TOOL_BYTES||self.total_tool_bytes+bytes.len()>MAX_TOTAL_TOOL_BYTES { return Err(ModelRouterError::ToolLimit); }
        self.total_tool_bytes+=bytes.len();self.pending=None;
        self.input.push(json!({"type":"function_call_output","call_id":call_id,"output":String::from_utf8(bytes).map_err(|_|ModelRouterError::InvalidResponse)?}));
        Ok(())
    }
}
