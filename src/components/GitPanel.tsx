import React, { useEffect, useState } from 'react';
import {
  GitBranch,
  RefreshCw,
  ArrowDown,
  ArrowUp,
  Plus,
  Minus,
  Check,
  Github,
  ExternalLink,
  Unplug,
  FolderOpen,
  Link2,
} from 'lucide-react';
import type { GitHubRepo, GitHubStatus, GitStatusSnapshot } from '../shared/types';

interface Props {
  github: GitHubStatus;
  activeProjectName?: string;
  onOpenFolder: () => void;
  onOpenGitHubModal: () => void;
  onDisconnectGitHub: () => void;
}

export const GitPanel: React.FC<Props> = ({
  github,
  activeProjectName,
  onOpenFolder,
  onOpenGitHubModal,
  onDisconnectGitHub,
}) => {
  const [status, setStatus] = useState<GitStatusSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [commitMsg, setCommitMsg] = useState('');
  const [newBranch, setNewBranch] = useState('');
  const [showBranchInput, setShowBranchInput] = useState(false);

  const [selectedDiff, setSelectedDiff] = useState<{ path: string; staged: boolean; text: string } | null>(null);

  // GitHub repos
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [newRepoName, setNewRepoName] = useState('');
  const [newRepoPrivate, setNewRepoPrivate] = useState(true);
  const [creatingRepo, setCreatingRepo] = useState(false);

  const refresh = async () => {
    setLoading(true);
    const snap = await window.haptic.gitStatus();
    setStatus(snap);
    setLoading(false);
  };

  const loadRepos = async () => {
    if (!github.connected) {
      setRepos([]);
      return;
    }
    setReposLoading(true);
    const res = await window.haptic.githubListRepos();
    setReposLoading(false);
    if (res.ok) setRepos(res.repos);
  };

  useEffect(() => {
    refresh();
  }, [activeProjectName]);

  useEffect(() => {
    loadRepos();
  }, [github.connected]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const handleInit = async () => {
    setBusyMsg('Initializing repository...');
    const res = await window.haptic.gitInit();
    setBusyMsg(null);
    setStatus(res.status);
    if (res.ok) showNotice('ok', 'Git repository initialized.');
    else showNotice('err', res.error || 'Failed to initialize repository.');
  };

  const handleStage = async (filePath?: string, all = false) => {
    const res = await window.haptic.gitStage({ filePath, all });
    setStatus(res.status);
    if (!res.ok && res.error) showNotice('err', res.error);
  };

  const handleUnstage = async (filePath: string) => {
    const res = await window.haptic.gitUnstage(filePath);
    setStatus(res.status);
    if (!res.ok && res.error) showNotice('err', res.error);
  };

  const handleCommit = async () => {
    if (!commitMsg.trim()) return;
    setBusyMsg('Committing...');
    const res = await window.haptic.gitCommit(commitMsg.trim());
    setBusyMsg(null);
    setStatus(res.status);
    if (res.ok) {
      setCommitMsg('');
      setSelectedDiff(null);
      showNotice('ok', 'Changes committed.');
    } else {
      showNotice('err', res.error || 'Commit failed. Make sure changes are staged.');
    }
  };

  const handleOpenDiff = async (filePath: string, staged: boolean) => {
    const res = await window.haptic.gitDiff({ filePath, staged });
    setSelectedDiff({ path: filePath, staged, text: res.diff || '(No diff output)' });
  };

  const handleCheckout = async (branch: string, create = false) => {
    setBusyMsg(create ? `Creating branch ${branch}...` : `Switching to ${branch}...`);
    const res = await window.haptic.gitCheckout({ branch, create });
    setBusyMsg(null);
    setStatus(res.status);
    if (res.ok) {
      setNewBranch('');
      setShowBranchInput(false);
      showNotice('ok', `Now on branch "${branch}".`);
    } else {
      showNotice('err', res.error || 'Branch operation failed.');
    }
  };

  const handlePull = async () => {
    setBusyMsg('Pulling from origin...');
    const res = await window.haptic.gitPull();
    setBusyMsg(null);
    setStatus(res.status);
    if (res.ok) showNotice('ok', 'Pulled latest changes.');
    else showNotice('err', res.error || 'Pull failed.');
  };

  const handlePush = async () => {
    setBusyMsg('Pushing to origin...');
    const res = await window.haptic.gitPush();
    setBusyMsg(null);
    setStatus(res.status);
    if (res.ok) showNotice('ok', 'Pushed changes to remote.');
    else showNotice('err', res.error || 'Push failed.');
  };

  const handleLinkRepo = async (cloneUrl: string, fullName: string) => {
    const res = await window.haptic.gitSetRemote(cloneUrl);
    setStatus(res.status);
    if (res.ok) showNotice('ok', `Linked origin to ${fullName}.`);
    else showNotice('err', res.error || 'Failed to link remote.');
  };

  const handleCreateRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRepoName.trim()) return;
    setCreatingRepo(true);
    const res = await window.haptic.githubCreateRepo({
      name: newRepoName.trim(),
      isPrivate: newRepoPrivate,
      linkOrigin: Boolean(status?.hasProject),
    });
    setCreatingRepo(false);
    if (!res.ok) {
      showNotice('err', res.error || 'Could not create GitHub repository.');
      return;
    }
    setNewRepoName('');
    if (res.status) setStatus(res.status);
    showNotice('ok', `Created ${res.repo?.fullName}${status?.hasProject ? ' and linked origin.' : '.'}`);
    loadRepos();
  };

  const staged = status?.changes.filter((c) => c.staged) || [];
  const unstaged = status?.changes.filter((c) => !c.staged) || [];

  return (
    <main className="min-w-0 flex-1 overflow-y-auto bg-canvas px-10 py-8">
      <div className="mx-auto max-w-[1040px] space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-ink-primary">
              Source Control
            </h1>
            <p className="mt-1 text-[12.5px] text-ink-muted">
              Manage local Git changes, branches, commits, and GitHub remotes.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {status?.isRepo && (
              <>
                <button onClick={handlePull} disabled={Boolean(busyMsg)} className="btn-secondary">
                  <ArrowDown size={13} />
                  Pull{status.behind > 0 ? ` (${status.behind})` : ''}
                </button>
                <button onClick={handlePush} disabled={Boolean(busyMsg)} className="btn-primary">
                  <ArrowUp size={13} />
                  Push{status.ahead > 0 ? ` (${status.ahead})` : ''}
                </button>
              </>
            )}
            <button onClick={refresh} disabled={loading} className="btn-secondary">
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {(busyMsg || notice) && (
          <div
            className={`rounded-[6px] border px-3.5 py-2 text-[12px] ${
              busyMsg
                ? 'border-hairline bg-elevated text-ink-secondary'
                : notice?.type === 'ok'
                ? 'border-hairline bg-status-ok-soft text-status-ok'
                : 'border-hairline bg-status-err-soft text-status-err'
            }`}
          >
            {busyMsg || notice?.text}
          </div>
        )}

        {/* GitHub Account Card */}
        <div className="panel-card flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-hairline bg-elevated text-ink-primary">
              <Github size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ink-primary">
                GitHub Account
                <span
                  className={`rounded-[4px] px-1.5 py-0.5 text-[10px] font-medium ${
                    github.connected
                      ? 'bg-status-ok-soft text-status-ok'
                      : 'bg-elevated text-ink-muted'
                  }`}
                >
                  {github.connected ? `@${github.username}` : 'Not connected'}
                </span>
              </div>
              <div className="text-[11.5px] text-ink-muted">
                {github.connected
                  ? 'Authenticated via encrypted personal access token.'
                  : 'Connect GitHub to create repositories and push over HTTPS.'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {github.connected && github.htmlUrl && (
              <button
                onClick={() => window.haptic.openExternal(github.htmlUrl!)}
                className="btn-secondary"
              >
                <ExternalLink size={12} />
                Profile
              </button>
            )}
            <button
              onClick={onOpenGitHubModal}
              className={github.connected ? 'btn-secondary' : 'btn-primary'}
            >
              {github.connected ? 'Update Token' : 'Connect GitHub'}
            </button>
            {github.connected && (
              <button
                onClick={onDisconnectGitHub}
                title="Disconnect GitHub"
                className="btn-danger-outline"
              >
                <Unplug size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Repository State */}
        {!status?.hasProject ? (
          <div className="panel-card flex flex-col items-start gap-3 p-6">
            <div className="text-[13.5px] font-semibold text-ink-primary">
              No local folder open
            </div>
            <p className="text-[12px] text-ink-muted">
              Open a project folder to inspect Git status, commit changes, or push to GitHub.
            </p>
            <button onClick={onOpenFolder} className="btn-primary">
              <FolderOpen size={13} />
              Open Folder
            </button>
          </div>
        ) : !status.gitInstalled ? (
          <div className="panel-card p-6 text-[12.5px] text-status-err">
            {status.error || 'Git is not installed on this system.'}
          </div>
        ) : !status.isRepo ? (
          <div className="panel-card flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <div className="text-[13.5px] font-semibold text-ink-primary">
                Not a Git repository
              </div>
              <p className="mt-0.5 text-[12px] text-ink-muted">
                Initialize Git in <span className="font-medium text-ink-secondary">{activeProjectName}</span> to start tracking changes.
              </p>
            </div>
            <button onClick={handleInit} className="btn-primary">
              Initialize Repository
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            {/* Left Column: Branches, Changes, Commit, Log */}
            <div className="space-y-4 lg:col-span-2">
              {/* Branch Bar */}
              <div className="panel-card p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <GitBranch size={14} className="shrink-0 text-accent-ink" />
                    <select
                      value={status.branch}
                      onChange={(e) => handleCheckout(e.target.value, false)}
                      className="field-input !w-auto min-w-[110px] px-2 py-1 font-mono text-[11.5px]"
                    >
                      {status.branches.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={() => setShowBranchInput((v) => !v)}
                    className="btn-ghost !h-7 !text-[11px]"
                  >
                    <Plus size={12} />
                    New Branch
                  </button>
                </div>

                {showBranchInput && (
                  <div className="flex gap-1.5">
                    <input
                      value={newBranch}
                      onChange={(e) => setNewBranch(e.target.value)}
                      placeholder="feature/my-branch"
                      className="field-input px-2.5 py-1 font-mono text-[11px]"
                    />
                    <button
                      onClick={() => handleCheckout(newBranch.trim(), true)}
                      disabled={!newBranch.trim()}
                      className="btn-primary !h-[28px] !px-2.5 !text-[11px]"
                    >
                      Create
                    </button>
                  </div>
                )}

                <div className="truncate font-mono text-[10.5px] text-ink-faint">
                  origin: {status.remoteUrl || '(not linked)'}
                </div>
              </div>

              {/* Commit Box */}
              <div className="panel-card p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                    Changes ({staged.length + unstaged.length})
                  </span>
                  {unstaged.length > 0 && (
                    <button
                      onClick={() => handleStage(undefined, true)}
                      className="text-[11px] font-medium text-accent-ink hover:underline"
                    >
                      Stage All
                    </button>
                  )}
                </div>

                <textarea
                  rows={2}
                  value={commitMsg}
                  onChange={(e) => setCommitMsg(e.target.value)}
                  placeholder="Commit message..."
                  className="field-input resize-none px-2.5 py-2 text-[12px]"
                />
                <button
                  onClick={handleCommit}
                  disabled={!commitMsg.trim() || staged.length === 0 || Boolean(busyMsg)}
                  className="btn-primary w-full"
                >
                  <Check size={13} />
                  Commit ({staged.length} staged)
                </button>

                {/* Staged List */}
                {staged.length > 0 && (
                  <div className="space-y-1 pt-2 border-t border-hairline">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
                      Staged
                    </div>
                    {staged.map((c) => (
                      <div
                        key={`s-${c.path}`}
                        className="flex items-center gap-2 rounded-[5px] px-2 py-1 text-[11.5px] hover:bg-elevated"
                      >
                        <button
                          onClick={() => handleOpenDiff(c.path, true)}
                          className="min-w-0 flex-1 truncate text-left font-mono text-ink-primary"
                        >
                          {c.path}
                        </button>
                        <span className="font-mono text-[10px] text-status-ok">{c.status}</span>
                        <button
                          onClick={() => handleUnstage(c.path)}
                          title="Unstage"
                          className="text-ink-muted hover:text-ink-primary"
                        >
                          <Minus size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Unstaged List */}
                {unstaged.length > 0 && (
                  <div className="space-y-1 pt-2 border-t border-hairline">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
                      Unstaged / Untracked
                    </div>
                    {unstaged.map((c) => (
                      <div
                        key={`u-${c.path}`}
                        className="flex items-center gap-2 rounded-[5px] px-2 py-1 text-[11.5px] hover:bg-elevated"
                      >
                        <button
                          onClick={() => handleOpenDiff(c.path, false)}
                          className="min-w-0 flex-1 truncate text-left font-mono text-ink-secondary"
                        >
                          {c.path}
                        </button>
                        <span className="font-mono text-[10px] text-status-warn">{c.status}</span>
                        <button
                          onClick={() => handleStage(c.path, false)}
                          title="Stage file"
                          className="text-ink-muted hover:text-ink-primary"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Commits */}
              <div className="panel-card overflow-hidden">
                <div className="border-b border-hairline bg-rail px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  Recent Commits
                </div>
                <div className="divide-y divide-hairline max-h-[240px] overflow-y-auto">
                  {status.commits.length === 0 ? (
                    <div className="px-3.5 py-4 text-[11.5px] text-ink-faint">No commits yet.</div>
                  ) : (
                    status.commits.map((cm) => (
                      <div key={cm.hash} className="px-3.5 py-2.5 text-[11.5px]">
                        <div className="truncate font-medium text-ink-primary">{cm.message}</div>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-ink-faint">
                          <span>{cm.shortHash}</span>
                          <span>·</span>
                          <span className="truncate font-sans">{cm.author}</span>
                          <span className="ml-auto shrink-0 font-sans">{cm.date}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Diff Viewer + GitHub Repositories */}
            <div className="space-y-4 lg:col-span-3">
              {/* Diff Viewer */}
              <div className="panel-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-hairline bg-rail px-4 py-2 text-[11px]">
                  <span className="font-semibold uppercase tracking-wide text-ink-muted">
                    Diff Preview
                  </span>
                  {selectedDiff && (
                    <span className="truncate font-mono text-ink-secondary">
                      {selectedDiff.path} {selectedDiff.staged ? '(staged)' : ''}
                    </span>
                  )}
                </div>
                {selectedDiff ? (
                  <pre className="max-h-[300px] overflow-auto bg-canvas p-3 font-mono text-[11.5px] leading-relaxed selectable">
                    {selectedDiff.text.split(/\r?\n/).map((line, idx) => (
                      <div
                        key={idx}
                        className={
                          line.startsWith('+') && !line.startsWith('+++')
                            ? 'bg-status-ok-soft text-status-ok'
                            : line.startsWith('-') && !line.startsWith('---')
                            ? 'bg-status-err-soft text-status-err'
                            : line.startsWith('@@')
                            ? 'text-accent-ink'
                            : 'text-ink-secondary'
                        }
                      >
                        {line || ' '}
                      </div>
                    ))}
                  </pre>
                ) : (
                  <div className="px-4 py-10 text-center text-[12px] text-ink-faint">
                    Select a changed file on the left to inspect its diff.
                  </div>
                )}
              </div>

              {/* GitHub Repos */}
              {github.connected && (
                <div className="panel-card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-hairline bg-rail px-4 py-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                      GitHub Repositories
                    </span>
                    <button onClick={loadRepos} className="btn-ghost !h-6 !text-[11px]">
                      <RefreshCw size={11} className={reposLoading ? 'animate-spin' : ''} />
                      Reload
                    </button>
                  </div>

                  {/* Quick Create Repo */}
                  <form
                    onSubmit={handleCreateRepo}
                    className="flex flex-wrap items-center gap-2 border-b border-hairline px-4 py-3"
                  >
                    <input
                      value={newRepoName}
                      onChange={(e) => setNewRepoName(e.target.value)}
                      placeholder="New repository name..."
                      className="field-input flex-1 min-w-[160px] px-2.5 py-1.5 font-mono text-[11.5px]"
                    />
                    <label className="flex items-center gap-1.5 text-[11.5px] text-ink-muted">
                      <input
                        type="checkbox"
                        checked={newRepoPrivate}
                        onChange={(e) => setNewRepoPrivate(e.target.checked)}
                        className="accent-[#2f6feb]"
                      />
                      Private
                    </label>
                    <button
                      type="submit"
                      disabled={creatingRepo || !newRepoName.trim()}
                      className="btn-primary !h-[30px]"
                    >
                      <Plus size={12} />
                      {creatingRepo ? 'Creating...' : 'Create & Link'}
                    </button>
                  </form>

                  <div className="divide-y divide-hairline max-h-[260px] overflow-y-auto">
                    {repos.length === 0 ? (
                      <div className="px-4 py-5 text-center text-[12px] text-ink-faint">
                        {reposLoading ? 'Loading repositories...' : 'No repositories found.'}
                      </div>
                    ) : (
                      repos.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 text-[12px] hover:bg-elevated/40"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-mono font-medium text-ink-primary">
                                {r.fullName}
                              </span>
                              <span className="rounded-[4px] bg-elevated px-1.5 py-0.5 text-[9.5px] text-ink-muted">
                                {r.private ? 'Private' : 'Public'}
                              </span>
                            </div>
                            {r.description && (
                              <div className="truncate text-[11px] text-ink-faint">
                                {r.description}
                              </div>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              onClick={() => handleLinkRepo(r.cloneUrl, r.fullName)}
                              className="btn-secondary !h-[26px] !px-2 !text-[11px]"
                            >
                              <Link2 size={11} />
                              Link Origin
                            </button>
                            <button
                              onClick={() => window.haptic.openExternal(r.htmlUrl)}
                              aria-label="Open on GitHub"
                              className="btn-ghost !h-[26px] !w-[26px] !p-0"
                            >
                              <ExternalLink size={12} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
