'use client';

import { useMemo, useState } from 'react';
import { FlaskConical, AlertTriangle } from 'lucide-react';
import { bubbleTrace } from '../../../lib/traces';
import { binarySearchRaw, classifyInput, summarizeTrace } from '../../../lib/metrics';

export default function WhatIfLabPage() {
  const [mode, setMode] = useState<'bubble'|'binary'>('bubble');
  const baseline = [2,5,8,12,16,23,38];
  const modified = mode === 'bubble' ? [2,5,12,8,16,23,38] : [45,12,89,3,27,64,18];
  const bubble = useMemo(() => ({ a:summarizeTrace(bubbleTrace(baseline)), b:summarizeTrace(bubbleTrace(modified)) }), [mode]);
  const target = 18;
  const binaryA = binarySearchRaw([...baseline, target].sort((a,b)=>a-b), target);
  const binaryB = binarySearchRaw(modified, target);
  const rows = mode === 'bubble'
    ? [['Comparisons', bubble.a.comparisons, bubble.b.comparisons], ['Swaps', bubble.a.swaps, bubble.b.swaps], ['Writes', bubble.a.writes, bubble.b.writes], ['Trace steps', bubble.a.traceSteps, bubble.b.traceSteps]]
    : [['Comparisons', binaryA.comparisons, binaryB.comparisons], ['Iterations', binaryA.iterations, binaryB.iterations], ['Result index', binaryA.found, binaryB.found]];

  return <div className="page-container">
    <header style={{marginBottom:20}}><div style={{display:'flex',gap:8,alignItems:'center'}}><FlaskConical size={24} style={{color:'#7c86f8'}}/><span className="eyebrow">CONTROLLED EXPERIMENTS</span></div><h1 className="heading-xl" style={{margin:'8px 0 6px'}}>What-If Lab</h1><p className="body-text">Change one important input property and compare the resulting execution behavior and metrics.</p></header>
    <div className="panel" style={{padding:18,marginBottom:20,display:'flex',gap:10}}><button className={mode==='bubble'?'btn-primary':'btn-secondary'} onClick={()=>setMode('bubble')}>Nearly-sorted Bubble Sort</button><button className={mode==='binary'?'btn-primary':'btn-secondary'} onClick={()=>setMode('binary')}>Break Binary Search precondition</button></div>
    {mode==='binary' && <div className="card" style={{borderColor:'#7f5a2d',marginBottom:16}}><AlertTriangle size={18} style={{color:'#ffb66f'}}/> <b>Precondition violation:</b> Binary Search requires sorted input. Modified input is <b>{classifyInput(modified)}</b>, so a fast-looking trace can still return the wrong answer.</div>}
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:18}}><div className="card"><b>Baseline</b><p className="text-muted">{baseline.join(', ')}</p></div><div className="card"><b>Modified experiment</b><p className="text-muted">{modified.join(', ')}</p></div></div>
    <div className="panel" style={{padding:20}}>{rows.map(([name,a,b]) => <div key={String(name)} style={{display:'grid',gridTemplateColumns:'1fr 120px 120px 100px',gap:12,padding:'10px 0',borderBottom:'1px solid #1e2637'}}><b>{name}</b><span>Baseline: {a}</span><span>Modified: {b}</span><span style={{color:Number(b)>Number(a)?'#ffb66f':'#64d98b'}}>Δ {Number(b)-Number(a)}</span></div>)}</div>
  </div>;
}
