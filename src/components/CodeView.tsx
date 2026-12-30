import React, { useMemo, useState } from 'react';
import { Copy, Check, FileCode2, X, Play } from 'lucide-react';

export interface OpenTab {
  name: string;
  path: string;
  relativePath: string;
  content: string;
}

interface Props {
  tabs: OpenTab[];
  activePath: string | null;
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onAskAiAboutFile?: (tab: OpenTab) => void;
  onPreviewFile?: (tab: OpenTab) => void;
}

function getLang(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    ts: 'TypeScript',
    tsx: 'TSX',
    js: 'JavaScript',
    jsx: 'JSX',
    json: 'JSON',
    css: 'CSS',
    html: 'HTML',
    md: 'Markdown',
    py: 'Python',
    rs: 'Rust',
    sql: 'SQL',
    yml: 'YAML',
    yaml: 'YAML',
    sh: 'Shell',
    ps1: 'PowerShell',
  };
  return map[ext] || ext.toUpperCase() || 'Plain Text';
}

const KEYWORDS = new Set([
  'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'if', 'else',
  'for', 'while', 'switch', 'case', 'break', 'default', 'async', 'await', 'try', 'catch',
  'finally', 'new', 'class', 'interface', 'type', 'extends', 'implements', 'true', 'false',
  'null', 'undefined', 'void', 'def', 'fn', 'pub', 'struct', 'impl', 'match', 'use', 'SELECT',
  'FROM', 'WHERE', 'CREATE', 'TABLE', 'INSERT', 'UPDATE', 'DELETE', 'AS', 'ON', 'AND', 'OR',
]);

function highlightLine(line: string): React.ReactNode {
  const trimmed = line.trimStart();
  if (
    trimmed.startsWith('//') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('/*') ||
    trimmed.startsWith('*')
  ) {
    return <span className="tok-comment">{line || ' '}</span>;
  }

  const parts = line.split(
    /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b)/g
  );

  return parts.map((part, idx) => {
    if (!part) return null;
    if (
      (part.startsWith('"') && part.endsWith('"')) ||
      (part.startsWith("'") && part.endsWith("'")) ||
      (part.startsWith('`') && part.endsWith('`'))
    ) {
      return (
        <span key={idx} className="tok-string">
          {part}
        </span>
      );
    }
    if (KEYWORDS.has(part)) return <span key={idx} className="tok-keyword">{part}</span>;
    if (/^\d+(?:\.\d+)?$/.test(part)) return <span key={idx} className="tok-number">{part}</span>;
    if (/^[A-Z][A-Za-z0-9_]*$/.test(part)) return <span key={idx} className="tok-type">{part}</span>;
    return <span key={idx}>{part}</span>;
  });
}

export const CodeView: React.FC<Props> = ({
  tabs,
  activePath,
  onSelectTab,
  onCloseTab,
  onAskAiAboutFile,
  onPreviewFile,
}) => {
  const [copied, setCopied] = useState(false);
  const active = tabs.find((t) => t.path === activePath) || null;
  const lines = useMemo(
    () => (active ? active.content.split(/\r?\n/) : []),
    [active?.path, active?.content]
  );

  if (!active) return null;

  const handleCopy = async () => {
    await window.haptic.copyText(active.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      {/* Editor Tab Strip */}
      <div className="flex h-[34px] shrink-0 items-center overflow-x-auto border-b border-hairline bg-rail">
        {tabs.map((tab) => {
          const isActive = tab.path === active.path;
          return (
            <div
              key={tab.path}
              onClick={() => onSelectTab(tab.path)}
              className={`group flex h-full shrink-0 cursor-pointer items-center gap-2 border-r border-hairline px-3 text-[12px] ${
                isActive
                  ? 'border-t-2 border-t-accent bg-canvas font-medium text-ink-primary'
                  : 'text-ink-muted hover:bg-surface hover:text-ink-secondary'
              }`}
            >
              <FileCode2 size={13} className={isActive ? 'text-accent-ink' : 'text-ink-faint'} />
              <span className="max-w-[150px] truncate">{tab.name}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.path);
                }}
                aria-label="Close tab"
                className="rounded p-0.5 text-ink-faint opacity-0 hover:bg-elevated hover:text-ink-primary group-hover:opacity-100"
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
      </div>

      {/* File Path & Toolbar */}
      <div className="flex h-[32px] shrink-0 items-center justify-between border-b border-hairline bg-canvas px-4 text-[11px] text-ink-muted">
        <span className="min-w-0 truncate font-mono">{active.relativePath}</span>
        <div className="flex shrink-0 items-center gap-3">
          <span className="font-mono text-[10.5px] text-ink-faint tabular-nums">
            {lines.length} lines
          </span>
          <span className="text-ink-faint">{getLang(active.name)}</span>
          {onPreviewFile && /\.html?$/i.test(active.name) && (
            <button
              onClick={() => onPreviewFile(active)}
              className="btn-primary !h-[22px] !px-2 !text-[11px]"
            >
              <Play size={10} />
              Preview
            </button>
          )}
          {onAskAiAboutFile && (
            <button
              onClick={() => onAskAiAboutFile(active)}
              className="btn-secondary !h-[22px] !px-2 !text-[11px]"
            >
              Add to Context
            </button>
          )}
          <button
            onClick={handleCopy}
            className="btn-ghost !h-[22px] !px-1.5 !text-[11px]"
          >
            {copied ? <Check size={12} className="text-status-ok" /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      {/* Code Buffer */}
      <div className="min-h-0 flex-1 overflow-auto bg-canvas font-mono text-[12.5px] leading-[1.65]">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, i) => (
              <tr key={i} className="code-row">
                <td className="w-12 select-none border-r border-hairline/40 pr-3 pl-3 text-right align-top text-[11px] text-ink-faint tabular-nums">
                  {i + 1}
                </td>
                <td className="tok-plain whitespace-pre pl-4 pr-6 selectable">
                  {highlightLine(line)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
