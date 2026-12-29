import React, { useState } from 'react';
import { ExternalLink, Copy, Check, X, Loader2, ShieldCheck } from 'lucide-react';
import type { ConnectedProviderStatus, ProviderDefinition } from '../shared/types';

interface Props {
  provider: ProviderDefinition;
  status?: ConnectedProviderStatus;
  safeStorageAvailable: boolean;
  onClose: () => void;
  onConnect: (apiKey: string, baseUrl: string) => Promise<{ ok: boolean; error?: string }>;
}

export const ProviderModal: React.FC<Props> = ({
  provider,
  status,
  safeStorageAvailable,
  onClose,
  onConnect,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState(status?.baseUrl || provider.defaultBaseUrl);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenPage = () => {
    if (provider.apiKeyUrl) window.haptic.openExternal(provider.apiKeyUrl);
  };

  const handleCopyLink = async () => {
    if (!provider.apiKeyUrl) return;
    await window.haptic.copyText(provider.apiKeyUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await onConnect(apiKey.trim(), baseUrl.trim());
    setLoading(false);
    if (!res.ok) setError(res.error || 'Connection validation failed.');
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
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline bg-rail px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-ink-primary">
              Configure {provider.name}
            </h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {provider.authType === 'local'
                ? 'Local endpoint configuration'
                : 'API key authentication'}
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
            {provider.hint}
          </p>

          {provider.authType === 'apiKey' && provider.apiKeyUrl && (
            <div className="space-y-2 rounded-[6px] border border-hairline bg-rail p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                1. Obtain API Key
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleOpenPage}
                  className="btn-secondary flex-1"
                >
                  <ExternalLink size={13} />
                  Open Key Portal
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="btn-secondary"
                >
                  {copied ? <Check size={13} className="text-status-ok" /> : <Copy size={13} />}
                  {copied ? 'Copied' : 'Copy URL'}
                </button>
              </div>
              <p className="truncate font-mono text-[10.5px] text-ink-faint">
                {provider.apiKeyUrl}
              </p>
            </div>
          )}

          {provider.authType === 'apiKey' && (
            <div className="space-y-1.5">
              <label className="block text-[11.5px] font-medium text-ink-primary">
                2. API Key
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter provider API key"
                autoFocus
                className="field-input px-3 py-2 font-mono"
                required
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[11.5px] font-medium text-ink-secondary">
              API Base URL
            </label>
            <input
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="field-input px-3 py-1.5 font-mono text-[11.5px]"
            />
          </div>

          <div className="flex items-start gap-2 rounded-[6px] border border-hairline bg-rail px-3 py-2 text-[11px] text-ink-muted">
            <ShieldCheck size={14} className="mt-[1px] shrink-0 text-status-ok" />
            <span>
              {safeStorageAvailable
                ? 'Credentials are encrypted locally using Windows OS credential storage (safeStorage).'
                : 'Credentials are stored locally and are not transmitted to Haptic servers.'}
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
              {loading ? 'Validating...' : 'Save & Connect'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
