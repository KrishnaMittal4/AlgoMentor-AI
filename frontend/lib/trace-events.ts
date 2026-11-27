export type TraceEventKind = 'comparison'|'swap'|'pointer_move'|'variable_change'|'condition'|'function_call'|'function_return'|'node_visit'|'edge_visit'|'runtime_error'|'state';
export type RawTraceStep = {step:number;line:number;type?:string;array?:number[];vars?:Record<string,unknown>;changed_vars?:Record<string,unknown>;condition?:{expression?:string;result?:boolean};message?:string};
export type TraceEvent = RawTraceStep & {kind:TraceEventKind};
export function normalizeTraceStep(s:RawTraceStep):TraceEvent {
  const t=(s.type||'').toLowerCase(), m=(s.message||'').toLowerCase();
  let kind:TraceEventKind='state';
  if(/error|exception|out.of.bounds|indexerror/.test(m)) kind='runtime_error';
  else if(t==='swap'||/swap/.test(m)) kind='swap';
  else if(s.condition) kind='condition';
  else if(t==='compare'||/compare/.test(m)) kind='comparison';
  else if(t==='visit'||/visit/.test(m)) kind='node_visit';
  else if(/edge/.test(m)) kind='edge_visit';
  else if(/call/.test(m)) kind='function_call';
  else if(/return/.test(m)) kind='function_return';
  else if(s.changed_vars&&Object.keys(s.changed_vars).length) kind='variable_change';
  else if(/left|right|mid|pointer|\bi\b|\bj\b/.test(m)) kind='pointer_move';
  return {...s,kind};
}
export const normalizeTrace=(steps:RawTraceStep[]=[]):TraceEvent[]=>steps.map(normalizeTraceStep);
