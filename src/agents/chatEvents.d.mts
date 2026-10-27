export interface ChatStream {active:boolean;requestId:string;messageId:string;conversationId:string;text:string;round:number;closed:string[]}
export interface ChatScope {agentId:string;conversationId:string}
export interface ChatNotice {agentId:string;conversationId:string;messageId:string;requestId:string;delta?:string|null;round?:number}
export function emptyChatStream():ChatStream;
export function applyChatNotice(state:ChatStream,event:string,notice:ChatNotice,scope:ChatScope):ChatStream;
export function reconcileChatStream(state:ChatStream,view:import('../backend/types').AgentTurnView|null,scope:ChatScope):ChatStream;
