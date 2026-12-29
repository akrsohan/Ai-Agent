import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Github,
  Play,
  Square,
  Unplug,
  Trash2,
  Loader2,
  Wrench,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { PLUGIN_CATALOG, PLUGIN_CATEGORIES } from '../shared/pluginCatalog';
import type {
  GitHubStatus,
  PluginCategory,
  PluginManifest,
  PluginRuntimeStatus,
} from '../shared/types';

interface Props {
  github: GitHubStatus;
  pluginStatuses: PluginRuntimeStatus[];
  customPlugins: PluginManifest[];
  onOpenGitHubModal: () => void;
  onOpenGitView: () => void;
  onOpenPluginModal: (plugin: PluginManifest) => void;
  onOpenAddCustom: () => void;
  onDisconnectPlugin: (id: string) => Promise<void>;
  onRemoveCustomPlugin: (id: string) => Promise<void>;
  onStartMcp: (plugin: PluginManifest) => Promise<void>;
  onStopMcp: (id: string) => Promise<void>;
}

export const IntegrationsView: React.FC<Props> = ({
  github,
  pluginStatuses,
  customPlugins,
  onOpenGitHubModal,
  onOpenGitView,
  onOpenPluginModal,
  onOpenAddCustom,
  onDisconnectPlugin,
  onRemoveCustomPlugin,
  onStartMcp,
  onStopMcp,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | PluginCategory>('All');
  const [startingId, setStartingId] = useState<string | null>(null);
  const [expandedToolsId, setExpandedToolsId] = useState<string | null>(null);

  const allPlugins = useMemo(
    () => [...customPlugins, ...PLUGIN_CATALOG],
    [customPlugins]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allPlugins.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [allPlugins, search, category]);

  const connectedCount =
    pluginStatuses.filter((s) => s.connected).length + (github.connected ? 1 : 0);

  const handleStart = async (plugin: PluginManifest) => {
    setStartingId(plugin.id);
    await onStartMcp(plugin);
    setStartingId(null);
    setExpandedToolsId(plugin.id);
  };

  return (
    <main className="min-w-0 flex-1 overflow-y-auto bg-canvas px-10 py-8">
      <div className="mx-auto max-w-[1000px] space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-ink-primary">
              Integrations &amp; Plugins
            </h1>
            <p className="mt-1 text-[12.5px] text-ink-muted">
              Universal manifest + MCP plugin engine. Add 200+ services without custom UI code.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-[4px] border border-hairline bg-elevated px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
              {connectedCount} active · {allPlugins.length + 1} catalog entries
            </span>
            <button onClick={onOpenAddCustom} className="btn-primary">
              <Plus size={13} />
              Add Custom MCP
            </button>
          </div>
        </div>

        {/* Search + Category Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-[290px]">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plugins..."
              className="field-input py-1.5 pl-8 pr-3 text-[12px]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {PLUGIN_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-[5px] px-2.5 py-1 text-[11px] font-medium transition ${
                  category === cat
                    ? 'bg-accent text-white'
                    : 'border border-hairline bg-surface text-ink-muted hover:text-ink-primary'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Core GitHub Entry */}
        {(category === 'All') &&
          (!search.trim() || 'github source control git'.includes(search.trim().toLowerCase())) && (
            <div className="panel-card flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-hairline bg-elevated text-ink-primary">
                  <Github size={16} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-ink-primary">GitHub</span>
                    <span className="rounded-[4px] bg-elevated px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                      Core Built-in
                    </span>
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
                  <p className="mt-0.5 text-[12px] text-ink-muted">
                    Built-in Git engine with branch management, inline diffs, commits, push and pull.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button onClick={onOpenGitView} className="btn-secondary">
                  Open
                </button>
                <button
                  onClick={onOpenGitHubModal}
                  className={github.connected ? 'btn-secondary' : 'btn-primary'}
                >
                  {github.connected ? 'Configure' : 'Connect'}
                </button>
              </div>
            </div>
          )}

        {/* Universal Plugin Catalog Table */}
        <div className="panel-card divide-y divide-hairline overflow-hidden">
          {filtered.length === 0 ? (
            <div className="px-5 py-10 text-center text-[12px] text-ink-faint">
              No plugins match your search. Click <span className="text-ink-secondary">Add Custom MCP</span> to register any server.
            </div>
          ) : (
            filtered.map((plugin) => {
              const st = pluginStatuses.find((s) => s.id === plugin.id);
              const isConnected = Boolean(st?.connected);
              const isRunning = Boolean(st?.mcpRunning);
              const isStarting = startingId === plugin.id;
              const toolsOpen = expandedToolsId === plugin.id;

              return (
                <div key={plugin.id} className="transition hover:bg-elevated/35">
                  <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-semibold text-ink-primary">
                          {plugin.name}
                        </span>
                        <span className="text-[10.5px] text-ink-faint">{plugin.category}</span>
                        {plugin.mcp && (
                          <span className="rounded-[4px] border border-hairline bg-rail px-1.5 py-0.5 font-mono text-[9.5px] text-ink-muted">
                            MCP
                          </span>
                        )}
                        {isConnected && (
                          <span className="rounded-[4px] bg-status-ok-soft px-1.5 py-0.5 text-[10px] font-medium text-status-ok">
                            Configured
                          </span>
                        )}
                        {isRunning && (
                          <span className="rounded-[4px] bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent-ink">
                            MCP Live ({st?.tools.length || 0} tools)
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] text-ink-muted">{plugin.description}</p>
                      {st?.error && (
                        <p className="mt-1 font-mono text-[10.5px] text-status-err">
                          {st.error}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {plugin.mcp && isConnected && (
                        isRunning ? (
                          <>
                            <button
                              onClick={() =>
                                setExpandedToolsId(toolsOpen ? null : plugin.id)
                              }
                              className="btn-secondary !h-[30px] !px-2.5 !text-[11px]"
                            >
                              {toolsOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                              <Wrench size={11} />
                              Tools
                            </button>
                            <button
                              onClick={() => onStopMcp(plugin.id)}
                              title="Stop MCP server"
                              className="btn-secondary !h-[30px] !px-2.5 !text-[11px]"
                            >
                              <Square size={11} />
                              Stop
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleStart(plugin)}
                            disabled={isStarting}
                            className="btn-secondary !h-[30px] !px-2.5 !text-[11px]"
                          >
                            {isStarting ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : (
                              <Play size={11} />
                            )}
                            {isStarting ? 'Starting...' : 'Start MCP'}
                          </button>
                        )
                      )}

                      <button
                        onClick={() => onOpenPluginModal(plugin)}
                        className={isConnected ? 'btn-secondary !h-[30px]' : 'btn-primary !h-[30px]'}
                      >
                        {isConnected ? 'Configure' : 'Connect'}
                      </button>

                      {isConnected && (
                        <button
                          onClick={() => onDisconnectPlugin(plugin.id)}
                          title="Disconnect"
                          aria-label={`Disconnect ${plugin.name}`}
                          className="btn-danger-outline !h-[30px] !w-[30px]"
                        >
                          <Unplug size={13} />
                        </button>
                      )}

                      {plugin.custom && (
                        <button
                          onClick={() => onRemoveCustomPlugin(plugin.id)}
                          title="Remove custom plugin"
                          aria-label={`Remove ${plugin.name}`}
                          className="btn-danger-outline !h-[30px] !w-[30px]"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded MCP Tool Discovery List */}
                  {toolsOpen && st && st.tools.length > 0 && (
                    <div className="border-t border-hairline bg-rail/60 px-5 py-3">
                      <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
                        Discovered MCP Tools ({st.tools.length})
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {st.tools.map((tool) => (
                          <div
                            key={tool.name}
                            className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5"
                          >
                            <div className="font-mono text-[11px] font-medium text-accent-ink">
                              {tool.name}
                            </div>
                            {tool.description && (
                              <div className="mt-0.5 line-clamp-2 text-[10.5px] text-ink-muted">
                                {tool.description}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
};
