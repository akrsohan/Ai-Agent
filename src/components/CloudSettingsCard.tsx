import React, { useState } from 'react';
import { Cloud, LogOut, RefreshCw, ShieldCheck, Loader2, UserRound, CheckCircle2 } from 'lucide-react';
import type { CloudStatus } from '../shared/types';

interface Props {
  cloud: CloudStatus;
  onAuth: (mode: 'signin' | 'signup', email: string, password: string) => Promise<{ ok: boolean; error?: string; message?: string }>;
  onSignOut: () => Promise<void>;
  onSync: () => Promise<{ ok: boolean; error?: string }>;
  onPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string; message?: string }>;
}

export const CloudSettingsCard: React.FC<Props> = ({ cloud, onAuth, onSignOut, onSync, onPasswordReset }) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const res = await onAuth(authMode, email.trim(), password);
      if (!res.ok) setNotice({ type: 'err', text: res.error || 'Authentication failed.' });
      else {
        setPassword('');
        setNotice({ type: 'ok', text: res.message || (authMode === 'signup' ? 'Account created.' : 'Signed in.') });
      }
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Authentication failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setNotice(null);
    const targetEmail = email.trim();
    if (!targetEmail || !/^\\S+@\\S+\\.\\S+$/.test(targetEmail)) {
      setNotice({ type: 'err', text: 'Enter your account email address first.' });
      return;
    }
    setBusy(true);
    try {
      const res = await onPasswordReset(targetEmail);
      setNotice(res.ok
        ? { type: 'ok', text: res.message || 'If an account exists, a reset link has been sent.' }
        : { type: 'err', text: res.error || 'Could not request a password reset.' });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Could not request a password reset.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setNotice(null);
    setSyncing(true);
    try {
      const res = await onSync();
      setNotice(res.ok
        ? { type: 'ok', text: 'Your Haptic account session is refreshed. Local data remains on this device.' }
        : { type: 'err', text: res.error || 'Sync failed.' });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="panel-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-hairline bg-rail px-4 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          <Cloud size={12} /> Haptic Account
        </span>
        <span className={`rounded-[4px] px-2 py-0.5 text-[10.5px] font-medium ${cloud.signedIn ? 'bg-status-ok-soft text-status-ok' : 'bg-elevated text-ink-muted'}`}>
          {cloud.signedIn ? 'Signed In' : 'Not Signed In'}
        </span>
      </div>

      <div className="space-y-4 p-5">
        {notice && (
          <div className={`rounded-[6px] border border-hairline px-3 py-2 text-[11.5px] ${notice.type === 'ok' ? 'bg-status-ok-soft text-status-ok' : 'bg-status-err-soft text-status-err'}`}>
            {notice.text}
          </div>
        )}

        {cloud.signedIn ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent-ink"><UserRound size={17} /></div>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-ink-primary">{cloud.userEmail}</div>
                <div className="text-[11px] text-ink-muted">Haptic account · Free plan</div>
              </div>
              <CheckCircle2 size={15} className="ml-auto text-status-ok" />
            </div>
            <div className="rounded-[6px] border border-hairline bg-rail px-3 py-2 text-[11px] leading-relaxed text-ink-muted">
              Your projects, source code, chats, provider API keys and settings stay on this computer. Haptic account sign-in is only for your account identity; no local workspace data is uploaded.
              {cloud.lastSyncedAt && <div className="mt-1">Last session refresh: {new Date(cloud.lastSyncedAt).toLocaleString()}</div>}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={handleSync} disabled={syncing} className="btn-primary !h-[30px]">
                {syncing ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                {syncing ? 'Refreshing...' : 'Refresh Session'}
              </button>
              <button type="button" onClick={onSignOut} className="btn-secondary !h-[30px]"><LogOut size={12} /> Sign Out</button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAuth} className="space-y-3">
            <div className="text-[12px] font-medium text-ink-primary">Sign in to your Haptic account</div>
            <p className="text-[11px] leading-relaxed text-ink-muted">Use one account across your Haptic desktop installations. No separate Supabase setup is required.</p>
            <div className="inline-flex rounded-[5px] border border-hairline-strong bg-rail p-0.5 text-[11px] font-medium">
              <button type="button" onClick={() => setAuthMode('signin')} className={`rounded-[3px] px-2.5 py-1 ${authMode === 'signin' ? 'bg-surface text-ink-primary shadow-xs' : 'text-ink-muted'}`}>Sign In</button>
              <button type="button" onClick={() => setAuthMode('signup')} className={`rounded-[3px] px-2.5 py-1 ${authMode === 'signup' ? 'bg-surface text-ink-primary shadow-xs' : 'text-ink-muted'}`}>Create Account</button>
            </div>
            <div className="space-y-2">
              <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" required className="field-input px-3 py-2 text-[12px]" />
              <input type="password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (at least 8 characters)" required minLength={8} className="field-input px-3 py-2 text-[12px]" />
            </div>
            {authMode === 'signin' && (
              <div className="flex justify-end">
                <button type="button" onClick={handlePasswordReset} disabled={busy} className="text-[11px] text-accent-ink hover:underline">
                  Forgot password?
                </button>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted"><ShieldCheck size={12} className="text-status-ok" /> Local-first by design</span>
              <button type="submit" disabled={busy} className="btn-primary !h-[30px]">
                {busy && <Loader2 size={12} className="animate-spin" />}
                {authMode === 'signup' ? 'Create Account' : 'Sign In'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
