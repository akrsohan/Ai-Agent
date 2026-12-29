import React, { useState } from 'react';
import { ExternalLink, Copy, Check, X, Loader2, ShieldCheck } from 'lucide-react';

interface Props {
  safeStorageAvailable: boolean;
  onClose: () => void;
  onConnect: (token: string) => Promise<{ ok: boolean; error?: string }>;
}

const GITHUB_TOKEN_URL =
  'https://github.com/settings/tokens/new?scopes=repo&description=Haptic%20Desktop';

export const GitHubModal: React.FC<Props> = ({ safeStorageAvailable, onClose, onConnect }) => {
  const [token, setToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpen = () => window.haptic.openExternal(GITHUB_TOKEN_URL);

  const handleCopy = async () => {
    await window.haptic.copyText(GITHUB_TOKEN_URL);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await onConnect(token.trim());
    setLoading(false);
    if (!res.ok) setError(res.error || 'Could not authenticate with GitHub.');
    else onClose();
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      onMouseDown={onClose}
    >
      <div
        className="animate-panel w-full max-w-[460px] overflow-hidden rounded-[8px] bg-surface shadow-panel"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hairline bg-rail px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-ink-primary">Connect GitHub</h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Personal access token authentication
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="btn-ghost !h-7 !w-7 !p-0"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-[12px] leading-relaxed text-ink-secondary">
            Authorize Haptic to list repositories, create new repositories, and push or pull changes over HTTPS. Only the <code className="font-mono text-[11px]">repo</code> scope is required.
          </p>

          <div className="space-y-2 rounded-[6px] border border-hairline bg-rail p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              1. Generate GitHub Token
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={handleOpen} className="btn-secondary flex-1">
                <ExternalLink size={13} />
                Open Token Page
              </button>
              <button type="button" onClick={handleCopy} className="btn-secondary">
                {copied ? <Check size={13} className="text-status-ok" /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy URL'}
              </button>
            </div>
            <p className="truncate font-mono text-[10.5px] text-ink-faint">{GITHUB_TOKEN_URL}</p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11.5px] font-medium text-ink-primary">
              2. Paste Personal Access Token
            </label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_... or github_pat_..."
              autoFocus
              required
              className="field-input px-3 py-2 font-mono"
            />
          </div>

          <div className="flex items-start gap-2 rounded-[6px] border border-hairline bg-rail px-3 py-2 text-[11px] text-ink-muted">
            <ShieldCheck size={14} className="mt-[1px] shrink-0 text-status-ok" />
            <span>
              {safeStorageAvailable
                ? 'Encrypted locally via Windows DPAPI / safeStorage. Never written to .git/config or logs.'
                : 'Stored locally only and never written to .git/config or logs.'}
            </span>
          </div>

          {error && (
            <div className="rounded-[6px] border border-hairline bg-status-err-soft px-3 py-2 text-[11.5px] text-status-err">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading && <Loader2 size={13} className="animate-spin" />}
              {loading ? 'Verifying...' : 'Connect GitHub'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
