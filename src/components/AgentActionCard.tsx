import React, { useState } from 'react';
import {
  FilePlus2,
  Trash2,
  Terminal,
  Check,
  X,
  ChevronDown,
  ChevronRight,
  Loader2,
  Play,
  AlertCircle,
} from 'lucide-react';
import type { AgentAction, AgentActionResult } from '../shared/types';

interface Props {
  action: AgentAction;
  result?: AgentActionResult;
  onApply: (action: AgentAction) => void;
  onReject: (action: AgentAction) => void;
}

export const AgentActionCard: React.FC<Props> = ({ action, result, onApply, onReject }) => {
  const [expanded, setExpanded] = useState(action.type !== 'delete_file');
  const status = result?.status || 'pending';

  const meta =
    action.type === 'write_file'
      ? { label: 'WRITE FILE', icon: FilePlus2, tone: 'text-accent-ink bg-accent-soft' }
      : action.type === 'delete_file'
      ? { label: 'DELETE FILE', icon: Trash2, tone: 'text-status-err bg-status-err-soft' }
      : { label: 'RUN COMMAND', icon: Terminal, tone: 'text-status-warn bg-status-warn-soft' };

  const Icon = meta.icon;
  const target = action.type === 'run_command' ? action.command : action.path;

  return (
    <div className="overflow-hidden rounded-[6px] border border-hairline-strong bg-canvas">
      {/* Action Header */}
      <div className="flex items-center gap-2 border-b border-hairline bg-rail px-2.5 py-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-ink-faint hover:text-ink-primary"
          aria-label="Toggle action details"
        >
          {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold ${meta.tone}`}
        >
          <Icon size={10} />
          {meta.label}
        </span>

        <span className="min-w-0 flex-1 truncate font-mono text-[11px] font-medium text-ink-primary">
          {target}
        </span>

        {status === 'applied' && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-status-ok-soft px-1.5 py-0.5 text-[10px] font-medium text-status-ok">
            <Check size={10} />
            Applied
          </span>
        )}
        {status === 'rejected' && (
          <span className="shrink-0 rounded-[4px] bg-elevated px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
            Rejected
          </span>
        )}
        {status === 'running' && (
          <Loader2 size={12} className="shrink-0 animate-spin text-accent-ink" />
        )}
        {status === 'error' && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-status-err-soft px-1.5 py-0.5 text-[10px] font-medium text-status-err">
            <AlertCircle size={10} />
            Failed
          </span>
        )}
      </div>

      {/* Summary */}
      {action.summary && (
        <div className="border-b border-hairline/60 px-3 py-1.5 text-[11px] text-ink-secondary">
          {action.summary}
        </div>
      )}

      {/* Expandable Preview */}
      {expanded && action.type === 'write_file' && action.content !== undefined && (
        <pre className="tok-plain max-h-[190px] overflow-auto bg-canvas px-3 py-2 font-mono text-[11px] leading-relaxed selectable">
          {action.content}
        </pre>
      )}
      {expanded && action.type === 'run_command' && action.command && (
        <div className="bg-canvas px-3 py-2 font-mono text-[11px] text-accent-ink selectable">
          &gt; {action.command}
        </div>
      )}

      {/* Execution Output / Error */}
      {result?.output && (
        <pre className="max-h-[130px] overflow-auto border-t border-hairline bg-rail px-3 py-2 font-mono text-[10.5px] text-ink-secondary selectable">
          {result.output}
        </pre>
      )}
      {result?.error && (
        <div className="border-t border-hairline bg-status-err-soft px-3 py-1.5 text-[11px] text-status-err selectable">
          {result.error}
        </div>
      )}

      {/* Approval Buttons */}
      {status === 'pending' && (
        <div className="flex items-center justify-end gap-1.5 border-t border-hairline bg-rail/60 px-2.5 py-1.5">
          <button
            type="button"
            onClick={() => onReject(action)}
            className="btn-ghost !h-[24px] !px-2 !text-[11px]"
          >
            <X size={11} />
            Reject
          </button>
          <button
            type="button"
            onClick={() => onApply(action)}
            className="btn-primary !h-[24px] !px-2.5 !text-[11px]"
          >
            {action.type === 'run_command' ? <Play size={10} /> : <Check size={11} />}
            {action.type === 'run_command'
              ? 'Run'
              : action.type === 'delete_file'
              ? 'Delete'
              : 'Apply'}
          </button>
        </div>
      )}
    </div>
  );
};
