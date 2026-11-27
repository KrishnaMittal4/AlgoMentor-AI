export type ExecutionSession={language:'cpp'|'python'|'java';code:string;input?:string;target?:number;trace:any;selectedStep?:number;source?:'practice'|'debugger'|'animator';savedAt:number};
const KEY='algomentor.execution.session.v2';
export function saveExecutionSession(s:Omit<ExecutionSession,'savedAt'>){if(typeof window!=='undefined')sessionStorage.setItem(KEY,JSON.stringify({...s,savedAt:Date.now()}));}
export function loadExecutionSession():ExecutionSession|null{if(typeof window==='undefined')return null;try{const v=sessionStorage.getItem(KEY);return v?JSON.parse(v):null}catch{return null}}
export function clearExecutionSession(){if(typeof window!=='undefined')sessionStorage.removeItem(KEY)}
