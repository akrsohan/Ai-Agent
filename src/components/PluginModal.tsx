import React, { useState } from 'react';
import { ExternalLink, Copy, Check, X, ShieldCheck, Loader2, Terminal } from 'lucide-react';
import type { PluginManifest } from '../shared/types';

interface ConnectProps {
  plugin: PluginManifest;
  safeStorageAvailable: boolean;
  onClose: () => void;
  onSave: (values: Record<string, string>) => Promise<void>;
}

export const PluginConnectModal: React.FC<ConnectProps> = ({
  plugin,
  safeStorageAvailable,
  onClose,
  onSave,
}) => {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    plugin.fields.forEach((f) => {
      init[f.key] = '';
    });
    return init;
  });
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleOpen = () => {
    if (plugin.portalUrl) window.haptic.openExternal(plugin.portalUrl);
  };

  const handleCopy = async () => {
    if (!plugin.portalUrl) return;
    await window.haptic.copyText(plugin.portalUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave(values);
    setSaving(false);
    onClose();
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      onMouseDown={onClose}
    >
      <div
        className="animate-panel w-full max-w-[470px] overflow-hidden rounded-[8px] bg-surface shadow-panel"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hairline bg-rail px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-ink-primary">
              Configure {plugin.name}
            </h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              {plugin.category} {plugin.mcp ? '· MCP compatible' : '· Credential plugin'}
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
            {plugin.description}
          </p>

          {plugin.portalUrl && (
            <div className="space-y-2 rounded-[6px] border border-hairline bg-rail p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                1. Open Credential Portal
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={handleOpen} className="btn-secondary flex-1">
                  <ExternalLink size={13} />
                  {plugin.portalLabel || 'Open Portal'}
                </button>
                <button type="button" onClick={handleCopy} className="btn-secondary">
                  {copied ? <Check size={13} className="text-status-ok" /> : <Copy size={13} />}
                  {copied ? 'Copied' : 'Copy URL'}
                </button>
              </div>
              <p className="truncate font-mono text-[10.5px] text-ink-faint">{plugin.portalUrl}</p>
            </div>
          )}

          {plugin.fields.length === 0 ? (
            <div className="rounded-[6px] border border-hairline bg-rail px-3 py-2.5 text-[11.5px] text-ink-secondary">
              This plugin does not require an API key. Save to enable it in Haptic.
            </div>
          ) : (
            <div className="space-y-3">
              {plugin.fields.map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="flex items-center justify-between text-[11.5px] font-medium text-ink-primary">
                    <span>{field.label}</span>
                    <span className="font-mono text-[10px] text-ink-faint">{field.key}</span>
                  </label>
                  <input
                    type={field.secret ? 'password' : 'text'}
                    value={values[field.key] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    placeholder={field.placeholder || ''}
                    required={field.required}
                    className="field-input px-3 py-2 font-mono text-[11.5px]"
                  />
                </div>
              ))}
            </div>
          )}

          {plugin.mcp && (
            <div className="flex items-center gap-2 rounded-[6px] border border-hairline bg-canvas px-3 py-2 font-mono text-[10.5px] text-ink-muted">
              <Terminal size={12} className="shrink-0 text-accent-ink" />
              <span className="truncate">
                {plugin.mcp.command} {plugin.mcp.args.join(' ')}
              </span>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-[6px] border border-hairline bg-rail px-3 py-2 text-[11px] text-ink-muted">
            <ShieldCheck size={14} className="mt-[1px] shrink-0 text-status-ok" />
            <span>
              {safeStorageAvailable
                ? 'Stored locally and encrypted with Windows DPAPI / safeStorage.'
                : 'Stored locally on this machine only.'}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 size={13} className="animate-spin" />}
              Save &amp; Enable
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface AddCustomProps {
  onClose: () => void;
  onAdd: (manifest: Omit<PluginManifest, 'id' | 'custom'>) => Promise<void>;
}

export const AddCustomPluginModal: React.FC<AddCustomProps> = ({ onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [portalUrl, setPortalUrl] = useState('');
  const [envKey, setEnvKey] = useState('');
  const [command, setCommand] = useState('npx');
  const [argsText, setArgsText] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const args = argsText
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const fields = envKey.trim()
      ? [
          {
            key: envKey.trim().toUpperCase(),
            label: envKey.trim().toUpperCase(),
            placeholder: 'Enter secret or token',
            secret: true,
            required: false,
          },
        ]
      : [];

    await onAdd({
      name: name.trim(),
      category: 'Custom',
      description: description.trim() || 'Custom MCP tool server.',
      portalUrl: portalUrl.trim() || undefined,
      fields,
      mcp: command.trim() ? { command: command.trim(), args } : undefined,
    });
    setSaving(false);
    onClose();
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      onMouseDown={onClose}
    >
      <div
        className="animate-panel w-full max-w-[490px] overflow-hidden rounded-[8px] bg-surface shadow-panel"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hairline bg-rail px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-ink-primary">Add Custom MCP Plugin</h2>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Register any standard MCP server into Haptic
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

        <form onSubmit={handleSubmit} className="space-y-3.5 p-5">
          <div className="space-y-1">
            <label className="text-[11.5px] font-medium text-ink-primary">Plugin Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Stripe MCP"
              required
              autoFocus
              className="field-input px-3 py-1.5"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11.5px] font-medium text-ink-primary">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What tools does this server provide?"
              className="field-input px-3 py-1.5"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11.5px] font-medium text-ink-primary">Command</label>
              <input
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder="npx"
                className="field-input px-2.5 py-1.5 font-mono text-[11.5px]"
              />
            </div>
            <div className="col-span-2 space-y-1">
              <label className="text-[11.5px] font-medium text-ink-primary">Arguments</label>
              <input
                value={argsText}
                onChange={(e) => setArgsText(e.target.value)}
                placeholder="-y @stripe/mcp --tools=all"
                className="field-input px-2.5 py-1.5 font-mono text-[11.5px]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11.5px] font-medium text-ink-secondary">
                Env Key (optional)
              </label>
              <input
                value={envKey}
                onChange={(e) => setEnvKey(e.target.value)}
                placeholder="STRIPE_SECRET_KEY"
                className="field-input px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11.5px] font-medium text-ink-secondary">
                Key Portal URL (optional)
              </label>
              <input
                value={portalUrl}
                onChange={(e) => setPortalUrl(e.target.value)}
                placeholder="https://..."
                className="field-input px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-hairline pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !name.trim()} className="btn-primary">
              Add Plugin
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
