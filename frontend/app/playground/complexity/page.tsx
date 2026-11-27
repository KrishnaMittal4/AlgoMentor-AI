'use client';

import { useMemo, useState } from 'react';
import { Activity, BarChart3 } from 'lucide-react';
import {
  binaryTrace,
  bubbleTrace,
  selectionSortTrace,
  insertionSortTrace,
  linearSearchTrace,
  twoPointersTrace,
  slidingWindowTrace,
} from '../../../lib/traces';
import { detectGrowth, summarizeTrace } from '../../../lib/metrics';
import { learningStore } from '../../../lib/learningStore';

type Algo = 'binary' | 'linear' | 'two_pointers' | 'sliding_window' | 'bubble' | 'selection' | 'insertion';

const ALGO_OPTIONS: Array<{ id: Algo; label: string; theoretical: string }> = [
  { id: 'binary', label: 'Binary Search', theoretical: 'O(log n)' },
  { id: 'linear', label: 'Linear Search', theoretical: 'O(n)' },
  { id: 'two_pointers', label: 'Two Pointers', theoretical: 'O(n)' },
  { id: 'sliding_window', label: 'Sliding Window', theoretical: 'O(n)' },
  { id: 'bubble', label: 'Bubble Sort', theoretical: 'O(n²)' },
  { id: 'selection', label: 'Selection Sort', theoretical: 'O(n²)' },
  { id: 'insertion', label: 'Insertion Sort', theoretical: 'O(n²)' },
];

export default function ComplexityLabPage() {
  const [algo, setAlgo] = useState<Algo>('binary');
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const isQuadratic = algo === 'bubble' || algo === 'selection' || algo === 'insertion';
  const sizes = isQuadratic ? [10, 20, 40, 80] : [16, 64, 256, 1024];
  const samples = useMemo(() => sizes.map(n => {
    const input = Array.from({ length: n }, (_, i) => isQuadratic ? n - i : i * 2);
    const steps =
      algo === 'bubble' ? bubbleTrace(input) :
      algo === 'selection' ? selectionSortTrace(input) :
      algo === 'insertion' ? insertionSortTrace(input) :
      algo === 'linear' ? linearSearchTrace(input, input[input.length - 1]) :
      algo === 'two_pointers' ? twoPointersTrace(input, input[0] + input[input.length - 1]) :
      algo === 'sliding_window' ? slidingWindowTrace(input, 3) :
      binaryTrace(input, input[input.length - 1]);
    const metrics = summarizeTrace(steps);
    return { n, operations: Math.max(1, metrics.comparisons || metrics.iterations), metrics };
  }), [algo, isQuadratic]);
  const observed = detectGrowth(samples);
  const currentMeta = ALGO_OPTIONS.find(a => a.id === algo) || ALGO_OPTIONS[0];
  const theoretical = currentMeta.theoretical;
  const max = Math.max(...samples.map(s => s.operations), 1);

  const answerQuiz = (choice: string) => {
    setQuizAnswer(choice);
    const correct = choice === theoretical;
    learningStore.submitEvent({
      event_type: correct ? 'QUIZ_CORRECT' : 'COMPLEXITY_MISUNDERSTANDING',
      algorithm: algo === 'bubble' ? 'bubble_sort' : 'binary_search',
      concept: 'complexity_analysis',
      outcome: correct ? 'success' : 'failure',
      source_feature: 'complexity',
    }).catch(() => {});
  };

  return <div className="page-container">
    <header style={{ marginBottom: 20 }}>
      <div style={{ display:'flex', gap:8, alignItems:'center' }}><Activity size={24} style={{color:'#7c86f8'}}/><span className="eyebrow">MEASURED COMPLEXITY</span></div>
      <h1 className="heading-xl" style={{margin:'8px 0 6px'}}>Complexity Lab</h1>
      <p className="body-text">Run deterministic traces at increasing input sizes and compare observed operation growth with theoretical Big-O.</p>
    </header>
    <div className="panel" style={{padding:18, marginBottom:20, display:'flex', gap:8, flexWrap:'wrap'}}>
      {ALGO_OPTIONS.map(opt => (
        <button key={opt.id} className={algo===opt.id?'btn-primary':'btn-secondary'} onClick={()=>{setAlgo(opt.id);setQuizAnswer(null)}}>
          {opt.label}
        </button>
      ))}
    </div>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginBottom:20}}>
      <div className="card"><span className="text-muted">Theoretical</span><h2>{theoretical}</h2></div>
      <div className="card"><span className="text-muted">Observed from traces</span><h2 style={{color: observed===theoretical?'#64d98b':'#ffb66f'}}>{observed}</h2></div>
    </div>
    <section className="panel" style={{padding:24}}>
      <h3 className="heading-md" style={{display:'flex',gap:8,alignItems:'center'}}><BarChart3 size={18}/>Measured comparisons</h3>
      {samples.map(s => <div key={s.n} style={{display:'grid',gridTemplateColumns:'90px 1fr 100px',gap:12,alignItems:'center',margin:'14px 0'}}>
        <b>N = {s.n}</b><div style={{height:14,background:'#151b29',borderRadius:8,overflow:'hidden'}}><div style={{height:'100%',width:`${Math.max(3,s.operations/max*100)}%`,background:'#7c86f8'}}/></div><code>{s.operations} comps</code>
      </div>)}
    </section>
    <section className="panel" style={{padding:20, marginTop:18}}>
      <span className="eyebrow">COMPLEXITY CHECK</span>
      <p className="body-text" style={{fontSize:13, margin:'8px 0 12px'}}>Based on the measured comparison growth above, what is the time complexity of {algo==='bubble'?'Bubble Sort':'Binary Search'}?</p>
      <div style={{display:'flex', gap:8, flexWrap:'wrap'}}>
        {['O(1)', 'O(log n)', 'O(n)', 'O(n²)'].map(opt => (
          <button key={opt} className={quizAnswer===opt ? (opt===theoretical ? 'btn-primary' : 'btn-secondary') : 'btn-secondary'}
            style={{borderColor: quizAnswer===opt ? (opt===theoretical ? '#64d98b' : '#f87171') : '#1e2637'}}
            onClick={()=>answerQuiz(opt)}>{opt}</button>
        ))}
      </div>
      {quizAnswer && (
        <p style={{fontSize:12, marginTop:10, color: quizAnswer===theoretical ? '#64d98b' : '#f87171'}}>
          {quizAnswer===theoretical ? `✓ Correct! ${theoretical} matches the observed trace growth.` : `✗ Not quite — observed growth is ${theoretical}.`}
        </p>
      )}
    </section>
  </div>;
}
