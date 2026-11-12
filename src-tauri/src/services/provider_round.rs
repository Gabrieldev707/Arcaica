use super::{model_router::PreparedModel,model_turn::ProviderRound,ModelRouterError};
use serde_json::Value;
use std::{sync::atomic::{AtomicBool,Ordering},time::Duration};

/// No endpoint override, redirects or secret output. Cancellation drops in-flight HTTP.
pub async fn stream_round(prepared:&PreparedModel,payload:Value,cancel:&AtomicBool,on_delta:&mut (dyn FnMut(&str)+Send))->Result<ProviderRound,ModelRouterError> {
    let http={crate::infrastructure::http::init_tls();reqwest::Client::builder()}.timeout(Duration::from_secs(60)).redirect(reqwest::redirect::Policy::none()).user_agent("ArcadiaDesktop/0.1").build().map_err(|_|ModelRouterError::ProviderUnavailable)?;
    let key=std::str::from_utf8(prepared.secret()).map_err(|_|ModelRouterError::ProviderNotConfigured)?;
    let operation=async {
        let mut response=http.post("https://api.openai.com/v1/responses").bearer_auth(key).json(&payload).send().await.map_err(network_error)?;
        match response.status().as_u16() {
            200=>{},400|404=>return Err(ModelRouterError::InvalidModel),401|403=>return Err(ModelRouterError::ProviderNotConfigured),429=>return Err(ModelRouterError::RateLimited),500..=599=>return Err(ModelRouterError::ProviderUnavailable),_=>return Err(ModelRouterError::InvalidResponse),
        }
        let mut buffer=Vec::new();let mut total=0usize;let mut complete=None;let mut event_data=String::new();let mut text_bytes=0usize;
        while let Some(chunk)=response.chunk().await.map_err(network_error)? {
            total=total.saturating_add(chunk.len());if total>2097152 {return Err(ModelRouterError::InvalidResponse);}
            buffer.extend_from_slice(&chunk);
            while let Some(index)=buffer.iter().position(|byte|*byte==b'\n') {
                let line=buffer.drain(..=index).collect::<Vec<_>>();
                let line=std::str::from_utf8(&line).map_err(|_|ModelRouterError::InvalidResponse)?.trim_end_matches(['\r','\n']);
                if line.is_empty() {
                    if !event_data.is_empty()&&event_data!="[DONE]" {
                        let value:Value=serde_json::from_str(&event_data).map_err(|_|ModelRouterError::InvalidResponse)?;
                        match value["type"].as_str() {
                            Some("response.output_text.delta")=>{
                                let delta=value["delta"].as_str().ok_or(ModelRouterError::InvalidResponse)?;
                                text_bytes+=delta.len();if delta.len()>16384||text_bytes>65536 {return Err(ModelRouterError::InvalidResponse);}
                                if !cancel.load(Ordering::Acquire) {on_delta(delta);}
                            }
                            Some("response.completed")=>{
                                if complete.is_some(){return Err(ModelRouterError::InvalidResponse);}
                                complete=Some(ProviderRound::parse(&value["response"])?);
                            }
                            Some("response.failed")|Some("error")=>return Err(ModelRouterError::ProviderUnavailable),
                            Some("response.incomplete")=>return Err(ModelRouterError::InvalidResponse),
                            _=>{},
                        }
                    }
                    event_data.clear();
                }else if let Some(data)=line.strip_prefix("data:"){
                    if !event_data.is_empty(){event_data.push('\n');}
                    event_data.push_str(data.trim_start());if event_data.len()>262144 {return Err(ModelRouterError::InvalidResponse);}
                }
            }
            if buffer.len()>262144 {return Err(ModelRouterError::InvalidResponse);}
        }
        complete.ok_or(ModelRouterError::InvalidResponse)
    };
    let cancellation=async {loop {if cancel.load(Ordering::Acquire){break;}tokio::time::sleep(Duration::from_millis(40)).await;}};
    tokio::select! {biased; _=cancellation=>Err(ModelRouterError::Cancelled),result=operation=>result}
}
fn network_error(error:reqwest::Error)->ModelRouterError {if error.is_timeout(){ModelRouterError::Timeout}else{ModelRouterError::ProviderUnavailable}}
