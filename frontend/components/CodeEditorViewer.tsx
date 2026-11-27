'use client';

import React, { useRef, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Code2, Copy, Check, Sparkles } from 'lucide-react';

// Dynamically import Monaco Editor to avoid SSR window issues
const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div style={{ height: '100%', minHeight: 280, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a6378', fontSize: 13 }}>
      Loading IDE Editor…
    </div>
  ),
});

interface CodeEditorViewerProps {
  code: string[];
  activeLine: number;
  algorithmName: string;
  codeByLang?: {
    typescript: string[];
    python: string[];
    cpp: string[];
  };
  language?: 'typescript' | 'python' | 'cpp';
  onEditInStudio?: (codeText: string, lang: 'typescript' | 'python' | 'cpp') => void;
}

function renderSyntaxTokens(line: string, isActive: boolean) {
  // Highlight comments first
  const commentIdx = Math.min(
    line.includes('//') ? line.indexOf('//') : Infinity,
    line.trimStart().startsWith('#') && !line.trimStart().startsWith('#include') ? line.indexOf('#') : Infinity
  );
  const codePart = commentIdx < Infinity ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx < Infinity ? line.slice(commentIdx) : '';

  const tokenRegex = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:function|const|let|var|return|if|else|elif|for|while|def|class|in|range|len|void|int|bool|vector|set|using|namespace|std|include|true|false|null|None|True|False|new|break|continue)\b|\b\d+\b)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(codePart)) !== null) {
    if (match.index > lastIndex) {
      parts.push(codePart.slice(lastIndex, match.index));
    }
    const tok = match[0];
    let color = isActive ? '#ffffff' : '#c3c9d7';
    if (tok.startsWith('"') || tok.startsWith("'")) {
      color = '#86efac';
    } else if (/^\d+$/.test(tok)) {
      color = '#fbbf24';
    } else {
      color = '#9da7ff';
    }
    parts.push(<span key={`${match.index}-${tok}`} style={{ color }}>{tok}</span>);
    lastIndex = tokenRegex.lastIndex;
  }
  if (lastIndex < codePart.length) {
    parts.push(codePart.slice(lastIndex));
  }
  if (commentPart) {
    parts.push(<span key="comment" style={{ color: '#5a6378', fontStyle: 'italic' }}>{commentPart}</span>);
  }
  return parts;
}

