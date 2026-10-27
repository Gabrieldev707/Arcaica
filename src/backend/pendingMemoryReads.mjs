/** Ephemeral IPC receipts only. Backend state, approval and context seal remain authoritative. */
export class PendingMemoryReads {
 constructor(){this.receipts=new Map();}
 remember(agentId,receipt){if(receipt.context.agentId!==agentId)throw Error('Mismatched Agent receipt');this.receipts.set(agentId,receipt);}
 get(agentId,runtimeState){if(runtimeState!=='WAITING'){this.receipts.delete(agentId);return undefined}return this.receipts.get(agentId);}
 clear(agentId){this.receipts.delete(agentId);}
}
