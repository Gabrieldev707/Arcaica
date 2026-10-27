export type FormState='IDLE'|'DIRTY'|'VALIDATING'|'SAVING'|'SAVED'|'ERROR';
export function formState(state:FormState,event:'edit'|'validate'|'submit'|'success'|'failure'):FormState;
export class RequestEpoch{begin():number;current(value:number):boolean;}
