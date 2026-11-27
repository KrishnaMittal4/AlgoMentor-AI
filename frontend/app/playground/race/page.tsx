'use client';

import { useState, useEffect } from 'react';
import { Play, RotateCcw, Swords, Trophy, Zap, AlertCircle } from 'lucide-react';
import { classifyInput } from '../../../lib/metrics';

interface RaceResult {
  name: string;
  comparisons: number;
  swaps: number;
  timeComplexity: string;
  spaceComplexity: string;
  history: number[][];
  done: boolean;
}

export default function AlgorithmRacePage() {
  const [datasetType, setDatasetType] = useState<'random' | 'sorted' | 'reversed' | 'nearly_sorted' | 'duplicates'>('random');
  const [arraySize, setArraySize] = useState<number>(10);
  const [racing, setRacing] = useState(false);
  const [raceStep, setRaceStep] = useState(0);

  // Generate dataset
  const generateData = (): number[] => {
    const n = arraySize;
    if (datasetType === 'sorted') return Array.from({ length: n }, (_, i) => (i + 1) * 7);
    if (datasetType === 'reversed') return Array.from({ length: n }, (_, i) => (n - i) * 7);
    if (datasetType === 'duplicates') return Array.from({ length: n }, () => [12, 28, 45, 60][Math.floor(Math.random() * 4)]);
    if (datasetType === 'nearly_sorted') {
      const arr = Array.from({ length: n }, (_, i) => (i + 1) * 7);
      if (n > 3) {
        const tmp = arr[1]; arr[1] = arr[2]; arr[2] = tmp;
      }
      return arr;
    }
    // Random
    return Array.from({ length: n }, () => Math.floor(Math.random() * 85) + 10);
  };

  const [initialArray, setInitialArray] = useState<number[]>([]);
  const [bubbleState, setBubbleState] = useState<RaceResult>({
    name: 'Bubble Sort', comparisons: 0, swaps: 0, timeComplexity: 'O(n²)', spaceComplexity: 'O(1)', history: [], done: false
  });
  const [mergeState, setMergeState] = useState<RaceResult>({
    name: 'Merge Sort', comparisons: 0, swaps: 0, timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)', history: [], done: false
  });
  const [quickState, setQuickState] = useState<RaceResult>({
    name: 'Quick Sort', comparisons: 0, swaps: 0, timeComplexity: 'O(n log n)', spaceComplexity: 'O(log n)', history: [], done: false
  });

  const resetRace = () => {
    const data = generateData();
    setInitialArray(data);
    setRacing(false);
    setRaceStep(0);

    // Pre-calculate Bubble Sort frames
    const bArr = [...data];
    let bComps = 0, bSwaps = 0;
    const bHist: number[][] = [[...bArr]];
    for (let i = 0; i < bArr.length; i++) {
      for (let j = 0; j < bArr.length - i - 1; j++) {
        bComps++;
        if (bArr[j] > bArr[j + 1]) {
          bSwaps++;
          [bArr[j], bArr[j + 1]] = [bArr[j + 1], bArr[j]];
          bHist.push([...bArr]);
        }
      }
    }
    setBubbleState({ name: 'Bubble Sort', comparisons: bComps, swaps: bSwaps, timeComplexity: 'O(n²)', spaceComplexity: 'O(1)', history: bHist, done: false });

    // Pre-calculate Merge Sort frames
    const mArr = [...data];
    let mComps = 0, mSwaps = 0;
    const mHist: number[][] = [[...mArr]];
    const mergeSortSim = (arr: number[], start: number): number[] => {
      if (arr.length <= 1) return arr;
      const mid = Math.floor(arr.length / 2);
      const L = mergeSortSim(arr.slice(0, mid), start);
      const R = mergeSortSim(arr.slice(mid), start + mid);
      const merged: number[] = [];
      let i = 0, j = 0;
      while (i < L.length && j < R.length) {
        mComps++;
        if (L[i] <= R[j]) {
          merged.push(L[i++]);
        } else {
          mSwaps++;
          merged.push(R[j++]);
        }
      }
      while (i < L.length) merged.push(L[i++]);
      while (j < R.length) merged.push(R[j++]);
      for (let k = 0; k < merged.length; k++) mArr[start + k] = merged[k];
      mHist.push([...mArr]);
      return merged;
    };
    mergeSortSim(mArr, 0);
    setMergeState({ name: 'Merge Sort', comparisons: mComps, swaps: mSwaps, timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)', history: mHist, done: false });

    // Pre-calculate Quick Sort frames
    const qArr = [...data];
    let qComps = 0, qSwaps = 0;
    const qHist: number[][] = [[...qArr]];
    const quickSortSim = (lo: number, hi: number) => {
      if (lo >= hi) return;
      const pivot = qArr[hi];
      let i = lo;
      for (let j = lo; j < hi; j++) {
        qComps++;
        if (qArr[j] < pivot) {
          if (i !== j) {
            qSwaps++;
            [qArr[i], qArr[j]] = [qArr[j], qArr[i]];
            qHist.push([...qArr]);
          }
          i++;
        }
      }
      [qArr[i], qArr[hi]] = [qArr[hi], qArr[i]];
      qSwaps++;
      qHist.push([...qArr]);
      quickSortSim(lo, i - 1);
      quickSortSim(i + 1, hi);
    };
    quickSortSim(0, qArr.length - 1);
    setQuickState({ name: 'Quick Sort', comparisons: qComps, swaps: qSwaps, timeComplexity: 'O(n log n)', spaceComplexity: 'O(log n)', history: qHist, done: false });
  };

  useEffect(() => {
    resetRace();
  }, [datasetType, arraySize]);

  useEffect(() => {
    if (!racing) return;
    const interval = setInterval(() => {
      setRaceStep(prev => {
        const maxSteps = Math.max(bubbleState.history.length, mergeState.history.length, quickState.history.length);
        if (prev >= maxSteps - 1) {
          setRacing(false);
          return prev;
        }
        return prev + 1;
      });
    }, 180);
    return () => clearInterval(interval);
  }, [racing, bubbleState, mergeState, quickState]);

  const getCurrentArr = (hist: number[][]) => {
    if (!hist.length) return initialArray;
    const idx = Math.min(raceStep, hist.length - 1);
    return hist[idx];
  };

  return (
    <div className="page-container">
      <header style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Swords size={24} style={{ color: '#7c86f8' }} />
          <span className="eyebrow">HEAD-TO-HEAD BENCHMARK</span>
        </div>
        <h1 className="heading-xl" style={{ margin: '8px 0 6px' }}>Algorithm Race</h1>
        <p className="body-text">
          Run <b>Bubble Sort</b>, <b>Merge Sort</b>, and <b>Quick Sort</b> simultaneously on the exact same input.
          Metrics track algorithmic operations (comparisons and swaps), avoiding misleading browser micro-benchmarks.
        </p>
      </header>

      {/* Control Strip */}
      <div className="panel" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 24, padding: '14px 20px' }}>
        <label className="form-label">
          Dataset Distribution
          <select className="select" style={{ width: 170 }} value={datasetType} onChange={e => setDatasetType(e.target.value as any)}>
            <option value="random">Random Unsorted</option>
            <option value="sorted">Already Sorted</option>
            <option value="reversed">Reverse Sorted</option>
            <option value="nearly_sorted">Nearly Sorted</option>
            <option value="duplicates">Many Duplicates</option>
          </select>
        </label>
        <label className="form-label">
          Elements (N = {arraySize})
          <input type="range" min="6" max="16" value={arraySize} onChange={e => setArraySize(Number(e.target.value))} style={{ width: 120, accentColor: '#7c86f8' }} />
        </label>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
          <button className="btn-secondary" onClick={resetRace}>
            <RotateCcw size={15} /> Reset
          </button>
          <button className="btn-primary" onClick={() => setRacing(!racing)}>
            {racing ? 'Pause Race' : <><Play size={15} /> Start Race</>}
          </button>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 16, padding: '12px 16px', fontSize: 12 }}>
        <b>Measured input profile:</b> {classifyInput(initialArray)} · Metrics below come from the algorithms' actual simulated operations on this same input.
      </div>

      {/* 3-Way Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {/* Bubble Sort Card */}
        <div className="card" style={{ borderColor: raceStep >= bubbleState.history.length - 1 ? '#64d98b' : '#1e2637' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, margin: 0, fontWeight: 700 }}>{bubbleState.name}</h3>
            {raceStep >= bubbleState.history.length - 1 && (
              <span style={{ fontSize: 11, color: '#64d98b', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Trophy size={13} /> Completed
              </span>
            )}
          </div>
          <div style={{ height: 160, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 4, background: '#080b12', padding: 12, borderRadius: 8, marginBottom: 16 }}>
            {getCurrentArr(bubbleState.history).map((val, idx) => (
              <div key={idx} style={{ flex: 1, height: `${Math.min(100, Math.max(15, val))}%`, background: '#6875f5', borderRadius: '4px 4px 0 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', fontSize: 10, paddingTop: 3, color: '#fff' }}>
                {val}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Comparisons:</span> <b style={{ color: '#ffb66f' }}>{bubbleState.comparisons}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Swaps:</span> <b style={{ color: '#fca5a5' }}>{bubbleState.swaps}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Time:</span> <b style={{ color: '#9da7ff' }}>{bubbleState.timeComplexity}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Space:</span> <b style={{ color: '#9da7ff' }}>{bubbleState.spaceComplexity}</b>
            </div>
          </div>
        </div>

        {/* Merge Sort Card */}
        <div className="card" style={{ borderColor: raceStep >= mergeState.history.length - 1 ? '#64d98b' : '#1e2637' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, margin: 0, fontWeight: 700 }}>{mergeState.name}</h3>
            {raceStep >= mergeState.history.length - 1 && (
              <span style={{ fontSize: 11, color: '#64d98b', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Trophy size={13} /> Completed
              </span>
            )}
          </div>
          <div style={{ height: 160, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 4, background: '#080b12', padding: 12, borderRadius: 8, marginBottom: 16 }}>
            {getCurrentArr(mergeState.history).map((val, idx) => (
              <div key={idx} style={{ flex: 1, height: `${Math.min(100, Math.max(15, val))}%`, background: '#64d98b', borderRadius: '4px 4px 0 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', fontSize: 10, paddingTop: 3, color: '#090b12', fontWeight: 700 }}>
                {val}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Comparisons:</span> <b style={{ color: '#ffb66f' }}>{mergeState.comparisons}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Moves:</span> <b style={{ color: '#fca5a5' }}>{mergeState.swaps}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Time:</span> <b style={{ color: '#9da7ff' }}>{mergeState.timeComplexity}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Space:</span> <b style={{ color: '#9da7ff' }}>{mergeState.spaceComplexity}</b>
            </div>
          </div>
        </div>

        {/* Quick Sort Card */}
        <div className="card" style={{ borderColor: raceStep >= quickState.history.length - 1 ? '#64d98b' : '#1e2637' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 16, margin: 0, fontWeight: 700 }}>{quickState.name}</h3>
            {raceStep >= quickState.history.length - 1 && (
              <span style={{ fontSize: 11, color: '#64d98b', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Trophy size={13} /> Completed
              </span>
            )}
          </div>
          <div style={{ height: 160, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 4, background: '#080b12', padding: 12, borderRadius: 8, marginBottom: 16 }}>
            {getCurrentArr(quickState.history).map((val, idx) => (
              <div key={idx} style={{ flex: 1, height: `${Math.min(100, Math.max(15, val))}%`, background: '#f0abfc', borderRadius: '4px 4px 0 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', fontSize: 10, paddingTop: 3, color: '#090b12', fontWeight: 700 }}>
                {val}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Comparisons:</span> <b style={{ color: '#ffb66f' }}>{quickState.comparisons}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Swaps:</span> <b style={{ color: '#fca5a5' }}>{quickState.swaps}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Time:</span> <b style={{ color: '#9da7ff' }}>{quickState.timeComplexity}</b>
            </div>
            <div style={{ background: '#151b29', padding: '8px 10px', borderRadius: 6 }}>
              <span className="text-muted">Space:</span> <b style={{ color: '#9da7ff' }}>{quickState.spaceComplexity}</b>
            </div>
          </div>
        </div>
      </div>

      {/* Educational Insight Banner */}
      <div className="panel card-accent" style={{ marginTop: 24, display: 'flex', gap: 14, alignItems: 'center' }}>
        <AlertCircle size={22} style={{ color: '#ffb66f', flexShrink: 0 }} />
        <div>
          <b style={{ fontSize: 14, color: '#eef2ff' }}>Why Operation Counts Matter More Than Browser Timers:</b>
          <p className="body-text" style={{ fontSize: 13, marginTop: 4 }}>
            Browser execution times fluctuate due to JavaScript garbage collection, thread scheduling, and CPU throttling.
            Theoretical algorithm efficiency is evaluated by counting fundamental steps: comparisons and memory movements.
          </p>
        </div>
      </div>
    </div>
  );
}
