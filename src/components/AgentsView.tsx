import React, { useEffect, useState } from 'react';
import {
  Bot,
  Layers,
  Code2,
  Palette,
  Eye,
  TestTube2,
  GitBranch,
  Play,
  Loader2,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  RefreshCw,
  Brain,
  Copy,
  type LucideIcon,
} from 'lucide-react';
import {
  PROVIDERS,
  type AgentRole,
  type AgentWorktree,
  type MemoryCategory,
  type PipelineStepResult,
  type ProjectMemoryItem,
  type ProviderId,
} from '../shared/types';

interface Props {
  agents: AgentRole[];
  projectKey: string;
  activeProjectName?: string;
  connectedProviderIds: ProviderId[];
  onToggleAgent: (id: string, enabled: boolean) => Promise<void>;
  onUpdateAgentProvider: (id: string, providerId?: ProviderId) => Promise<void>;
}

const AGENT_ICONS: Record<string, LucideIcon> = {
  architect: Layers,
  developer: Code2,
  designer: Palette,
  reviewer: Eye,
  tester: TestTube2,
  devops: GitBranch,
};

const MEMORY_CATEGORIES: { id: MemoryCategory; label: string }[] = [
  { id: 'goal', label: 'Goal' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'decision', label: 'Decision' },
  { id: 'convention', label: 'Convention' },
];

type SectionTab = 'roster' | 'pipeline' | 'worktrees' | 'memory';

