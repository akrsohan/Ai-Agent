import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, CornerDownLeft } from 'lucide-react';

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  hint?: string;
  icon?: React.ReactNode;
  action: () => void;
}

interface Props {
  open: boolean;
  commands: CommandItem[];
  onClose: () => void;
}

export const CommandPalette: React.FC<Props> = ({ open, commands, onClose }) => {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        (c.hint || '').toLowerCase().includes(q)
    );
  }, [query, commands]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === 'Enter' && filtered[cursor]) {
      e.preventDefault();
      filtered[cursor].action();
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center pt-[14vh]"
      onMouseDown={onClose}
    >
      <div
        className="animate-panel w-full max-w-[540px] overflow-hidden rounded-[8px] bg-surface shadow-panel"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 border-b border-hairline px-3.5 py-2.5">
          <Search size={14} className="text-ink-muted shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands or projects..."
            className="flex-1 bg-transparent text-[13px] text-ink-primary placeholder-ink-faint focus:outline-none"
          />
          <span className="kbd">Esc</span>
        </div>

        <div className="max-h-[320px] overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-[12px] text-ink-muted">
              No commands match “{query}”.
            </div>
          ) : (
            filtered.map((cmd, idx) => {
              const selected = idx === cursor;
              return (
                <button
                  key={cmd.id}
                  onMouseEnter={() => setCursor(idx)}
                  onClick={() => {
                    cmd.action();
                    onClose();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-[5px] px-2.5 py-2 text-left text-[12px] ${
                    selected
                      ? 'bg-accent text-white'
                      : 'text-ink-secondary hover:bg-elevated'
                  }`}
                >
                  <span className={selected ? 'text-white/90' : 'text-ink-muted'}>
                    {cmd.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{cmd.label}</span>
                  <span
                    className={`text-[10.5px] ${
                      selected ? 'text-white/75' : 'text-ink-faint'
                    }`}
                  >
                    {cmd.group}
                  </span>
                  {cmd.hint && !selected && <span className="kbd">{cmd.hint}</span>}
                  {selected && <CornerDownLeft size={12} className="text-white/90 shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-hairline bg-rail px-3.5 py-1.5 text-[10.5px] text-ink-faint">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
          </div>
          <span>Command Palette</span>
        </div>
      </div>
    </div>
  );
};
