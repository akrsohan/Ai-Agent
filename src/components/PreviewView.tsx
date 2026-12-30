import React, { useEffect, useState } from 'react';
import {
  RotateCw,
  ExternalLink,
  Monitor,
  Smartphone,
  X,
  Globe,
  Code2,
} from 'lucide-react';

export interface PreviewTarget {
  mode: 'file' | 'url';
  title: string;
  src: string;
}

interface Props {
  target: PreviewTarget;
  onChangeUrl: (url: string) => void;
  onBackToCode: () => void;
  onClose: () => void;
}

export const PreviewView: React.FC<Props> = ({
  target,
  onChangeUrl,
  onBackToCode,
  onClose,
}) => {
  const [urlInput, setUrlInput] = useState(target.src);
  const [reloadKey, setReloadKey] = useState(0);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  useEffect(() => {
    setUrlInput(target.src);
    setReloadKey((k) => k + 1);
  }, [target.src]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let next = urlInput.trim();
    if (!next) return;
    if (!/^(https?:\/\/|file:\/\/)/i.test(next)) {
      if (/^(localhost|127\.0\.0\.1)(:\d+)?/i.test(next)) {
        next = `http://${next}`;
      } else {
        next = `https://${next}`;
      }
    }
    onChangeUrl(next);
  };

  const handleOpenExternal = () => {
    if (/^https?:\/\//i.test(target.src)) {
      window.haptic.openExternal(target.src);
    } else if (/^file:\/\//i.test(target.src)) {
      // Fall back to terminal open on Windows for local HTML files
      const cleanPath = decodeURIComponent(target.src.replace(/^file:\/\/\//i, '')).replace(/\//g, '\\');
      window.haptic.runCommand({ command: `start "" "${cleanPath}"` });
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      {/* Preview Toolbar */}
      <div className="flex h-[38px] shrink-0 items-center gap-2 border-b border-hairline bg-rail px-3">
        <button
          onClick={onBackToCode}
          title="Back to Code"
          className="btn-ghost !h-[26px] !px-2 !text-[11px] shrink-0"
        >
          <Code2 size={13} />
          Code
        </button>

        <button
          onClick={() => setReloadKey((k) => k + 1)}
          title="Reload Preview"
          aria-label="Reload preview"
          className="btn-ghost !h-[26px] !w-[26px] !p-0 shrink-0"
        >
          <RotateCw size={13} />
        </button>

        <form onSubmit={handleSubmit} className="relative flex min-w-0 flex-1 items-center">
          <Globe
            size={12}
            className="pointer-events-none absolute left-2.5 text-ink-faint"
          />
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="http://localhost:5173"
            className="field-input !h-[26px] pl-7 pr-2.5 font-mono text-[11px]"
          />
        </form>

        <div className="inline-flex shrink-0 rounded-[5px] border border-hairline-strong bg-surface p-0.5">
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            title="Desktop View"
            className={`rounded-[3px] p-1 transition ${
              viewport === 'desktop'
                ? 'bg-elevated text-ink-primary'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <Monitor size={12} />
          </button>
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            title="Mobile View (390px)"
            className={`rounded-[3px] p-1 transition ${
              viewport === 'mobile'
                ? 'bg-elevated text-ink-primary'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <Smartphone size={12} />
          </button>
        </div>

        <button
          type="button"
          onClick={handleOpenExternal}
          title="Open in default browser"
          aria-label="Open in browser"
          className="btn-ghost !h-[26px] !w-[26px] !p-0 shrink-0"
        >
          <ExternalLink size={13} />
        </button>

        <button
          type="button"
          onClick={onClose}
          title="Close Preview"
          aria-label="Close preview"
          className="btn-ghost !h-[26px] !w-[26px] !p-0 shrink-0"
        >
          <X size={13} />
        </button>
      </div>

      {/* Preview Surface */}
      <div className="flex min-h-0 flex-1 items-stretch justify-center overflow-auto bg-elevated/40 p-0">
        <div
          className={`flex h-full min-h-0 bg-white transition-all duration-150 ${
            viewport === 'mobile'
              ? 'my-3 h-[calc(100%-24px)] w-[390px] max-w-full rounded-[8px] border border-hairline-strong shadow-panel overflow-hidden'
              : 'w-full'
          }`}
        >
          <iframe
            key={reloadKey}
            src={target.src}
            title={target.title}
            sandbox="allow-scripts allow-forms allow-modals allow-popups allow-same-origin"
            className="h-full w-full border-0 bg-white"
          />
        </div>
      </div>

      {/* Quick Info Footer */}
      <div className="flex h-[24px] shrink-0 items-center justify-between border-t border-hairline bg-rail px-3 text-[10.5px] text-ink-muted">
        <span className="truncate font-medium text-ink-secondary">
          Live Preview · {target.title}
        </span>
        <span className="shrink-0 font-mono text-ink-faint">
          {viewport === 'mobile' ? '390px' : '100%'} · {target.mode === 'file' ? 'Local File' : 'Server URL'}
        </span>
      </div>
    </div>
  );
};
