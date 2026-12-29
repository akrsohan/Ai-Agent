import React, { useState } from 'react';
import { Cloud, LogOut, RefreshCw, ShieldCheck, Loader2 } from 'lucide-react';
import type { CloudStatus } from '../shared/types';

interface Props {
  cloud: CloudStatus;
  onConfigure: (supabaseUrl: string, publishableKey: string) => Promise<{ ok: boolean; error?: string }>;
  onAuth: (mode: 'signin' | 'signup', email: string, password: string) => Promise<{ ok: boolean; error?: string; message?: string }>;
  onSignOut: () => Promise<void>;
  onSync: () => Promise<{ ok: boolean; error?: string }>;
}

export const CloudSettingsCard: React.FC<Props> = ({
  cloud,
  onConfigure,
  onAuth,
  onSignOut,
  onSync,
}) => {
  const [url, setUrl] = useState(cloud.supabaseUrl || '');
  const [publishableKey, setPublishableKey] = useState('');
  const [showConfig, setShowConfig] = useState(!cloud.configured);

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    const res = await onConfigure(url.trim(), publishableKey.trim());
    setBusy(false);
    if (!res.ok) {
      setNotice({ type: 'err', text: res.error || 'Could not save Supabase configuration.' });
    } else {
      setPublishableKey('');
      setShowConfig(false);
      setNotice({ type: 'ok', text: 'Supabase endpoint saved securely.' });
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    const res = await onAuth(authMode, email.trim(), password);
    setBusy(false);
    if (!res.ok) {
      setNotice({ type: 'err', text: res.error || 'Authentication failed.' });
    } else {
      setPassword('');
      setNotice({
        type: 'ok',
        text: res.message || (authMode === 'signup' ? 'Account created.' : 'Signed in.'),
      });
    }
  };

  const handleSync = async () => {
    setNotice(null);
    setSyncing(true);
    const res = await onSync();
    setSyncing(false);
    if (!res.ok) {
      setNotice({ type: 'err', text: res.error || 'Sync failed.' });
    } else {
      setNotice({ type: 'ok', text: 'Metadata & chat history synced (zero source code uploaded).' });
    }
  };

  return (
    <div className="panel-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-hairline bg-rail px-4 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          <Cloud size={12} />
          Haptic Cloud Account (Supabase)
        </span>
        <div className="flex items-center gap-2">
          {cloud.configured && (
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              className="text-[11px] text-accent-ink hover:underline"
            >
              {showConfig ? 'Hide Config' : 'Edit Endpoint'}
            </button>
          )}
          <span
            className={`rounded-[4px] px-2 py-0.5 text-[10.5px] font-medium ${
              cloud.signedIn
                ? 'bg-status-ok-soft text-status-ok'
                : 'bg-elevated text-ink-muted'
            }`}
          >
            {cloud.signedIn ? 'Signed In' : cloud.configured ? 'Configured' : 'Optional'}
          </span>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {notice && (
          <div
            className={`rounded-[6px] border border-hairline px-3 py-2 text-[11.5px] ${
              notice.type === 'ok'
                ? 'bg-status-ok-soft text-status-ok'
                : 'bg-status-err-soft text-status-err'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Endpoint Configuration */}
        {showConfig && (
          <form onSubmit={handleSaveConfig} className="space-y-3 rounded-[6px] border border-hairline bg-rail p-3.5">
            <div className="text-[11.5px] font-medium text-ink-primary">
              Connect Your Supabase Project
            </div>
            <p className="text-[11px] leading-relaxed text-ink-muted">
              Use only your <strong>Project URL</strong> and public <strong>Publishable / Anon Key</strong>. Secret keys (<code className="font-mono">sb_secret_</code>) are blocked for security.
            </p>
            <div className="space-y-2">
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://your-project-ref.supabase.co"
                required
                className="field-input px-3 py-1.5 font-mono text-[11.5px]"
              />
              <input
                type="password"
                value={publishableKey}
                onChange={(e) => setPublishableKey(e.target.value)}
                placeholder="sb_publishable_... or anon eyJ..."
                required
                className="field-input px-3 py-1.5 font-mono text-[11.5px]"
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={busy} className="btn-primary !h-[28px]">
                {busy && <Loader2 size={12} className="animate-spin" />}
                Save Endpoint
              </button>
            </div>
          </form>
        )}

        {/* Signed-in Sync View */}
        {cloud.configured && cloud.signedIn && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-medium text-ink-primary">{cloud.userEmail}</div>
              <div className="text-[11px] text-ink-muted">
                {cloud.lastSyncedAt
                  ? `Last synced: ${new Date(cloud.lastSyncedAt).toLocaleString()}`
                  : 'Not synced yet — syncs project names & chat history only.'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleSync} disabled={syncing} className="btn-primary !h-[30px]">
                <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
                {syncing ? 'Syncing...' : 'Sync Metadata'}
              </button>
              <button onClick={onSignOut} className="btn-secondary !h-[30px]">
                <LogOut size={12} />
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Sign-in / Sign-up Form */}
        {cloud.configured && !cloud.signedIn && (
          <form onSubmit={handleAuth} className="space-y-3">
            <div className="inline-flex rounded-[5px] border border-hairline-strong bg-rail p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setAuthMode('signin')}
                className={`rounded-[3px] px-2.5 py-0.5 ${
                  authMode === 'signin' ? 'bg-surface text-ink-primary shadow-xs' : 'text-ink-muted'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`rounded-[3px] px-2.5 py-0.5 ${
                  authMode === 'signup' ? 'bg-surface text-ink-primary shadow-xs' : 'text-ink-muted'
                }`}
              >
                Create Account
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                required
                className="field-input px-3 py-1.5"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                required
                minLength={6}
                className="field-input px-3 py-1.5"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                <ShieldCheck size={12} className="text-status-ok" />
                Source code stays local
              </span>
              <button type="submit" disabled={busy} className="btn-primary !h-[30px]">
                {busy && <Loader2 size={12} className="animate-spin" />}
                {authMode === 'signup' ? 'Sign Up' : 'Sign In'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