export const AgentsView: React.FC<Props> = ({
  agents,
  projectKey,
  activeProjectName,
  connectedProviderIds,
  onToggleAgent,
  onUpdateAgentProvider,
}) => {
  const [section, setSection] = useState<SectionTab>('roster');

  // Pipeline runner state
  const [goal, setGoal] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<string[]>(() =>
    agents.filter((a) => a.enabled).map((a) => a.id)
  );
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [steps, setSteps] = useState<PipelineStepResult[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Worktrees state
  const [worktrees, setWorktrees] = useState<AgentWorktree[]>([]);
  const [wtLoading, setWtLoading] = useState(false);
  const [wtBusy, setWtBusy] = useState<string | null>(null);
  const [wtNotice, setWtNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Project memory state
  const [memories, setMemories] = useState<ProjectMemoryItem[]>([]);
  const [memCategory, setMemCategory] = useState<MemoryCategory>('decision');
  const [memContent, setMemContent] = useState('');

  const loadWorktrees = async () => {
    setWtLoading(true);
    const res = await window.haptic.worktreeList();
    setWorktrees(res.worktrees || []);
    setWtLoading(false);
  };

  const loadMemories = async () => {
    const items = await window.haptic.memoryList(projectKey);
    setMemories(items || []);
  };

  useEffect(() => {
    loadMemories();
    loadWorktrees();
  }, [projectKey]);

  const toggleInPipeline = (agentId: string) => {
    setSelectedOrder((prev) =>
      prev.includes(agentId) ? prev.filter((id) => id !== agentId) : [...prev, agentId]
    );
  };

  const handleRunPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() || selectedOrder.length === 0 || pipelineRunning) return;

    const initialSteps: PipelineStepResult[] = selectedOrder.map((id) => ({
      agentId: id,
      agentName: agents.find((a) => a.id === id)?.name || id,
      status: 'pending',
    }));
    setSteps(initialSteps);
    setPipelineRunning(true);

    let accumulated = '';
    for (let i = 0; i < initialSteps.length; i++) {
      const step = initialSteps[i];
      setSteps((prev) =>
        prev.map((s, idx) => (idx === i ? { ...s, status: 'running' } : s))
      );

      const res = await window.haptic.orchestratorRunStep({
        agentId: step.agentId,
        goal: goal.trim(),
        previousContext: accumulated,
        projectKey,
        fallbackProviderId: connectedProviderIds[0],
      });

      if (!res.ok) {
        setSteps((prev) =>
          prev.map((s, idx) =>
            idx === i ? { ...s, status: 'error', error: res.error || 'Step failed.' } : s
          )
        );
        break;
      }

      accumulated += `\n\n### ${step.agentName}\n${res.output || ''}`;
      setSteps((prev) =>
        prev.map((s, idx) =>
          idx === i
            ? {
                ...s,
                status: 'completed',
                output: res.output,
                providerId: res.providerId,
                model: res.model,
                failoverFrom: res.failoverFrom,
              }
            : s
        )
      );
    }

    setPipelineRunning(false);
  };

  const handleCreateWorktree = async (agentId: string) => {
    setWtBusy(agentId);
    setWtNotice(null);
    const res = await window.haptic.worktreeCreate(agentId);
    setWtBusy(null);
    if (res.ok) {
      setWtNotice({ type: 'ok', text: `Isolated worktree created on branch "${res.branch}".` });
      loadWorktrees();
    } else {
      setWtNotice({ type: 'err', text: res.error || 'Could not create worktree.' });
    }
  };

  const handleRemoveWorktree = async (wtPath: string) => {
    setWtBusy(wtPath);
    const res = await window.haptic.worktreeRemove(wtPath);
    setWtBusy(null);
    if (res.ok) {
      setWtNotice({ type: 'ok', text: 'Worktree removed.' });
      loadWorktrees();
    } else {
      setWtNotice({ type: 'err', text: res.error || 'Could not remove worktree.' });
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memContent.trim()) return;
    const next = await window.haptic.memoryAdd({
      projectKey,
      category: memCategory,
      content: memContent.trim(),
    });
    setMemories(next);
    setMemContent('');
  };

  const handleDeleteMemory = async (id: string) => {
    const next = await window.haptic.memoryDelete({ projectKey, id });
    setMemories(next);
  };

  return (
    <main className="min-w-0 flex-1 overflow-y-auto bg-canvas px-10 py-8">
      <div className="mx-auto max-w-[980px] space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-ink-primary">
              Agents &amp; Orchestration
            </h1>
            <p className="mt-1 text-[12.5px] text-ink-muted">
              Role-based multi-agent pipelines, isolated Git worktrees, and persistent local project memory.
            </p>
          </div>
          <div className="inline-flex rounded-[6px] border border-hairline-strong bg-rail p-0.5 text-[11.5px] font-medium">
            {(
              [
                ['roster', 'Roles'],
                ['pipeline', 'Pipeline'],
                ['worktrees', 'Worktrees'],
                ['memory', 'Memory'],
              ] as [SectionTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setSection(id)}
                className={`rounded-[4px] px-3 py-1 transition ${
                  section === id
                    ? 'bg-surface text-ink-primary shadow-xs'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* ── TAB 1: ROLE ROSTER ── */}
        {section === 'roster' && (
          <div className="panel-card divide-y divide-hairline overflow-hidden">
            {agents.map((ag) => {
              const Icon = AGENT_ICONS[ag.id] || Bot;
              return (
                <div
                  key={ag.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:bg-elevated/40"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-hairline bg-elevated text-ink-secondary">
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[13.5px] font-semibold text-ink-primary">{ag.name}</h3>
                      <p className="mt-0.5 text-[12px] text-ink-muted">{ag.description}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <select
                      value={ag.preferredProvider || ''}
                      onChange={(e) =>
                        onUpdateAgentProvider(
                          ag.id,
                          (e.target.value || undefined) as ProviderId | undefined
                        )
                      }
                      aria-label={`${ag.name} preferred provider`}
                      className="field-input !w-[160px] px-2.5 py-1.5 text-[11.5px]"
                    >
                      <option value="">Default provider</option>
                      {PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {connectedProviderIds.includes(p.id) ? '' : ' (off)'}
                        </option>
                      ))}
                    </select>
                    <button
                      className="toggle-switch"
                      data-on={ag.enabled}
                      aria-label={`Toggle ${ag.name}`}
                      onClick={() => onToggleAgent(ag.id, !ag.enabled)}
                    >
                      <span className="toggle-thumb" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── TAB 2: MULTI-AGENT PIPELINE RUNNER ── */}
        {section === 'pipeline' && (
          <div className="space-y-4">
            <form onSubmit={handleRunPipeline} className="panel-card space-y-4 p-5">
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  1. Select Agents (runs in sequence)
                </div>
                <div className="flex flex-wrap gap-2">
                  {agents.map((ag) => {
                    const active = selectedOrder.includes(ag.id);
                    const orderIdx = selectedOrder.indexOf(ag.id);
                    return (
                      <button
                        type="button"
                        key={ag.id}
                        onClick={() => toggleInPipeline(ag.id)}
                        className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11.5px] font-medium transition ${
                          active
                            ? 'border-accent bg-accent-soft text-accent-ink'
                            : 'border-hairline bg-canvas text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {active && (
                          <span className="font-mono text-[10px]">{orderIdx + 1}.</span>
                        )}
                        {ag.name.replace(' Agent', '')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  2. Task Goal
                </label>
                <textarea
                  rows={3}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="Example: Design and review an authentication system using Supabase Auth for this project..."
                  className="field-input resize-none px-3 py-2 text-[12.5px]"
                />
              </div>

              <div className="flex items-center justify-between border-t border-hairline pt-3">
                <span className="text-[11px] text-ink-muted">
                  {connectedProviderIds.length === 0
                    ? 'Connect at least one AI provider first.'
                    : 'Each agent hands off context to the next with automatic failover.'}
                </span>
                <button
                  type="submit"
                  disabled={
                    pipelineRunning ||
                    !goal.trim() ||
                    selectedOrder.length === 0 ||
                    connectedProviderIds.length === 0
                  }
                  className="btn-primary"
                >
                  {pipelineRunning ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Play size={12} />
                  )}
                  {pipelineRunning ? 'Running Pipeline...' : 'Run Pipeline'}
                </button>
              </div>
            </form>

            {steps.length > 0 && (
              <div className="space-y-3">
                {steps.map((s) => (
                  <div key={s.agentId} className="panel-card overflow-hidden">
                    <div className="flex items-center justify-between border-b border-hairline bg-rail px-4 py-2 text-[11.5px]">
                      <div className="flex items-center gap-2">
                        {s.status === 'running' && (
                          <Loader2 size={12} className="animate-spin text-accent-ink" />
                        )}
                        {s.status === 'completed' && (
                          <Check size={12} className="text-status-ok" />
                        )}
                        {s.status === 'error' && (
                          <AlertCircle size={12} className="text-status-err" />
                        )}
                        <span className="font-semibold text-ink-primary">{s.agentName}</span>
                        {s.model && (
                          <span className="font-mono text-[10px] text-ink-faint">
                            {s.providerId} · {s.model}
                          </span>
                        )}
                        {s.failoverFrom && (
                          <span className="rounded-[4px] bg-status-warn-soft px-1.5 py-0.5 text-[10px] text-status-warn">
                            Failover from {s.failoverFrom}
                          </span>
                        )}
                      </div>
                      {s.output && (
                        <button
                          onClick={async () => {
                            await window.haptic.copyText(s.output || '');
                            setCopiedId(s.agentId);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="btn-ghost !h-6 !px-2 !text-[10.5px]"
                        >
                          {copiedId === s.agentId ? (
                            <Check size={11} className="text-status-ok" />
                          ) : (
                            <Copy size={11} />
                          )}
                          {copiedId === s.agentId ? 'Copied' : 'Copy'}
                        </button>
                      )}
                    </div>
                    {s.output && (
                      <div className="whitespace-pre-wrap px-4 py-3 text-[12px] leading-relaxed text-ink-secondary selectable">
                        {s.output}
                      </div>
                    )}
                    {s.error && (
                      <div className="bg-status-err-soft px-4 py-2.5 text-[12px] text-status-err">
                        {s.error}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: GIT WORKTREE ISOLATION ── */}
        {section === 'worktrees' && (
          <div className="space-y-4">
            <div className="panel-card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="text-[13px] font-semibold text-ink-primary">
                  Isolated Agent Worktrees
                </div>
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  Give each agent its own branch and folder under <code className="font-mono text-[11px]">.haptic/worktrees/</code> so parallel edits never collide.
                </p>
              </div>
              <button onClick={loadWorktrees} disabled={wtLoading} className="btn-secondary">
                <RefreshCw size={12} className={wtLoading ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>

            {wtNotice && (
              <div
                className={`rounded-[6px] border border-hairline px-3.5 py-2 text-[12px] ${
                  wtNotice.type === 'ok'
                    ? 'bg-status-ok-soft text-status-ok'
                    : 'bg-status-err-soft text-status-err'
                }`}
              >
                {wtNotice.text}
              </div>
            )}

            <div className="panel-card divide-y divide-hairline overflow-hidden">
              {agents.map((ag) => {
                const existing = worktrees.find((w) => w.agentId === ag.id);
                return (
                  <div
                    key={ag.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-ink-primary">
                        <span>{ag.name}</span>
                        {existing && (
                          <span className="rounded-[4px] bg-status-ok-soft px-1.5 py-0.5 font-mono text-[10px] text-status-ok">
                            {existing.branch}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[11px] text-ink-faint">
                        {existing
                          ? `${existing.path}${existing.head ? ` (${existing.head})` : ''}`
                          : 'Not isolated yet'}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {existing ? (
                        <button
                          onClick={() => handleRemoveWorktree(existing.path)}
                          disabled={wtBusy === existing.path}
                          className="btn-danger-outline !w-auto gap-1.5 !px-2.5 text-[11.5px]"
                        >
                          <Trash2 size={12} />
                          Remove
                        </button>
                      ) : (
                        <button
                          onClick={() => handleCreateWorktree(ag.id)}
                          disabled={Boolean(wtBusy) || !activeProjectName}
                          className="btn-secondary !h-[30px]"
                        >
                          <GitBranch size={12} />
                          {wtBusy === ag.id ? 'Creating...' : 'Create Worktree'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB 4: LOCAL PROJECT MEMORY ── */}
        {section === 'memory' && (
          <div className="space-y-4">
            <form onSubmit={handleAddMemory} className="panel-card space-y-3 p-5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ink-primary">
                <Brain size={15} className="text-accent-ink" />
                Persistent Local Memory
              </div>
              <p className="text-[12px] text-ink-muted">
                Saved strictly on your computer for <span className="font-medium text-ink-secondary">{activeProjectName || 'Global Workspace'}</span>. Automatically included in every Chat, Agent, and Pipeline prompt.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={memCategory}
                  onChange={(e) => setMemCategory(e.target.value as MemoryCategory)}
                  className="field-input sm:!w-[140px] px-2.5 py-2 text-[12px]"
                >
                  {MEMORY_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  value={memContent}
                  onChange={(e) => setMemContent(e.target.value)}
                  placeholder="e.g. Always use TypeScript strict mode and Tailwind utility classes."
                  className="field-input flex-1 px-3 py-2 text-[12px]"
                />
                <button
                  type="submit"
                  disabled={!memContent.trim()}
                  className="btn-primary !h-[36px] shrink-0"
                >
                  <Plus size={13} />
                  Add Note
                </button>
              </div>
            </form>

            <div className="panel-card divide-y divide-hairline overflow-hidden">
              {memories.length === 0 ? (
                <div className="px-5 py-8 text-center text-[12px] text-ink-faint">
                  No memory notes saved for this project yet.
                </div>
              ) : (
                memories.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-3 px-5 py-3 text-[12px]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="mr-2 rounded-[4px] bg-elevated px-1.5 py-0.5 font-mono text-[10px] uppercase text-ink-muted">
                        {m.category}
                      </span>
                      <span className="text-ink-primary selectable">{m.content}</span>
                    </div>
                    <button
                      onClick={() => handleDeleteMemory(m.id)}
                      aria-label="Delete memory note"
                      className="btn-ghost !h-6 !w-6 shrink-0 !p-0 hover:!text-status-err"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
