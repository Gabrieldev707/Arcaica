export const emptyChatStream=()=>({active:false,requestId:'',messageId:'',conversationId:'',text:'',round:0,closed:[]});

export function applyChatNotice(state,event,notice,scope){
 if(!notice||notice.agentId!==scope.agentId||notice.conversationId!==scope.conversationId)return state;
 if(event==='arcadia://chat-started'){
  if(state.closed.includes(notice.requestId)||(state.active&&state.requestId!==notice.requestId))return state;
  return {...state,active:true,requestId:notice.requestId,messageId:notice.messageId,conversationId:notice.conversationId,text:'',round:0};
 }
 if(!state.active||state.requestId!==notice.requestId||state.messageId!==notice.messageId)return state;
 if(event==='arcadia://chat-round'&&Number.isInteger(notice.round)&&notice.round>state.round)return {...state,round:notice.round,text:''};
 if(event==='arcadia://chat-delta'&&(state.round<0||(notice.round??0)===state.round))return {...state,round:notice.round??0,text:state.text+(notice.delta||'')};
 if(event==='arcadia://chat-finished')return {...state,active:false,closed:[...state.closed,notice.requestId].slice(-32)};
 return state;
}
export function reconcileChatStream(state,view,scope){
 const turn=view?.turn;if(!turn||turn.agentId!==scope.agentId||turn.conversationId!==scope.conversationId)return state;
 if(['COMPLETE','FAILED','CANCELLED'].includes(turn.state)){
  return {...state,active:false,requestId:turn.requestId,messageId:turn.messageId,conversationId:turn.conversationId,closed:[...new Set([...state.closed,state.requestId,turn.requestId].filter(Boolean))].slice(-32)};
 }
 if(state.closed.includes(turn.requestId))return state;
 if(state.requestId===turn.requestId)return {...state,active:true};
 return {...state,active:true,requestId:turn.requestId,messageId:turn.messageId,conversationId:turn.conversationId,round:-1,text:''};
}
