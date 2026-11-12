use crate::{domain::{AppError,AppResult},domain::permission::{ApprovalRequest,Authorization,Decision,IntentContext},repositories::{agent,context,github,history,permission,project,tool_execution}};
use rusqlite::{Connection,Transaction,TransactionBehavior};
use serde::Serialize;
use sha2::{Digest,Sha256};

#[derive(Debug,Clone,Copy,Serialize)]
#[serde(rename_all="camelCase")]
pub struct ReadToolDefinition { pub key:&'static str,pub description:&'static str,pub params:&'static [&'static str] }
/// Tool arguments by parameter name (every value is text).
pub type ToolArgs=std::collections::BTreeMap<String,String>;
const READ_TOOLS:&[ReadToolDefinition]=&[
    ReadToolDefinition{key:"project.read",description:"Read current Project identity",params:&[]},
    ReadToolDefinition{key:"memory.read",description:"Read scoped local memory",params:&[]},
    ReadToolDefinition{key:"task.read",description:"Read scoped local tasks",params:&[]},
    ReadToolDefinition{key:"note.read",description:"Read scoped local notes",params:&[]},
    ReadToolDefinition{key:"calendar.read",description:"Read scoped local calendar items",params:&[]},
    ReadToolDefinition{key:"files.read",description:"Read scoped local file references",params:&[]},
    ReadToolDefinition{key:"activity.read",description:"Read scoped local activity",params:&[]},
    ReadToolDefinition{key:"github.read",description:"Read cached public GitHub metadata from this Project",params:&[]},
    ReadToolDefinition{key:"repo.overview",description:"Read this Project's repository: its contract and commands, README head, git branch and top folder",params:&[]},
    ReadToolDefinition{key:"repo.list",description:"List one folder of this Project's repository (path relative to the repository root)",params:&["path"]},
    ReadToolDefinition{key:"repo.read",description:"Read one text file of this Project's repository (path relative to the repository root)",params:&["path"]},
    ReadToolDefinition{key:"command.runs",description:"Read this Project's latest contract command runs, their status and the end of their output",params:&[]},
    ReadToolDefinition{key:"command.request",description:"Ask the user to run one command declared in this Project's contract, by its key. It runs only if the user approves",params:&["key"]},
    ReadToolDefinition{key:"agent.directory",description:"List the Agents of the other linked projects you can write to, with what their projects provide and need",params:&[]},
    ReadToolDefinition{key:"agent.inbox",description:"Read the messages other projects' Agents sent you, and the status of the ones you sent",params:&[]},
    ReadToolDefinition{key:"agent.message",description:"Write to another project's Agent (to = its contract id from agent_directory). Messages are logged for the user and never run anything",params:&["to","text"]},
    ReadToolDefinition{key:"capability.links",description:"Read what your project needs and provides, which projects provide your needs, whether the user approved each link, and the MCP tools of approved links",params:&[]},
    ReadToolDefinition{key:"capability.call",description:"Ask to call one MCP tool of the project that provides a capability you need, through an approved link. input is a JSON object with the tool's arguments. It runs only after the user approves this exact call",params:&["capability","tool","input"]},
    ReadToolDefinition{key:"capability.calls",description:"Read your project's latest capability calls, their status and results",params:&[]},
];
/// Tools whose ASK needs no separate approval request: the record they create (a command card, a held message)
/// is what the user approves.
const ASK_IS_APPROVAL:&[&str]=&["command.request","agent.message","capability.call"];
pub fn valid_arg(arg:&str)->bool { !arg.trim().is_empty()&&arg.len()<=super::project_agent::MAX_ARG&&!arg.chars().any(char::is_control) }
/// Free text (a message) may have line breaks and is longer; every other argument is a short single line.
fn valid_value(param:&str,value:&str)->bool {
    let long=match param {"text"=>super::agent_mail::MAX_BODY,"input"=>super::capability::MAX_INPUT,_=>return valid_arg(value)};
    !value.trim().is_empty()&&value.chars().count()<=long&&!value.chars().any(|c|c.is_control()&&c!='\n'&&c!='\t'&&c!='\r')
}
/// Exactly the tool's parameters, each with a valid value.
pub fn valid_args(tool:&ReadToolDefinition,args:&ToolArgs)->bool {
    args.len()==tool.params.len()&&tool.params.iter().all(|param|args.get(*param).is_some_and(|value|valid_value(param,value)))
}
fn tool(key:&str)->Option<&'static ReadToolDefinition> { READ_TOOLS.iter().find(|tool|tool.key==key) }