export function CodeEditorViewer({
  code,
  activeLine,
  algorithmName,
  codeByLang,
  language: initialLang = 'typescript',
  onEditInStudio
}: CodeEditorViewerProps) {
  const [editorMode, setEditorMode] = useState<'monaco' | 'syntax'>('syntax');
  const [selectedLang, setSelectedLang] = useState<'typescript' | 'python' | 'cpp'>(initialLang);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSelectedLang(initialLang);
  }, [initialLang]);
  const editorRef = useRef<any>(null);
  const decorationsRef = useRef<any[]>([]);
  const activeLineElRef = useRef<HTMLDivElement | null>(null);

  // Active code lines based on selected language
  const currentLines = (codeByLang && codeByLang[selectedLang]) || code;
  const fullCodeText = currentLines.join('\n');

  // Handle Monaco mounting
  const handleEditorDidMount = (editor: any, monaco: any) => {
    editorRef.current = editor;
    updateMonacoDecorations(editor, monaco, activeLine);
  };

  const updateMonacoDecorations = (editor: any, monaco: any, line: number) => {
    if (!editor || !monaco) return;
    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [
      {
        range: new monaco.Range(line, 1, line, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-active-line-bg',
          glyphMarginClassName: 'monaco-active-line-glyph',
          linesDecorationsClassName: 'monaco-active-line-indicator',
        },
      },
    ]);
    editor.revealLineInCenter(line);
  };

  useEffect(() => {
    if (editorRef.current && (window as any).monaco) {
      updateMonacoDecorations(editorRef.current, (window as any).monaco, activeLine);
    }
  }, [activeLine, selectedLang]);

  // Smooth auto-scroll for standard view
  useEffect(() => {
    if (editorMode === 'syntax' && activeLineElRef.current) {
      activeLineElRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [activeLine, editorMode, selectedLang]);

  const copyCode = () => {
    navigator.clipboard.writeText(fullCodeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const fileExt = selectedLang === 'python' ? 'py' : selectedLang === 'cpp' ? 'cpp' : 'ts';
  const monacoLang = selectedLang === 'cpp' ? 'cpp' : selectedLang === 'python' ? 'python' : 'typescript';

  return (
    <div className="code-panel" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Panel Header */}
      <div className="panel-header" style={{ padding: '0 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Code2 size={15} style={{ color: '#7c86f8' }} />
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 12, color: '#eef2ff' }}>
            {algorithmName}.{fileExt}
          </span>
          <span style={{
            background: 'rgba(100, 217, 139, 0.15)',
            border: '1px solid #275747',
            padding: '1px 6px',
            borderRadius: 4,
            fontSize: 10,
            color: '#64d98b',
            fontWeight: 700
          }}>
            L{activeLine}
          </span>

          {/* Language Switcher Tabs */}
          <div style={{ display: 'flex', gap: 2, background: '#0a0e17', padding: 2, borderRadius: 5, border: '1px solid #1e2637', marginLeft: 4 }}>
            {([
              { id: 'typescript', label: 'TS' },
              { id: 'python', label: 'PY' },
              { id: 'cpp', label: 'C++' },
            ] as const).map(tab => {
              const hasLang = Boolean(codeByLang?.[tab.id]) || tab.id === initialLang;
              const isSel = selectedLang === tab.id;
              return (
                <button
                  key={tab.id}
                  disabled={!hasLang}
                  onClick={() => hasLang && setSelectedLang(tab.id)}
                  title={hasLang ? `Switch to ${tab.label}` : `${tab.label} snippet not defined for this algorithm`}
                  style={{
                    background: isSel ? '#1c234a' : 'transparent',
                    color: !hasLang ? '#333b52' : isSel ? '#9da7ff' : '#6b7280',
                    border: 0,
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 6px',
                    borderRadius: 4,
                    cursor: hasLang ? 'pointer' : 'not-allowed',
                    opacity: hasLang ? 1 : 0.6
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {onEditInStudio && (
            <button
              onClick={() => onEditInStudio(fullCodeText, selectedLang)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 4,
                fontSize: 10.5, fontWeight: 600, padding: '3px 8px', borderRadius: 4,
                background: 'rgba(147, 51, 234, 0.16)', border: '1px solid rgba(192, 132, 252, 0.35)',
                color: '#e9d5ff', cursor: 'pointer'
              }}
              title="Open this snippet in AI Code-to-Animation Studio to tweak and re-run"
            >
              <Sparkles size={11} /> Tweak
            </button>
          )}
          <button
            className={`btn-ghost ${editorMode === 'syntax' ? 'active' : ''}`}
            onClick={() => setEditorMode(editorMode === 'syntax' ? 'monaco' : 'syntax')}
            style={{ fontSize: 11, padding: '3px 8px', borderRadius: 4, background: editorMode === 'monaco' ? '#1a2242' : 'transparent', color: editorMode === 'monaco' ? '#bdc4ff' : '#8e98ae' }}
            title="Toggle between Monaco IDE and Light Syntax view"
          >
            {editorMode === 'monaco' ? 'IDE Mode (Monaco)' : 'Standard View'}
          </button>
          <button
            onClick={copyCode}
            style={{ background: 'transparent', border: 0, color: '#8e98ae', cursor: 'pointer', padding: 4 }}
            title="Copy code"
          >
            {copied ? <Check size={14} style={{ color: '#64d98b' }} /> : <Copy size={14} />}
          </button>
        </div>
      </div>

      {/* Editor Body */}
      <div style={{ flex: 1, minHeight: 280, position: 'relative', overflow: 'hidden' }}>
        {editorMode === 'monaco' ? (
          <Editor
            height="100%"
            language={monacoLang}
            value={fullCodeText}
            theme="vs-dark"
            options={{
              readOnly: true,
              minimap: { enabled: false },
              fontSize: 12.5,
              lineNumbers: 'on',
              glyphMargin: true,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              lineDecorationsWidth: 6,
              renderLineHighlight: 'all',
              fontFamily: "'JetBrains Mono', monospace",
              cursorStyle: 'line',
              overviewRulerLanes: 0,
              scrollbar: { vertical: 'auto', horizontal: 'auto' },
            }}
            onMount={handleEditorDidMount}
          />
        ) : (
          <pre style={{ margin: 0, padding: '8px 0', height: '100%', overflowY: 'auto' }}>
            {currentLines.map((line, i) => {
              const isLineActive = i + 1 === activeLine;
              return (
                <div
                  key={i}
                  ref={isLineActive ? activeLineElRef : null}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '3px 14px',
                    fontSize: 12.5,
                    fontFamily: "'JetBrains Mono', monospace",
                    background: isLineActive ? 'rgba(124, 134, 248, 0.16)' : 'transparent',
                    color: isLineActive ? '#eef2ff' : '#8e98ae',
                    borderLeft: isLineActive ? '3px solid #7c86f8' : '3px solid transparent',
                    boxShadow: isLineActive ? 'inset 0 0 12px rgba(124, 134, 248, 0.12)' : 'none',
                    transition: 'background 0.15s ease',
                  }}
                >
                  <span
                    style={{
                      color: isLineActive ? '#9da7ff' : '#3a4258',
                      marginRight: 14,
                      userSelect: 'none',
                      minWidth: 22,
                      textAlign: 'right',
                      fontWeight: isLineActive ? 800 : 400,
                      fontSize: 11
                    }}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {isLineActive ? (
                    <span style={{ color: '#7c86f8', fontWeight: 800, marginRight: 8, fontSize: 10 }}>
                      ▶
                    </span>
                  ) : (
                    <span style={{ width: 14 }} />
                  )}
                  <span style={{ fontWeight: isLineActive ? 600 : 400, color: isLineActive ? '#fff' : 'inherit' }}>
                    {renderSyntaxTokens(line, isLineActive)}
                  </span>
                </div>
              );
            })}
          </pre>
        )}
      </div>
    </div>
  );
}
