'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, Network, Table2, GitBranch, Terminal, ShieldAlert, Cpu, AlertTriangle, ArrowRight, Eye, Info } from 'lucide-react';
import { Step } from '../lib/traces';

export type VisualizerViewMode = 'STANDARD' | 'DETAILED' | 'MEMORY' | 'DEBUG';

interface VisualCanvasProps {
  step: Step;
  algId: string;
  currentCodeLine?: string;
  aiHighlights?: number[];
  aiNodeHighlights?: string[];
  traceMode?: string;
  traceBadge?: string;
  operationsSummary?: Record<string, number>;
  warnings?: string[];
}

export function VisualCanvas({
  step,
  algId,
  currentCodeLine,
  aiHighlights = [],
  aiNodeHighlights = [],
  traceMode,
  traceBadge,
  operationsSummary,
  warnings = [],
}: VisualCanvasProps) {
  const [viewMode, setViewMode] = useState<VisualizerViewMode>('STANDARD');

  // Determine Badge Styling & Text
  const effectiveMode = step.trace_mode || traceMode || 'simulation';
  const effectiveBadge = step.trace_badge || traceBadge || (
    effectiveMode === 'verified'
      ? '🟢 VERIFIED TRACE'
      : effectiveMode === 'failure'
      ? '🔴 FAILURE TRACE'
      : '✨ AI SIMULATION'
  );

  const badgeBg = effectiveMode === 'verified'
    ? 'rgba(100, 217, 139, 0.15)'
    : effectiveMode === 'failure'
    ? 'rgba(239, 68, 68, 0.15)'
    : 'rgba(124, 134, 248, 0.15)';

  const badgeBorder = effectiveMode === 'verified'
    ? '#64d98b'
    : effectiveMode === 'failure'
    ? '#ef4444'
    : '#7c86f8';

  const badgeColor = effectiveMode === 'verified'
    ? '#86efac'
    : effectiveMode === 'failure'
    ? '#fca5a5'
    : '#c7d2fe';

  // Execution HUD Ribbon Component displayed across all visualizer modes
  const ExecutionRibbon = () => (
    <div style={{
      width: '100%',
      padding: '8px 14px',
      background: 'rgba(11, 16, 26, 0.95)',
      borderBottom: '1px solid #1e2637',
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 12
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
          {/* Phase 3 Badge Indicator */}
          <span style={{
            fontSize: 10,
            background: badgeBg,
            border: `1px solid ${badgeBorder}`,
            color: badgeColor,
            fontWeight: 800,
            padding: '2px 8px',
            borderRadius: 4,
            letterSpacing: '0.04em',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 4
          }}>
            {effectiveBadge}
          </span>

          <span style={{
            background: '#7c86f8',
            color: '#080b12',
            fontWeight: 800,
            fontSize: 10,
            padding: '2px 7px',
            borderRadius: 4,
            letterSpacing: '0.04em'
          }}>
            LINE {step.line}
          </span>
          <span style={{ color: '#eef2ff', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {currentCodeLine ? currentCodeLine.trim() : step.message}
          </span>
        </div>

        {/* View Mode Switcher Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {(['STANDARD', 'DETAILED', 'MEMORY', 'DEBUG'] as VisualizerViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              style={{
                fontSize: 9,
                fontWeight: 700,
                padding: '2px 6px',
                borderRadius: 4,
                border: viewMode === mode ? '1px solid #7c86f8' : '1px solid #242b3d',
                background: viewMode === mode ? '#1a2248' : '#080b12',
                color: viewMode === mode ? '#bdc4ff' : '#6b7280',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {mode}
            </button>
          ))}
          <span style={{
            fontSize: 10,
            color: step.type === 'found' ? '#64d98b' : step.type === 'swap' ? '#f0abfc' : '#9da7ff',
            background: step.type === 'found' ? 'rgba(100, 217, 139, 0.12)' : 'rgba(124, 134, 248, 0.12)',
            border: '1px solid currentColor',
            padding: '2px 8px',
            borderRadius: 4,
            fontWeight: 700,
            textTransform: 'uppercase',
            flexShrink: 0,
            marginLeft: 4
          }}>
            {step.event || step.type || 'EXECUTE'}
          </span>
        </div>
      </div>

      {/* Warning Overlay banner if warning present */}
      {(step.warning || warnings.length > 0) && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          background: 'rgba(239, 68, 68, 0.15)',
          border: '1px solid #ef4444',
          borderRadius: 6,
          padding: '4px 10px',
          color: '#fca5a5',
          fontSize: 11
        }}>
          <AlertTriangle size={14} style={{ color: '#ef4444', flexShrink: 0 }} />
          <span style={{ fontWeight: 700 }}>{step.warning || warnings[0]}</span>
          {step.socratic_hint && (
            <span style={{ color: '#fde68a', marginLeft: 'auto', fontStyle: 'italic', fontSize: 10 }}>
              💡 {step.socratic_hint}
            </span>
          )}
        </div>
      )}
    </div>
  );

  // 1. LINKED LIST VIEW (Nodes + Pointers + Simulated Addresses)
  if (step.linkedList) {
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <ExecutionRibbon />
        <div style={{ width: '100%', padding: '24px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, overflowX: 'auto', maxWidth: '100%', padding: '16px 8px' }}>
            {step.linkedList.map((node, i) => {
              const isHighlighted = node.highlight || aiHighlights.includes(i);
              return (
                <React.Fragment key={node.id}>
                  <motion.div
                    layout
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', damping: 20, stiffness: 200 }}
                    style={{
                      border: isHighlighted ? '2px solid #7c86f8' : '1px solid #242b3d',
                      background: isHighlighted ? 'linear-gradient(145deg, #1a2248, #11172a)' : '#111724',
                      borderRadius: 12,
                      padding: '12px 18px',
                      minWidth: 100,
                      textAlign: 'center',
                      boxShadow: isHighlighted ? '0 0 20px rgba(124, 134, 248, 0.35)' : 'none',
                      position: 'relative'
                    }}
                  >
                    <span style={{ fontSize: 9, fontFamily: 'JetBrains Mono, monospace', color: '#6875f5', display: 'block' }}>
                      {node.address}
                    </span>
                    <div style={{ fontSize: 22, fontWeight: 800, color: '#eef2ff', margin: '4px 0' }}>
                      {node.val}
                    </div>
                    <div style={{ fontSize: 10, color: '#8e98ae', borderTop: '1px solid #1e2637', paddingTop: 4, marginTop: 4 }}>
                      next: <span style={{ color: '#9da7ff' }}>{node.next}</span>
                    </div>
                  </motion.div>

                  {i < step.linkedList!.length - 1 && (
                    <motion.div
                      animate={{ x: [0, 4, 0] }}
                      transition={{ repeat: Infinity, duration: 1.5 }}
                      style={{ fontSize: 20, color: '#7c86f8', fontWeight: 800 }}
                    >
                      →
                    </motion.div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
          <div style={{ marginTop: 12, fontSize: 11, color: '#5a6378', display: 'flex', gap: 16 }}>
            <span>Heap Memory Layout</span>
            <span>Pointer Width: 64-bit</span>
            <span>Time: O(N) | Space: O(1)</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. RECURSION VISUALIZER (Call Stack + Recursion Tree)
  if (step.callStack) {
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
        <ExecutionRibbon />
        <div style={{ width: '100%', padding: '16px', display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 16 }}>
          {/* Call Stack Frame Visualizer */}
          <div style={{ background: '#0a0e17', border: '1px solid #1e2637', borderRadius: 12, padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Layers size={16} style={{ color: '#7c86f8' }} />
              <span className="eyebrow">ACTIVE CALL STACK (Depth: {step.callStack.length})</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column-reverse', gap: 8 }}>
              <AnimatePresence>
                {step.callStack.map((frame, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -20, opacity: 0 }}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 8,
                      background: frame.active ? 'linear-gradient(135deg, #1c234a, #151b32)' : '#111724',
                      border: frame.active ? '2px solid #7c86f8' : '1px solid #242b3d',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      boxShadow: frame.active ? '0 0 16px rgba(124, 134, 248, 0.25)' : 'none'
                    }}
                  >
                    <div>
                      <b style={{ color: '#eef2ff', fontSize: 13 }}>{frame.func}({frame.args})</b>
                      <small style={{ color: '#8e98ae', display: 'block', fontSize: 10 }}>Stack Frame #{idx + 1}</small>
                    </div>
                    <span style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 4,
                      background: frame.active ? 'rgba(100, 217, 139, 0.15)' : 'rgba(255, 255, 255, 0.05)',
                      color: frame.active ? '#64d98b' : '#8e98ae'
                    }}>
                      {frame.active ? 'EXECUTING' : 'SUSPENDED'}
                    </span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Dynamic Recursion Branching Graphic */}
          <div style={{ background: '#0a0e17', border: '1px solid #1e2637', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <span className="eyebrow" style={{ marginBottom: 12, alignSelf: 'flex-start' }}>RECURSION TREE BRANCHING</span>
            <svg width="220" height="150" viewBox="0 0 220 150">
              <line x1="110" y1="25" x2="60" y2="75" stroke="#30384b" strokeWidth="2" />
              <line x1="110" y1="25" x2="160" y2="75" stroke="#30384b" strokeWidth="2" />
              <line x1="60" y1="75" x2="35" y2="125" stroke="#30384b" strokeWidth="2" />
              <line x1="60" y1="75" x2="85" y2="125" stroke="#30384b" strokeWidth="2" />

              <circle cx="110" cy="25" r="18" fill="#1a2248" stroke="#7c86f8" strokeWidth="2" />
              <text x="110" y="30" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">f(4)</text>

              <circle cx="60" cy="75" r="16" fill={step.callStack.length >= 2 ? '#1a2248' : '#111724'} stroke={step.callStack.length >= 2 ? '#7c86f8' : '#242b3d'} strokeWidth="2" />
              <text x="60" y="80" textAnchor="middle" fill="#fff" fontSize="10">f(3)</text>

              <circle cx="160" cy="75" r="16" fill="#111724" stroke="#242b3d" strokeWidth="1.5" />
              <text x="160" y="80" textAnchor="middle" fill="#8e98ae" fontSize="10">f(2)</text>

              <circle cx="35" cy="125" r="14" fill={step.callStack.length >= 3 ? '#1a2248' : '#111724'} stroke={step.callStack.length >= 3 ? '#64d98b' : '#242b3d'} strokeWidth="2" />
              <text x="35" y="129" textAnchor="middle" fill="#fff" fontSize="9">f(1)</text>

              <circle cx="85" cy="125" r="14" fill="#111724" stroke="#242b3d" strokeWidth="1.5" />
              <text x="85" y="129" textAnchor="middle" fill="#8e98ae" fontSize="9">f(0)</text>
            </svg>
            <small style={{ color: '#8e98ae', fontSize: 10, marginTop: 4 }}>Unwinding multiplies return values</small>
          </div>
        </div>
      </div>
    );
  }

  // 3. DYNAMIC PROGRAMMING TABULATION
  if (step.dpTable) {
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
        <ExecutionRibbon />
        <div style={{ width: '100%', padding: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Table2 size={16} style={{ color: '#7c86f8' }} />
            <span className="eyebrow">DEPENDENCY HIGHLIGHTING & TABULATION</span>
          </div>

          {step.dpTable.map((tbl, tIdx) => (
            <div key={tIdx} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {tbl.values.map((val, vIdx) => {
                const isFilled = val !== '—';
                const isTargetCell = step.active.includes(vIdx) && (step.type !== 'memo' || vIdx === Math.max(...step.active));
                const isDependencyCell = step.type === 'memo' && step.active.includes(vIdx) && vIdx !== Math.max(...step.active);

                return (
                  <motion.div
                    key={vIdx}
                    animate={{
                      scale: isTargetCell ? 1.08 : 1,
                      borderColor: isTargetCell ? '#7c86f8' : isDependencyCell ? '#ffb66f' : isFilled ? '#275747' : '#242b3d'
                    }}
                    transition={{ duration: 0.2 }}
                    style={{
                      width: 62,
                      height: 72,
                      borderRadius: 10,
                      background: isTargetCell
                        ? 'linear-gradient(145deg, #1c234a, #151b32)'
                        : isDependencyCell
                        ? 'rgba(255, 182, 111, 0.12)'
                        : isFilled
                        ? '#111724'
                        : '#0a0e17',
                      border: '2px solid',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      boxShadow: isTargetCell ? '0 0 18px rgba(124, 134, 248, 0.3)' : 'none'
                    }}
                  >
                    {isDependencyCell && (
                      <span style={{ position: 'absolute', top: -14, fontSize: 8, color: '#ffb66f', fontWeight: 800 }}>
                        DEP
                      </span>
                    )}
                    {isTargetCell && (
                      <span style={{ position: 'absolute', top: -14, fontSize: 8, color: '#9da7ff', fontWeight: 800 }}>
                        CALC
                      </span>
                    )}
                    <small style={{ color: '#5a6378', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}>
                      dp[{vIdx}]
                    </small>
                    <b style={{ fontSize: 18, color: isTargetCell ? '#fff' : isFilled ? '#eef2ff' : '#5a6378', marginTop: 2 }}>
                      {val}
                    </b>
                  </motion.div>
                );
              })}
            </div>
          ))}

          <div style={{ marginTop: 18, fontSize: 11, color: '#8e98ae', display: 'flex', gap: 16 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: '#ffb66f' }} />
              Dependency cells ($dp[i-1]$, $dp[i-2]$)
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: '#7c86f8' }} />
              Computed target cell ($dp[i]$)
            </span>
          </div>
        </div>
      </div>
    );
  }

  // 4. GRAPH VISUALIZER (Dijkstra)
  if (step.graphState) {
    const nodes = step.graphState.nodes;
    const coords: Record<string, { x: number; y: number }> = {
      A: { x: 40, y: 80 },
      B: { x: 140, y: 30 },
      C: { x: 140, y: 130 },
      D: { x: 240, y: 80 },
    };

    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
        <ExecutionRibbon />
        <div style={{ width: '100%', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Network size={16} style={{ color: '#7c86f8' }} />
            <span className="eyebrow">GRAPH EDGES & TENTATIVE DISTANCES</span>
          </div>

          <svg width="280" height="160" viewBox="0 0 280 160" style={{ overflow: 'visible' }}>
            <motion.line x1="40" y1="80" x2="140" y2="30" stroke={step.graphState.activeEdge?.[0] === 'A' && step.graphState.activeEdge?.[1] === 'B' ? '#ffb66f' : '#30384b'} strokeWidth="2.5" initial={{ pathLength: 0.2 }} animate={{ pathLength: 1 }} transition={{ duration: 0.55 }} />
            <text x="80" y="45" fill="#8e98ae" fontSize="10">w=4</text>

            <line x1="40" y1="80" x2="140" y2="130" stroke={step.graphState.activeEdge?.[0] === 'A' && step.graphState.activeEdge?.[1] === 'C' ? '#ffb66f' : '#30384b'} strokeWidth="2.5" />
            <text x="80" y="115" fill="#8e98ae" fontSize="10">w=2</text>

            <line x1="140" y1="30" x2="240" y2="80" stroke={step.graphState.activeEdge?.[0] === 'B' && step.graphState.activeEdge?.[1] === 'D' ? '#ffb66f' : '#30384b'} strokeWidth="2.5" />
            <text x="200" y="45" fill="#8e98ae" fontSize="10">w=2</text>

            <line x1="140" y1="130" x2="240" y2="80" stroke={step.graphState.activeEdge?.[0] === 'C' && step.graphState.activeEdge?.[1] === 'D' ? '#ffb66f' : '#30384b'} strokeWidth="2.5" />
            <text x="200" y="115" fill="#8e98ae" fontSize="10">w=5</text>

            {nodes.map(n => {
              const pos = coords[n.id] || { x: 50, y: 50 };
              const isCurrent = n.current || aiNodeHighlights.includes(n.id);
              return (
                <g key={n.id}>
                  <motion.circle
                    cx={pos.x}
                    cy={pos.y}
                    r="20"
                    fill={isCurrent ? '#1c234a' : n.visited ? '#1a3a2e' : '#111724'}
                    stroke={isCurrent ? '#7c86f8' : n.visited ? '#64d98b' : '#30384b'}
                    strokeWidth={isCurrent ? '3' : '1.5'}
                    initial={{ scale: 0.75, opacity: 0.45 }} animate={{ scale: isCurrent ? 1.12 : 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                  />
                  <text x={pos.x} y={pos.y + 4} textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">
                    {n.id}
                  </text>
                  <rect x={pos.x - 18} y={pos.y + 24} width="36" height="14" rx="4" fill="#080b12" stroke="#242b3d" />
                  <text x={pos.x} y={pos.y + 34} textAnchor="middle" fill="#9da7ff" fontSize="9" fontWeight="bold">
                    d={n.dist}
                  </text>
                </g>
              );
            })}
          </svg>

          <div style={{ marginTop: 12, display: 'flex', gap: 14, fontSize: 11, color: '#8e98ae' }}>
            <span>Current Visiting: <b style={{ color: '#7c86f8' }}>{nodes.find(n => n.current)?.id || 'None'}</b></span>
            <span>Finalized Set: <b style={{ color: '#64d98b' }}>{nodes.filter(n => n.visited).map(n => n.id).join(', ') || 'Ø'}</b></span>
          </div>
        </div>
      </div>
    );
  }

  // 5. BINARY SEARCH TREE (BST)
  if (step.treeState) {
    const nodes = step.treeState.nodes;
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
        <ExecutionRibbon />
        <div style={{ width: '100%', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <GitBranch size={16} style={{ color: '#7c86f8' }} />
            <span className="eyebrow">BST SEARCH & BRANCH PRUNING</span>
          </div>

          <svg width="300" height="175" viewBox="0 0 300 175" style={{ overflow: 'visible' }}>
            <line x1="140" y1="30" x2="70" y2="80" stroke="#30384b" strokeWidth="2" />
            <line x1="140" y1="30" x2="210" y2="80" stroke="#30384b" strokeWidth="2" />
            <line x1="70" y1="80" x2="35" y2="130" stroke="#30384b" strokeWidth="1.5" />
            <line x1="70" y1="80" x2="105" y2="130" stroke="#30384b" strokeWidth="1.5" />
            <line x1="210" y1="80" x2="175" y2="130" stroke="#30384b" strokeWidth="1.5" />
            <line x1="210" y1="80" x2="245" y2="130" stroke="#30384b" strokeWidth="1.5" />

            {nodes.map(n => {
              const isActive = n.status === 'active';
              const isFound = n.status === 'found';
              const isEliminated = n.status === 'eliminated';
              return (
                <g key={n.id} opacity={isEliminated ? 0.25 : 1}>
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r="16"
                    fill={isFound ? '#1a3a2e' : isActive ? '#1c234a' : isEliminated ? '#0d111a' : '#111724'}
                    stroke={isFound ? '#64d98b' : isActive ? '#7c86f8' : isEliminated ? '#242b3d' : '#30384b'}
                    strokeWidth={isActive || isFound ? '2.5' : '1.5'}
                  />
                  <text x={n.x} y={n.y + 4} textAnchor="middle" fill={isFound ? '#64d98b' : isActive ? '#bdc4ff' : '#eef2ff'} fontSize="11" fontWeight="bold">
                    {n.val}
                  </text>
                  {isFound && (
                    <text x={n.x} y={n.y - 18} textAnchor="middle" fill="#64d98b" fontSize="9" fontWeight="800">
                      MATCH
                    </text>
                  )}
                  {isEliminated && (
                    <text x={n.x} y={n.y - 16} textAnchor="middle" fill="#ef4444" fontSize="8" fontWeight="700">
                      PRUNED
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          <div style={{ marginTop: 12, display: 'flex', gap: 14, fontSize: 11, color: '#8e98ae' }}>
            <span>Current Probe: <b style={{ color: '#7c86f8' }}>{nodes.find(n => n.status === 'active')?.val || nodes.find(n => n.status === 'found')?.val || 'Done'}</b></span>
            <span>Pruned Nodes: <b style={{ color: '#ef4444' }}>{nodes.filter(n => n.status === 'eliminated').map(n => n.val).join(', ') || 'None'}</b></span>
          </div>
        </div>
      </div>
    );
  }

  // 6. HASH MAP / TWO SUM VISUALIZER (array_hashmap)
  if (step.hashMapState || step.visualizer === 'array_hashmap') {
    const hm = step.hashMapState || { entries: [], lookupKey: null, foundKey: null, complement: null, target: null };
    const targetVal = hm.target ?? step.vars?.target;
    const compVal = hm.complement ?? step.vars?.complement;
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
        <ExecutionRibbon />
        <div style={{ width: '100%', padding: '16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Target & Complement Equation Bar */}
          <div style={{ background: '#0a0e17', border: '1px solid #1e2637', borderRadius: 10, padding: '10px 16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
              <span className="eyebrow" style={{ color: '#7c86f8' }}>TWO SUM LOOKUP</span>
              {targetVal !== undefined && (
                <span style={{ color: '#eef2ff' }}>Target: <b style={{ color: '#ffb66f' }}>{String(targetVal)}</b></span>
              )}
              {compVal !== undefined && (
                <span style={{ color: '#8e98ae' }}>Complement formula: <b style={{ color: '#9da7ff' }}>{String(compVal)}</b></span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
              {step.type === 'found' ? (
                <span style={{ background: 'rgba(16,185,129,0.15)', border: '1px solid #10b981', color: '#6ee7b7', padding: '3px 8px', borderRadius: 6, fontWeight: 600 }}>
                  ✓ Match Found in Map!
                </span>
              ) : step.type === 'insert' ? (
                <span style={{ background: 'rgba(124,134,248,0.15)', border: '1px solid #7c86f8', color: '#9da7ff', padding: '3px 8px', borderRadius: 6, fontWeight: 500 }}>
                  + Inserted to Map
                </span>
              ) : (
                <span style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid #f59e0b', color: '#fde68a', padding: '3px 8px', borderRadius: 6, fontWeight: 500 }}>
                  🔍 Probing Hash Map
                </span>
              )}
            </div>
          </div>

          {/* Top: Array Stream */}
          <div style={{ background: '#080b12', border: '1px solid #1e2637', borderRadius: 12, padding: 14 }}>
            <span className="eyebrow" style={{ marginBottom: 8, display: 'block' }}>INPUT ARRAY (Pointer i)</span>
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '8px 4px' }}>
              {step.array.map((num, i) => {
                const isActive = step.active.includes(i);
                return (
                  <motion.div
                    key={i}
                    layout
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 8,
                      border: isActive ? '2px solid #7c86f8' : '1px solid #1e2637',
                      background: isActive ? 'rgba(124,134,248,0.2)' : '#0d121f',
                      color: isActive ? '#fff' : '#c3c9d7',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                      boxShadow: isActive ? '0 0 12px rgba(124,134,248,0.4)' : 'none',
                    }}
                  >
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{num}</span>
                    <span style={{ fontSize: 9, color: '#6b7280', position: 'absolute', bottom: 2 }}>[{i}]</span>
                    {isActive && (
                      <span style={{ position: 'absolute', top: -18, fontSize: 9, color: '#7c86f8', fontWeight: 700 }}>
                        ▼ i
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Bottom: Hash Map Key-Value Store */}
          <div style={{ background: '#080b12', border: '1px solid #1e2637', borderRadius: 12, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span className="eyebrow">HASH MAP / KEY-VALUE STORE (Value → Index)</span>
              <span style={{ fontSize: 10, color: '#8e98ae' }}>O(1) Average Lookup</span>
            </div>
            {hm.entries.length === 0 ? (
              <div style={{ padding: '16px', textAlign: 'center', color: '#5a6378', fontSize: 12, border: '1px dashed #1e2637', borderRadius: 8 }}>
                Hash Map is currently empty. Elements will be inserted as we scan.
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {hm.entries.map((entry, idx) => {
                  const isFound = entry.status === 'found' || String(entry.key) === String(hm.foundKey);
                  const isInserted = entry.status === 'inserted';
                  return (
                    <motion.div
                      key={idx}
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.3 }}
                      style={{
                        minWidth: 90,
                        padding: '8px 12px',
                        borderRadius: 8,
                        border: isFound ? '2px solid #10b981' : isInserted ? '1.5px solid #7c86f8' : '1px solid #1e2637',
                        background: isFound ? 'rgba(16,185,129,0.15)' : isInserted ? 'rgba(124,134,248,0.12)' : '#0d121f',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                        boxShadow: isFound ? '0 0 12px rgba(16,185,129,0.35)' : 'none',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#8e98ae' }}>
                        <span>KEY</span>
                        <span>VAL</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <b style={{ fontSize: 15, color: isFound ? '#6ee7b7' : '#eef2ff' }}>{entry.key}</b>
                        <span style={{ fontSize: 12, color: '#7c86f8', fontWeight: 600 }}>idx: {entry.value}</span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 7. STANDARD ARRAY / SORTING / SEARCHING / SLIDING WINDOW
  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
      <ExecutionRibbon />
      <div style={{ width: '100%', minHeight: 240, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 16px 20px' }}>
        
        {/* Detail Panel: READ / WRITE Operation Overlay when in DETAILED mode */}
        {(viewMode === 'DETAILED' || step.read || step.write) && (step.read || step.write) && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            marginBottom: 20,
            background: 'rgba(15, 23, 42, 0.85)',
            border: '1px solid #1e293b',
            borderRadius: 8,
            padding: '6px 14px',
            fontSize: 11,
            fontFamily: "'JetBrains Mono', monospace"
          }}>
            {step.read && (
              <span style={{ color: '#93c5fd', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Eye size={13} style={{ color: '#60a5fa' }} />
                READ: <b>{step.read.target || 'arr'}[{step.read.index}]</b> &rarr; <span style={{ color: '#e0e7ff', fontWeight: 800 }}>{String(step.read.value)}</span>
              </span>
            )}
            {step.read && step.write && <span style={{ color: '#475569' }}>|</span>}
            {step.write && (
              <span style={{ color: '#86efac', display: 'flex', alignItems: 'center', gap: 6 }}>
                <ArrowRight size={13} style={{ color: '#4ade80' }} />
                WRITE: <b>{step.write.target || 'arr'}[{step.write.index}]</b> &larr; <span style={{ color: '#bbf7d0', fontWeight: 800 }}>{String(step.write.value)}</span>
              </span>
            )}
          </div>
        )}

        {/* Conceptual Memory Address Banner when in MEMORY mode */}
        {viewMode === 'MEMORY' && (
          <div style={{
            fontSize: 10,
            color: '#94a3b8',
            marginBottom: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: 'rgba(30, 41, 59, 0.5)',
            padding: '4px 10px',
            borderRadius: 6,
            border: '1px solid #334155'
          }}>
            <Cpu size={12} style={{ color: '#38bdf8' }} />
            <span>Conceptual memory addresses (Contiguous 4-byte integers in C++ array)</span>
          </div>
        )}

        {/* Invariant & Concept Info in DEBUG mode */}
        {viewMode === 'DEBUG' && step.explanation && (
          <div style={{
            width: '100%',
            maxWidth: 600,
            background: '#090d16',
            border: '1px solid #1e293b',
            borderRadius: 8,
            padding: '8px 12px',
            marginBottom: 16,
            fontSize: 11,
            color: '#cbd5e1'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: '#818cf8', fontWeight: 700 }}>EXPLANATION (WHY):</span>
              <span style={{ color: '#94a3b8' }}>{step.explanation.concept || 'Invariant Preserved'}</span>
            </div>
            <div>{step.explanation.why || step.explanation.what}</div>
          </div>
        )}

        <div style={{ width: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 8, position: 'relative' }}>
          {/* Floating Sliding Window Brackets (When Window Range is Active) */}
          {step.windowRange && (
            <motion.div
              layout
              transition={{ type: 'spring', damping: 20, stiffness: 180 }}
              style={{
                position: 'absolute',
                top: -12,
                left: `${Math.max(2, (step.windowRange[0] / step.array.length) * 100)}%`,
                width: `${Math.min(96, ((step.windowRange[1] - step.windowRange[0] + 1) / step.array.length) * 100)}%`,
                height: 'calc(100% + 12px)',
                border: '2px dashed #7c86f8',
                background: 'rgba(124, 134, 248, 0.1)',
                borderRadius: 10,
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
                paddingTop: 4,
                boxShadow: '0 0 16px rgba(124, 134, 248, 0.2)'
              }}
            >
              <span style={{
                fontSize: 10,
                fontWeight: 800,
                color: '#bdc4ff',
                background: '#080b12',
                padding: '2px 8px',
                borderRadius: 4,
                border: '1px solid #7c86f8'
              }}>
                WINDOW [{step.windowRange[0]}..{step.windowRange[1]}] (SUM: {String(step.vars.windowSum || '—')})
              </span>
            </motion.div>
          )}

          {/* Physical Swap Notification Badge */}
          {step.type === 'swap' && step.active.length === 2 && (
            <motion.div
              initial={{ scale: 0.8, y: -10 }}
              animate={{ scale: 1, y: 0 }}
              style={{
                position: 'absolute',
                top: -24,
                background: 'rgba(240, 171, 252, 0.15)',
                border: '1px solid #f0abfc',
                color: '#f0abfc',
                fontSize: 11,
                fontWeight: 800,
                padding: '3px 10px',
                borderRadius: 6,
                boxShadow: '0 0 12px rgba(240, 171, 252, 0.3)'
              }}
            >
              ↔ PHYSICAL SWAP EXECUTED
            </motion.div>
          )}

          <AnimatePresence>
            {step.array.map((n, i) => {
              const isActive = step.active.includes(i) || aiHighlights.includes(i);
              const isSorted = step.sorted?.includes(i);
              const isDimmed = step.dimmed?.includes(i);
              const isEmptySlot = n === null || n === undefined;

              // Read / Write indicator check on this exact cell
              const isReadCell = step.read && step.read.index === i;
              const isWriteCell = step.write && step.write.index === i;

              const vars = step.vars;
              const isLeft = vars.left !== undefined && Number(vars.left) === i;
              const isMid = vars.mid !== undefined && Number(vars.mid) === i;
              const isRight = vars.right !== undefined && Number(vars.right) === i;
              const pointer = isMid ? 'M' : isLeft ? 'L' : isRight ? 'R' : '';

              // Pointer markers (including position marker e.g. position=3 at idx 2)
              const pointerLabels: string[] = [];
              if (step.pointers) {
                Object.entries(step.pointers).forEach(([pName, pIdx]) => {
                  if (Number(pIdx) === i) pointerLabels.push(pName);
                });
              }
              if (pointer && !pointerLabels.includes(pointer)) {
                pointerLabels.push(pointer);
              }

              // Address for Memory View
              const memAddr = 1000 + i * 4;

              return (
                <motion.div
                  layout
                  key={i}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{
                    scale: isActive || isWriteCell ? 1.05 : 1,
                    opacity: isDimmed ? 0.16 : 1,
                    y: step.type === 'swap' && isActive ? -18 : isWriteCell ? -8 : isActive ? -6 : 0,
                    x: step.type === 'swap' && step.active.length === 2 && i === step.active[0] ? 18 : step.type === 'swap' && step.active.length === 2 && i === step.active[1] ? -18 : 0,
                    filter: isDimmed ? 'grayscale(0.85)' : 'grayscale(0)',
                  }}
                  transition={{
                    layout: { type: 'spring', damping: 25, stiffness: 220 },
                    y: { type: 'spring', damping: 15, stiffness: 200 },
                    x: { type: 'spring', damping: 16, stiffness: 180 },
                    opacity: { duration: 0.35 }, filter: { duration: 0.35 }
                  }}
                  style={{
                    minWidth: 36,
                    width: `min(54px, ${100 / (step.array.length + 1)}%)`,
                    height: isEmptySlot ? '60px' : `${54 + Math.min(120, Math.abs(n ?? 0) * 3.2)}px`,
                    background: isWriteCell
                      ? 'linear-gradient(180deg, #166534, #14532d)'
                      : isReadCell
                      ? 'linear-gradient(180deg, #1e3a8a, #1e293b)'
                      : isEmptySlot
                      ? 'rgba(30, 41, 59, 0.3)'
                      : isActive
                      ? 'linear-gradient(180deg, #7c86f8, #5560d4)'
                      : isSorted
                      ? 'linear-gradient(180deg, #275747, #1a3a2e)'
                      : '#1e2637',
                    border: isWriteCell
                      ? '2px solid #4ade80'
                      : isReadCell
                      ? '2px solid #60a5fa'
                      : isEmptySlot
                      ? '1.5px dashed #475569'
                      : isActive
                      ? '2px solid #bdc4ff'
                      : isSorted
                      ? '1px solid #64d98b'
                      : '1px solid #2a3448',
                    borderRadius: '8px 8px 3px 3px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    paddingTop: 8,
                    position: 'relative',
                    boxShadow: isWriteCell
                      ? '0 8px 24px rgba(74, 222, 128, 0.35)'
                      : isActive
                      ? '0 8px 24px rgba(124, 134, 248, 0.4)'
                      : 'none',
                    cursor: 'pointer',
                  }}
                >
                  {/* Conceptual Memory Address Header (when in MEMORY mode) */}
                  {viewMode === 'MEMORY' && (
                    <span style={{
                      position: 'absolute',
                      top: -18,
                      fontSize: 8,
                      fontFamily: "'JetBrains Mono', monospace",
                      color: '#64748b'
                    }}>
                      0x{memAddr.toString(16).toUpperCase()}
                    </span>
                  )}

                  {/* Pointer markers */}
                  {pointerLabels.length > 0 && (
                    <motion.span
                      layoutId={`pointer-${pointerLabels.join('-')}`}
                      initial={{ y: -8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                      style={{
                        position: 'absolute',
                        top: viewMode === 'MEMORY' ? -34 : -24,
                        fontSize: 10,
                        fontWeight: 800,
                        color: pointerLabels.some(p => p === 'mid' || p === 'M')
                          ? '#64d98b'
                          : pointerLabels.some(p => p.startsWith('pos') || p === 'position')
                          ? '#fbbf24'
                          : '#9da7ff',
                        background: '#080b12',
                        padding: '1px 5px',
                        borderRadius: 4,
                        border: '1px solid #30384b',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {pointerLabels.join(', ')}
                    </motion.span>
                  )}

                  {/* Cell value or empty slot */}
                  <b style={{ color: isEmptySlot ? '#64748b' : '#fff', fontSize: isEmptySlot ? 18 : 15 }}>
                    {isEmptySlot ? '_' : n}
                  </b>

                  {/* Read / Write Tag on the cell */}
                  {isWriteCell && (
                    <span style={{ fontSize: 8, color: '#86efac', fontWeight: 800, letterSpacing: '0.04em' }}>
                      WRITE
                    </span>
                  )}
                  {isReadCell && !isWriteCell && (
                    <span style={{ fontSize: 8, color: '#93c5fd', fontWeight: 800, letterSpacing: '0.04em' }}>
                      READ
                    </span>
                  )}

                  {/* 0-based array index */}
                  <span style={{ fontSize: 10, color: '#8e98ae', marginTop: 'auto', marginBottom: 4 }}>
                    {i}
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