#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct ToolResult {
    pub status:&'static str,
    pub items:Vec<serde_json::Value>,
    pub context:Option<IntentContext>,
    pub approval:Option<ApprovalRequest>,
}
impl ToolResult {
    fn denied()->Self { Self{status:"DENIED",items:Vec::new(),context:None,approval:None} }
    fn pending(context:IntentContext,approval:ApprovalRequest)->Self { Self{status:"PENDING",items:Vec::new(),context:Some(context),approval:Some(approval)} }
    fn read(items:Vec<serde_json::Value>)->Self { Self{status:"READ",items,context:None,approval:None} }
}

pub struct ToolRuntime;
impl ToolRuntime {
    /// Internal source tools are bounded and share the source grant authority.
    /// They are not added to a model's tool allowlist in the memory-only block.
    fn workspace_subject(conn:&Connection,agent_id:&str)->AppResult<(String,String)> {
        crate::domain::validation::id(agent_id)?;
        let actor=agent::get(conn,agent_id)?.ok_or(AppError::NotFound)?;
        if actor.status!="ENABLED"||!["READY","RUNNING","WAITING"].contains(&actor.runtime_state.as_str()){return Err(AppError::InvalidState)}
        let project_id=actor.project_id.ok_or(AppError::PermissionDenied)?;
        if project::status(conn,&project_id)?.as_deref()!=Some("ACTIVE"){return Err(AppError::PermissionDenied)}
        let subject=crate::repositories::access::for_agent(conn,agent_id)?.ok_or(AppError::PermissionDenied)?;
        Ok((subject,project_id))
    }
    pub fn search_workspace(conn:&Connection,agent_id:&str,query:&crate::domain::workspace::KnowledgeQuery)->AppResult<Vec<crate::domain::workspace::KnowledgeHit>> {
        let (subject,project)=Self::workspace_subject(conn,agent_id)?;
        if query.project_ids.iter().any(|id|id!=&project){return Err(AppError::PermissionDenied)}
        let mut query=query.clone();query.project_ids=vec![project];
        super::knowledge_search::KnowledgeSearch::search(conn,&subject,&query)
    }
    pub async fn read_workspace(db:crate::db::Db,agent_id:String,reference:crate::domain::workspace::SourceRef,approval:Option<(String,String)>)->AppResult<super::knowledge_search::SourceReading> {
        let r=reference.clone();
        let subject=db.run_service(move|c|{
            let (subject,project)=Self::workspace_subject(c,&agent_id)?;
            if r.project_id.as_deref()!=Some(project.as_str()){return Err(AppError::PermissionDenied)}
            Ok(subject)
        }).await?;
        super::knowledge_search::KnowledgeSearch::read_authorized(db,subject,reference,approval).await
    }
    pub fn registry()->&'static [ReadToolDefinition] { READ_TOOLS }
    pub fn execute(conn:&mut Connection,agent_id:&str,key:&str)->AppResult<ToolResult> { Self::execute_args(conn,agent_id,key,&ToolArgs::new()) }
    /// `arg` is the one argument of tools that take one (a repository path, a command key).
    pub fn execute_with(conn:&mut Connection,agent_id:&str,key:&str,arg:Option<&str>)->AppResult<ToolResult> {
        let mut args=ToolArgs::new();
        if let (Some(param),Some(arg))=(tool(key).and_then(|tool|tool.params.first()),arg) { args.insert((*param).into(),arg.into()); }
        else if arg.is_some() { return Err(AppError::InvalidInput); }
        Self::execute_args(conn,agent_id,key,&args)
    }
    pub fn execute_args(conn:&mut Connection,agent_id:&str,key:&str,args:&ToolArgs)->AppResult<ToolResult> {
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if crate::repositories::conversation::pending_for_agent(&tx,agent_id)? { return Err(AppError::Conflict); }
        let (result,_)=Self::execute_in_tx(&tx,agent_id,key,args,"v1",false)?;
        tx.commit()?;
        Ok(result)
    }
    pub(crate) fn execute_in_tx(tx:&Transaction<'_>,agent_id:&str,key:&str,args:&ToolArgs,revision:&str,model_turn:bool)->AppResult<(ToolResult,IntentContext)> {
        if !READ_TOOLS.iter().any(|tool|tool.key==key) { return Err(AppError::InvalidInput); }
        crate::domain::validation::id(agent_id)?;
        let actor=agent::get(&tx,agent_id)?.ok_or(AppError::NotFound)?;
        if actor.status!="ENABLED"||actor.runtime_state!=if model_turn {"RUNNING"}else{"READY"} { return Err(AppError::InvalidState); }
        let target=Self::target_for(&tx,&actor,key,args)?;
        let context=super::PermissionService::begin_in_tx(&tx,agent_id,actor.project_id.as_deref(),key,"",&target,revision)?;
        let now=chrono::Utc::now().to_rfc3339();
        tool_execution::begin(&tx,&context.operation_id,agent_id,actor.project_id.as_deref(),key,&now)?;
        let result=match super::PermissionService::evaluate(&tx,agent_id,actor.project_id.as_deref(),key,"")? {
            Decision::Deny=>{
                permission::finish_intent(&tx,&context.operation_id,"FAILED",&now)?;
                tool_execution::finish(&tx,&context.operation_id,"DENIED",0,0,&now)?;
                agent::set_runtime_presence(&tx,agent_id,"READY","BLOCKED","PERMISSION",Some("Read tool denied"),&now)?;
                history::record_change(&tx,"TOOL_READ_DENIED",actor.project_id.as_deref(),Some(agent_id),"Leitura negada",&now)?;
                ToolResult::denied()
            }
            Decision::Ask if ASK_IS_APPROVAL.contains(&key)=>Self::read_in_tx(&tx,&actor,key,args,true,&context)?,
            Decision::Ask=>{
                let approval=super::PermissionService::request_in_tx(&tx,&context,"Read local data")?;
                tool_execution::waiting(&tx,&context.operation_id,&now)?;
                agent::set_runtime_presence(&tx,agent_id,"WAITING","BLOCKED","PERMISSION",Some("Approval required"),&now)?;
                ToolResult::pending(context.clone(),approval)
            }
            Decision::Allow=>Self::read_in_tx(&tx,&actor,key,args,false,&context)?,
        };
        Ok((result,context))
    }
    pub fn resume(conn:&mut Connection,context:&IntentContext)->AppResult<ToolResult> {
        if context.revision!="v1" { return Err(AppError::InvalidInput); }
        let tx=conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let result=Self::resume_in_tx(&tx,context,false)?;
        tx.commit()?;Ok(result)
    }
    pub(crate) fn resume_in_tx(tx:&Transaction<'_>,context:&IntentContext,model_turn:bool)->AppResult<ToolResult> {
        // Only tools with at most one argument can wait for an approval: the target carries that argument.
        let params=tool(&context.capability_key).map(|tool|tool.params).unwrap_or(&[]);
        let prefix=format!("tool:{}:",context.capability_key);
        let mut args=ToolArgs::new();
        if let (&[param],Some(arg))=(params,context.target.strip_prefix(prefix.as_str()).filter(|arg|valid_arg(arg))) { args.insert(param.into(),arg.into()); }
        let target_shape=if context.capability_key=="github.read" {
            context.target.strip_prefix("tool:github.read:").is_some_and(|digest|digest.len()==64&&digest.bytes().all(|b|b.is_ascii_hexdigit()))
        }else if !params.is_empty() {params.len()==1&&args.len()==1}else{context.target==format!("tool:{}",context.capability_key)};
        if !READ_TOOLS.iter().any(|tool|tool.key==context.capability_key)||!target_shape||(!model_turn&&context.revision!="v1")||!context.scope_key.is_empty() { return Err(AppError::InvalidInput); }
        let actor=agent::get(&tx,&context.agent_id)?.ok_or(AppError::NotFound)?;
        if actor.status!="ENABLED"||actor.project_id!=context.project_id||!["READY","WAITING"].contains(&actor.runtime_state.as_str()) { return Err(AppError::InvalidState); }
        let authorization=super::PermissionService::authorize_in_tx(&tx,context)?;
        if authorization!=Authorization::Denied && context.capability_key=="github.read" {
            let same_target=match Self::target_for(&tx,&actor,"github.read",&ToolArgs::new()) {
                Ok(target)=>target==context.target,
                Err(AppError::Unavailable)=>false,
                Err(error)=>return Err(error),
            };
            if !same_target {
                if actor.runtime_state=="WAITING" { Self::cancel_waiting_in_tx(&tx,&actor,context)?; }
                return Ok(ToolResult::denied());
            }
        }
        let result=match authorization {
            Authorization::Allow=>Self::read_in_tx(&tx,&actor,&context.capability_key,&args,false,context)?,
            Authorization::Denied=>{
                if actor.runtime_state=="WAITING" {
                    Self::cancel_waiting_in_tx(&tx,&actor,context)?;
                }
                ToolResult::denied()
            },
            Authorization::Pending=>{
                let approval=permission::approval_for_operation(&tx,&context.operation_id)?.ok_or(AppError::Conflict)?;
                if approval.status=="DENIED"||approval.status=="CANCELLED"||approval.expires_at<=chrono::Utc::now().to_rfc3339() {
                    Self::cancel_waiting_in_tx(&tx,&actor,context)?;
                    ToolResult::denied()
                } else { ToolResult::pending(context.clone(),approval) }
            }
        };
        Ok(result)
    }
    fn cancel_waiting_in_tx(tx:&Transaction<'_>,actor:&crate::domain::Agent,context:&IntentContext)->AppResult<()> {
        let now=chrono::Utc::now().to_rfc3339();
        if let Some(approval)=permission::approval_for_operation(tx,&context.operation_id)? {
            if approval.status=="PENDING" {
                permission::resolve_approval(tx,&approval.id,false,&now)?;
                crate::repositories::personal::dismiss_approval_notification(tx,&approval.id,&now)?;
            }
        }
        permission::finish_intent(tx,&context.operation_id,"CANCELLED",&now)?;
        tool_execution::finish(tx,&context.operation_id,"CANCELLED",0,0,&now)?;
        agent::set_runtime_presence(tx,&actor.id,"READY","BLOCKED","PERMISSION",Some("Read tool no longer authorized"),&now)?;
        history::record_change(tx,"TOOL_READ_DENIED",actor.project_id.as_deref(),Some(&actor.id),"Leitura local não autorizada",&now)?;
        Ok(())
    }
    fn target_for(conn:&Connection,actor:&crate::domain::Agent,key:&str,args:&ToolArgs)->AppResult<String> {
        let definition=tool(key).ok_or(AppError::InvalidInput)?;
        if !valid_args(definition,args) { return Err(AppError::InvalidInput); }
        if let Some(first)=definition.params.first() { return Ok(format!("tool:{key}:{}",args[*first].trim())); }
        if key!="github.read" { return Ok(format!("tool:{key}")); }
        let project_id=actor.project_id.as_deref().ok_or(AppError::Unavailable)?;
        let mut ids:Vec<String>=github::list(conn,project_id)?.into_iter().filter(|binding|binding.status=="ACTIVE").map(|binding|binding.id).collect();
        if ids.is_empty() { return Err(AppError::Unavailable); }
        ids.sort();
        let digest=Sha256::digest(ids.join(":").as_bytes());
        Ok(format!("tool:github.read:{digest:x}"))
    }
    /// `held`: the rule was ASK for a tool whose record is the approval (the record waits for the user).
    fn read_in_tx(tx:&Transaction<'_>,actor:&crate::domain::Agent,key:&str,args:&ToolArgs,held:bool,context:&IntentContext)->AppResult<ToolResult> {
        let items:Vec<serde_json::Value>=match key {
            "project.read"=>{
                actor.project_id.as_deref().map(|id|project::get(tx,id)).transpose()?.flatten()
                    .into_iter().map(|p|serde_json::json!({"id":p.id,"name":p.name,"status":p.status})).collect()
            }
            "memory.read"=>context::memories(tx,&actor.id,actor.project_id.as_deref())?.into_iter().map(Self::datum).collect(),
            "task.read"=>context::tasks(tx,&actor.id,actor.project_id.as_deref())?.into_iter().map(Self::datum).collect(),
            "note.read"=>context::notes(tx,&actor.id,actor.project_id.as_deref())?.into_iter().map(Self::datum).collect(),
            "calendar.read"=>context::calendar(tx,&actor.id,actor.project_id.as_deref())?.into_iter().map(Self::datum).collect(),
            "files.read"=>context::files(tx,&actor.id,actor.project_id.as_deref())?.into_iter().map(Self::datum).collect(),
            "activity.read"=>context::activities(tx,&actor.id,actor.project_id.as_deref())?.into_iter().map(Self::datum).collect(),
            "github.read"=>{
                let project_id=actor.project_id.as_deref().ok_or(AppError::Unavailable)?;
                // Explicit local binding identity; this is not fetched repository statistics.
                let mut items:Vec<serde_json::Value>=github::list(tx,project_id)?.into_iter().filter(|binding|binding.status=="ACTIVE").take(4).map(|binding|serde_json::json!({"id":binding.id,"kind":"REPOSITORY_BINDING","source":"ARCADIA_REPOSITORY_BINDING","repository":format!("{}/{}",binding.owner,binding.repo),"url":format!("https://github.com/{}/{}",binding.owner,binding.repo)})).collect();
                items.extend(github::list_active_cached_items_for_project(tx,project_id,12)?.into_iter().map(|entry|serde_json::json!({"id":entry.item.external_id,"kind":entry.item.kind,"content":entry.item.title,"source":"GITHUB_PUBLIC_CACHE","repository":format!("{}/{}",entry.owner,entry.repo),"state":entry.item.state,"url":entry.item.html_url,"updatedAt":entry.item.updated_at})));
                items
            },
            "repo.overview"|"repo.list"|"repo.read"|"command.runs"|"command.request"=>Self::project_items(tx,actor,key,args.values().next().map(|v|v.trim()).unwrap_or(""))?,
            "agent.directory"=>super::AgentMailService::directory(tx,&actor.id)?,
            "capability.links"=>super::CapabilityService::links_for_agent(tx,actor.project_id.as_deref().ok_or(AppError::Unavailable)?)?,
            "capability.calls"=>super::CapabilityService::calls_for_project(tx,actor.project_id.as_deref().ok_or(AppError::Unavailable)?)?,
            "capability.call"=>{
                let project=actor.project_id.as_deref().ok_or(AppError::Unavailable)?;
                match super::CapabilityService::request_call_in_tx(tx,&actor.id,project,args["capability"].trim(),args["tool"].trim(),&args["input"])? {
                    Ok(c)=>vec![serde_json::json!({"kind":"CAPABILITY_CALL","id":c.id,"capability":c.capability,"provider":c.provider_name,"tool":c.tool,"status":c.status,"note":"Waiting for the user's approval; it has not run. Read the result later with capability_calls."})],
                    Err(reason)=>vec![serde_json::json!({"kind":"REFUSED","tool":key,"argument":args["capability"].trim(),"reason":reason})],
                }
            },
            "agent.inbox"=>super::AgentMailService::inbox_in_tx(tx,&actor.id)?,
            "agent.message"=>match super::AgentMailService::send_in_tx(tx,&actor.id,&args["to"],&args["text"],held)? {
                Ok(m)=>vec![serde_json::json!({"kind":"MESSAGE","id":m.id,"to":args["to"].trim(),"status":m.status,"note":if held {"Held until the user approves it."} else {"Delivered. The other Agent reads it when it checks agent_inbox."}})],
                Err(reason)=>vec![serde_json::json!({"kind":"REFUSED","tool":key,"argument":args["to"].trim(),"reason":reason})],
            },
            _=>return Err(AppError::InvalidInput),
        };
        let mut bounded=Vec::new();
        // Reserve the complete protocol envelope, not just the item array.
        let budget=super::model_turn::MAX_TOOL_BYTES-512;
        if key == "agent.inbox" {
            // Mail receipts are transactional with this payload. Never replace acknowledged items.
            // Fail closed (rolling the transaction back) if a future inbox change exceeds the envelope.
            if serde_json::to_vec(&items).map_err(|_|AppError::Internal)?.len() > budget { return Err(AppError::Internal); }
            bounded = items;
        } else {
            for mut item in items {
                if serde_json::to_vec(&item).map_err(|_|AppError::Internal)?.len()>budget/2 {
                    if let Some(content)=item.get_mut("content").filter(|v|v.is_string()) {
                        let text=content.as_str().unwrap_or_default().chars().take(1000).collect::<String>();*content=serde_json::Value::String(text);
                        item["truncated"]=serde_json::json!(true);
                    } else {item=serde_json::json!({"kind":"TRUNCATED","note":"Result item exceeded the output budget; narrow the request."});}
                }
                bounded.push(item);
                if serde_json::to_vec(&bounded).map_err(|_|AppError::Internal)?.len()>budget {
                    bounded.pop();
                    while serde_json::to_vec(&bounded).map_err(|_|AppError::Internal)?.len()>budget-256 {bounded.pop();}
                    bounded.push(serde_json::json!({"kind":"TRUNCATED","note":"More items are available; narrow the request."}));break;
                }
            }
        }
        let now=chrono::Utc::now().to_rfc3339();
        permission::finish_intent(tx,&context.operation_id,"COMPLETED",&now)?;
        let result_bytes=serde_json::to_vec(&bounded).map_err(|_|AppError::Internal)?.len();
        tool_execution::finish(tx,&context.operation_id,"COMPLETED",bounded.len(),result_bytes,&now)?;
        agent::set_runtime_presence(tx,&actor.id,"READY","SUCCESS","RUNTIME",None,&now)?;
        history::record_change(tx,"TOOL_READ",actor.project_id.as_deref(),Some(&actor.id),"Leitura local concluída",&now)?;
        Ok(ToolResult::read(bounded))
    }
    /// The Agent's own repository and contract commands. Expected refusals (a hidden path, a missing file, a
    /// command already pending) are answered to the Agent as an item, not as a failed turn.
    fn project_items(tx:&Transaction<'_>,actor:&crate::domain::Agent,key:&str,arg:&str)->AppResult<Vec<serde_json::Value>> {
        use super::ProjectAgentService as Repo;
        let project_id=actor.project_id.as_deref().ok_or(AppError::Unavailable)?;
        let outcome=match key {
            "repo.overview"=>Repo::overview(tx,project_id),
            "repo.list"=>Repo::list(tx,project_id,arg),
            "repo.read"=>Repo::read(tx,project_id,arg),
            "command.runs"=>Repo::runs(tx,project_id),
            _=>super::ProjectCommandService::request_in_tx(tx,project_id,arg,&actor.id,Some(&actor.id),None).map(|run|vec![serde_json::json!({"kind":"COMMAND_REQUEST","id":run.id,"command":run.command_key,"commandLine":run.command_line,"status":run.status,"note":"Waiting for the user's approval; it has not run. Use command_runs later to see the result."})]),
        };
        let refusal=|reason:&str|Ok(vec![serde_json::json!({"kind":"REFUSED","tool":key,"argument":arg,"reason":reason})]);
        match outcome {
            Ok(items)=>Ok(items),
            Err(AppError::PermissionDenied)=>refusal("This path is outside the repository or hidden (secrets, .git, dependencies, build output)."),
            Err(AppError::NotFound) if key=="command.request"=>refusal("The contract declares no command with this key."),
            Err(AppError::NotFound)=>refusal("Not found."),
            Err(AppError::InvalidInput)=>refusal("Not a readable text file or folder (binary, too large, or wrong kind)."),
            Err(AppError::Conflict)=>refusal("This command already has a request waiting or running."),
            Err(AppError::InvalidState)=>refusal("The project's contract is missing or invalid."),
            Err(error)=>Err(error),
        }
    }
    fn datum(value:context::ContextDatum)->serde_json::Value {
        serde_json::json!({"id":value.id,"kind":value.kind,"content":value.content.chars().take(2000).collect::<String>(),"source":value.source})
    }
}
