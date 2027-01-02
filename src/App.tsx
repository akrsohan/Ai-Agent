import React, { useEffect, useMemo, useState } from 'react';
import {
  Files,
  Cpu,
  Bot,
  Puzzle,
  Activity,
  Settings,
  Search,
  PanelLeft,
  PanelBottom,
  PanelRight,
  FolderOpen,
  Folder,
  FileCode2,
  FileJson,
  FileText,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ShieldCheck,
  Terminal as TerminalIcon,
  AlertTriangle,
  Unplug,
  Plus,
  Trash2,
  Command,
  GitBranch,
  Sun,
  Moon,
  Globe,
  type LucideIcon,
} from 'lucide-react';
import {
  PROVIDERS,
  type AgentAction,
  type AgentActionResult,
  type AppDataSnapshot,
  type FileEntry,
  type PluginManifest,
  type ProviderDefinition,
  type ProviderId,
} from './shared/types';
import { ProviderModal } from './components/ProviderModal';
import { CodeView, type OpenTab } from './components/CodeView';
import { ChatPanel } from './components/ChatPanel';
import { CommandPalette, type CommandItem } from './components/CommandPalette';
import { GitHubModal } from './components/GitHubModal';
import { GitPanel } from './components/GitPanel';
import { IntegrationsView } from './components/IntegrationsView';
import { AddCustomPluginModal, PluginConnectModal } from './components/PluginModal';
import { AgentsView } from './components/AgentsView';
import { CloudSettingsCard } from './components/CloudSettingsCard';
import { PreviewView, type PreviewTarget } from './components/PreviewView';

function toFileUrl(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  return /^[A-Za-z]:/.test(normalized) ? `file:///${encodeURI(normalized)}` : `file://${encodeURI(normalized)}`;
}

type ViewId = 'workbench' | 'git' | 'providers' | 'agents' | 'integrations' | 'settings';
type BottomTab = 'terminal' | 'activity';
type ThemeMode = 'dark' | 'light';

const RAIL_ITEMS: { id: ViewId; label: string; icon: LucideIcon; shortcut?: string }[] = [
  { id: 'workbench', label: 'Workspace', icon: Files, shortcut: 'Ctrl+1' },
  { id: 'git', label: 'Source Control', icon: GitBranch, shortcut: 'Ctrl+2' },
  { id: 'providers', label: 'Providers', icon: Cpu, shortcut: 'Ctrl+3' },
  { id: 'agents', label: 'Agents', icon: Bot, shortcut: 'Ctrl+4' },
  { id: 'integrations', label: 'Integrations', icon: Puzzle, shortcut: 'Ctrl+5' },
];

function fileIcon(name: string) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'json') return <FileJson size={14} className="text-status-warn shrink-0" />;
  if (['ts', 'tsx', 'js', 'jsx', 'rs', 'py', 'css', 'html'].includes(ext))
    return <FileCode2 size={14} className="text-accent-ink shrink-0" />;
  return <FileText size={14} className="text-ink-faint shrink-0" />;
}

export default function App() {
  const [data, setData] = useState<AppDataSnapshot | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('haptic-theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [view, setView] = useState<ViewId>('workbench');
  const [showExplorer, setShowExplorer] = useState(true);
  const [showBottom, setShowBottom] = useState(false);
  const [showAgentPane, setShowAgentPane] = useState(true);
  const [bottomTab, setBottomTab] = useState<BottomTab>('terminal');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [modalProvider, setModalProvider] = useState<ProviderDefinition | null>(null);
  const [githubModalOpen, setGithubModalOpen] = useState(false);
  const [activePluginModal, setActivePluginModal] = useState<PluginManifest | null>(null);
  const [addCustomModalOpen, setAddCustomModalOpen] = useState(false);

  // Explorer & Editor tabs
  const [currentDir, setCurrentDir] = useState<string | undefined>(undefined);
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [fileFilter, setFileFilter] = useState('');
  const [openTabs, setOpenTabs] = useState<OpenTab[]>([]);
  const [activeTabPath, setActiveTabPath] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // Resizable Pane Dimensions (persisted)
  const [explorerWidth, setExplorerWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('haptic-explorer-width'));
      return Number.isFinite(saved) && saved >= 160 && saved <= 520 ? saved : 240;
    } catch {
      return 240;
    }
  });
  const [agentWidth, setAgentWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('haptic-agent-width'));
      return Number.isFinite(saved) && saved >= 260 && saved <= 720 ? saved : 370;
    } catch {
      return 370;
    }
  });
  const [bottomHeight, setBottomHeight] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('haptic-bottom-height'));
      return Number.isFinite(saved) && saved >= 120 && saved <= 480 ? saved : 220;
    } catch {
      return 220;
    }
  });
  const [draggingPane, setDraggingPane] = useState<'explorer' | 'agent' | 'bottom' | null>(null);

  // AI Agent & Chat
  const [selectedProviderId, setSelectedProviderId] = useState<ProviderId>('gemini');
  const [activeAgentId, setActiveAgentId] = useState<string>('developer');
  const [assistantMode, setAssistantMode] = useState<'chat' | 'agent'>('agent');
  const [actionResults, setActionResults] = useState<Record<string, AgentActionResult>>({});
  const [attachedFile, setAttachedFile] = useState<OpenTab | null>(null);
  const [sending, setSending] = useState(false);

  // Terminal
  const [termInput, setTermInput] = useState('');
  const [termRunning, setTermRunning] = useState(false);
  const [termLogs, setTermLogs] = useState<
    { cmd: string; output: string; ok: boolean }[]
  >([]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('haptic-theme', theme);
    } catch {
      // ignore storage errors
    }
    window.haptic?.setTheme?.(theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    window.haptic.getState().then(async (snap) => {
      if (!active) return;
      setData(snap);
      const firstConnected = snap.providers.find((p) => p.connected);
      if (firstConnected) setSelectedProviderId(firstConnected.id);
      // Refresh a saved Haptic account session on startup. This only rotates
      // auth tokens; it never syncs local projects, chats, provider keys or settings.
      if (snap.cloud.signedIn) {
        try {
          const refreshed = await window.haptic.cloudSync();
          if (active) setData(refreshed.snapshot);
        } catch {
          // Keep the locally loaded workspace available if the network is offline.
        }
      }
    });
    const unsub = window.haptic.onActivity((evt) => {
      setData((prev) =>
        prev ? { ...prev, activities: [evt, ...prev.activities].slice(0, 200) } : prev
      );
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setShowExplorer((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setShowBottom((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === '1') {
        e.preventDefault();
        setView('workbench');
      } else if ((e.ctrlKey || e.metaKey) && e.key === '2') {
        e.preventDefault();
        setView('git');
      } else if ((e.ctrlKey || e.metaKey) && e.key === '3') {
        e.preventDefault();
        setView('providers');
      } else if ((e.ctrlKey || e.metaKey) && e.key === '4') {
        e.preventDefault();
        setView('agents');
      } else if ((e.ctrlKey || e.metaKey) && e.key === '5') {
        e.preventDefault();
        setView('integrations');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const activeProject = data?.projects.find((p) => p.id === data.activeProjectId) || null;
  const projectKey = activeProject?.id || 'global';
  const messages = data?.chatsByProject[projectKey] || [];
  const conversations = data?.conversationsByProject[projectKey] || [];
  const activeConversationId = data?.activeConversationByProject[projectKey];
  const connectedProviders = data?.providers.filter((p) => p.connected) || [];
  const currentProviderStatus = data?.providers.find((p) => p.id === selectedProviderId);

  useEffect(() => {
    if (activeProject) {
      setCurrentDir(activeProject.path);
      window.haptic.listFiles(activeProject.path).then(setFiles);
      setOpenTabs([]);
      setActiveTabPath(null);
    } else {
      setFiles([]);
      setOpenTabs([]);
      setActiveTabPath(null);
    }
  }, [activeProject?.id]);

  const filteredFiles = useMemo(() => {
    const q = fileFilter.trim().toLowerCase();
    if (!q) return files;
    return files.filter((f) => f.name.toLowerCase().includes(q));
  }, [files, fileFilter]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const startResize = (
    pane: 'explorer' | 'agent' | 'bottom',
    e: React.MouseEvent
  ) => {
    e.preventDefault();
    setDraggingPane(pane);
    const startX = e.clientX;
    const startY = e.clientY;
    const startExplorer = explorerWidth;
    const startAgent = agentWidth;
    const startBottom = bottomHeight;
    const prevCursor = document.body.style.cursor;
    document.body.style.cursor = pane === 'bottom' ? 'row-resize' : 'col-resize';

    const onMove = (ev: MouseEvent) => {
      if (pane === 'explorer') {
        const maxLeft = Math.min(520, window.innerWidth - (showAgentPane ? agentWidth : 0) - 320);
        const next = Math.max(160, Math.min(maxLeft, startExplorer + (ev.clientX - startX)));
        setExplorerWidth(next);
      } else if (pane === 'agent') {
        const maxRight = Math.min(720, window.innerWidth - (showExplorer ? explorerWidth : 0) - 320);
        const next = Math.max(260, Math.min(maxRight, startAgent - (ev.clientX - startX)));
        setAgentWidth(next);
      } else {
        const maxBottom = Math.min(480, window.innerHeight - 220);
        const next = Math.max(120, Math.min(maxBottom, startBottom - (ev.clientY - startY)));
        setBottomHeight(next);
      }
    };

    const onUp = () => {
      setDraggingPane(null);
      document.body.style.cursor = prevCursor;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  useEffect(() => {
    try {
      localStorage.setItem('haptic-explorer-width', String(Math.round(explorerWidth)));
    } catch {
      // ignore
    }
  }, [explorerWidth]);

  useEffect(() => {
    try {
      localStorage.setItem('haptic-agent-width', String(Math.round(agentWidth)));
    } catch {
      // ignore
    }
  }, [agentWidth]);

  useEffect(() => {
    try {
      localStorage.setItem('haptic-bottom-height', String(Math.round(bottomHeight)));
    } catch {
      // ignore
    }
  }, [bottomHeight]);

  const handleOpenFolder = async () => {
    const snap = await window.haptic.pickProjectFolder();
    if (snap) {
      setData(snap);
      setView('workbench');
      setShowExplorer(true);
    }
  };

  const handleBrowseDir = async (dirPath: string) => {
    setCurrentDir(dirPath);
    const list = await window.haptic.listFiles(dirPath);
    setFiles(list);
  };

  const handleGoUpDir = async () => {
    if (!activeProject || !currentDir) return;
    if (currentDir === activeProject.path) return;
    const sep = currentDir.includes('\\') ? '\\' : '/';
    const parent = currentDir.slice(0, currentDir.lastIndexOf(sep));
    if (parent && parent.length >= activeProject.path.length) {
      await handleBrowseDir(parent);
    } else {
      await handleBrowseDir(activeProject.path);
    }
  };

  const handleOpenPreview = () => {
    const htmlTab =
      openTabs.find((t) => t.path === activeTabPath && /\.html?$/i.test(t.name)) ||
      openTabs.find((t) => /\.html?$/i.test(t.name));
    if (htmlTab) {
      setPreviewTarget({
        mode: 'file',
        title: htmlTab.name,
        src: toFileUrl(htmlTab.path),
      });
    } else if (!previewTarget) {
      const htmlEntry = files.find((f) => !f.isDirectory && /^index\.html?$/i.test(f.name))
        || files.find((f) => !f.isDirectory && /\.html?$/i.test(f.name));
      if (htmlEntry) {
        setPreviewTarget({
          mode: 'file',
          title: htmlEntry.name,
          src: toFileUrl(htmlEntry.path),
        });
      } else {
        setPreviewTarget({
          mode: 'url',
          title: 'Local Server',
          src: 'http://localhost:5173',
        });
      }
    }
    setView('workbench');
    setShowPreview(true);
  };

  const handleOpenFile = async (entry: FileEntry) => {
    if (entry.isDirectory) {
      await handleBrowseDir(entry.path);
      return;
    }
    setFileError(null);
    setShowPreview(false);
    const existing = openTabs.find((t) => t.path === entry.path);
    if (existing) {
      setActiveTabPath(existing.path);
      setView('workbench');
      return;
    }
    const res = await window.haptic.readFile(entry.path);
    if (!res.ok) {
      setFileError(res.error || 'Could not read file.');
      return;
    }
    const tab: OpenTab = {
      name: entry.name,
      path: entry.path,
      relativePath: entry.relativePath,
      content: res.content || '',
    };
    setOpenTabs((prev) => [...prev, tab]);
    setActiveTabPath(tab.path);
    setView('workbench');
  };

  const handleCloseTab = (filePath: string) => {
    setOpenTabs((prev) => {
      const next = prev.filter((t) => t.path !== filePath);
      if (activeTabPath === filePath) {
        setActiveTabPath(next.length ? next[next.length - 1].path : null);
      }
      return next;
    });
  };

  const handleSendChat = async (text: string) => {
    if (!data || sending) return;
    if (!currentProviderStatus?.connected) {
      setView('providers');
      return;
    }
    const activeRole = data.agents.find((a) => a.id === activeAgentId);
    const contextHeader = attachedFile
      ? `[Active file: ${attachedFile.relativePath}]\n\`\`\`\n${attachedFile.content.slice(0, 6000)}\n\`\`\`\n\n`
      : '';
    const rolePrefix = activeRole ? `[Role: ${activeRole.name}] ` : '';

    setSending(true);
    const res = await window.haptic.sendChat({
      projectKey,
      providerId: selectedProviderId,
      model: currentProviderStatus.selectedModel,
      userMessage: `${rolePrefix}${contextHeader}${text}`,
      mode: assistantMode,
    });
    setSending(false);
    setAttachedFile(null);
    setData(res.snapshot);
  };

  const refreshExplorer = async () => {
    if (!activeProject) return;
    const target = currentDir || activeProject.path;
    const list = await window.haptic.listFiles(target);
    setFiles(list);
  };

  const handleApplyAction = async (action: AgentAction) => {
    setActionResults((prev) => ({ ...prev, [action.id]: { status: 'running' } }));

    if (action.type === 'write_file' && action.path) {
      const res = await window.haptic.writeFile({
        relativePath: action.path,
        content: action.content ?? '',
      });
      if (!res.ok) {
        setActionResults((prev) => ({
          ...prev,
          [action.id]: { status: 'error', error: res.error || 'Failed to write file.' },
        }));
        return;
      }
      setActionResults((prev) => ({
        ...prev,
        [action.id]: {
          status: 'applied',
          output: `${res.existed ? 'Updated' : 'Created'} ${res.relativePath}`,
        },
      }));
      await refreshExplorer();
      if (res.path && res.name && res.relativePath) {
        const nextTab: OpenTab = {
          name: res.name,
          path: res.path,
          relativePath: res.relativePath,
          content: action.content ?? '',
        };
        setOpenTabs((prev) => {
          const exists = prev.some((t) => t.path === nextTab.path);
          return exists
            ? prev.map((t) => (t.path === nextTab.path ? nextTab : t))
            : [...prev, nextTab];
        });
        setActiveTabPath(nextTab.path);
      }
      return;
    }

    if (action.type === 'delete_file' && action.path) {
      const res = await window.haptic.deleteFile({ relativePath: action.path });
      if (!res.ok) {
        setActionResults((prev) => ({
          ...prev,
          [action.id]: { status: 'error', error: res.error || 'Failed to delete file.' },
        }));
        return;
      }
      setActionResults((prev) => ({
        ...prev,
        [action.id]: { status: 'applied', output: `Deleted ${res.relativePath}` },
      }));
      await refreshExplorer();
      if (res.path) {
        handleCloseTab(res.path);
      }
      return;
    }

    if (action.type === 'run_command' && action.command) {
      const res = await window.haptic.runCommand({ command: action.command });
      const combined = [res.stdout, res.stderr].filter(Boolean).join('\n') || '(No output)';
      setTermLogs((prev) => [
        ...prev,
        { cmd: action.command!, output: combined, ok: res.ok },
      ]);
      setActionResults((prev) => ({
        ...prev,
        [action.id]: res.ok
          ? { status: 'applied', output: combined }
          : { status: 'error', error: combined },
      }));
      await refreshExplorer();
      return;
    }

    setActionResults((prev) => ({
      ...prev,
      [action.id]: { status: 'error', error: 'Unsupported or incomplete action payload.' },
    }));
  };

  const handleRejectAction = (action: AgentAction) => {
    setActionResults((prev) => ({ ...prev, [action.id]: { status: 'rejected' } }));
  };

  const handleRunCommand = async (cmdOverride?: string) => {
    const cmd = (cmdOverride ?? termInput).trim();
    if (!cmd || termRunning) return;
    if (!cmdOverride) setTermInput('');
    setTermRunning(true);
    try {
      const res = await window.haptic.runCommand({ command: cmd });
      setTermLogs((prev) => [
        ...prev,
        {
          cmd,
          output: [res.stdout, res.stderr].filter(Boolean).join('\n') || '(No output)',
          ok: res.ok,
        },
      ]);
    } catch (error: any) {
      setTermLogs((prev) => [...prev, { cmd, output: error?.message || 'Command execution failed.', ok: false }]);
    } finally {
      setTermRunning(false);
    }
  };

  const moveFallback = async (idx: number, dir: -1 | 1) => {
    if (!data) return;
    const target = idx + dir;
    if (target < 0 || target >= data.fallbackOrder.length) return;
    const next = [...data.fallbackOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    setData(await window.haptic.setFallbackOrder(next));
  };

  const commands: CommandItem[] = useMemo(() => {
    if (!data) return [];
    return [
      {
        id: 'toggle-theme',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        group: 'Appearance',
        icon: theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />,
        action: toggleTheme,
      },
      {
        id: 'open-folder',
        label: 'Open Local Folder...',
        group: 'File',
        icon: <FolderOpen size={14} />,
        action: handleOpenFolder,
      },
      {
        id: 'view-workbench',
        label: 'Workspace',
        group: 'View',
        hint: 'Ctrl+1',
        icon: <Files size={14} />,
        action: () => setView('workbench'),
      },
      {
        id: 'view-git',
        label: 'Source Control & GitHub',
        group: 'View',
        hint: 'Ctrl+2',
        icon: <GitBranch size={14} />,
        action: () => setView('git'),
      },
      {
        id: 'view-providers',
        label: 'Providers',
        group: 'View',
        hint: 'Ctrl+3',
        icon: <Cpu size={14} />,
        action: () => setView('providers'),
      },
      {
        id: 'view-agents',
        label: 'Agents',
        group: 'View',
        hint: 'Ctrl+4',
        icon: <Bot size={14} />,
        action: () => setView('agents'),
      },
      {
        id: 'view-integrations',
        label: 'Integrations',
        group: 'View',
        hint: 'Ctrl+5',
        icon: <Puzzle size={14} />,
        action: () => setView('integrations'),
      },
      {
        id: 'view-settings',
        label: 'Settings',
        group: 'View',
        icon: <Settings size={14} />,
        action: () => setView('settings'),
      },
      {
        id: 'toggle-preview',
        label: showPreview ? 'Close Live Preview' : 'Open Live Website Preview',
        group: 'Layout',
        icon: <Globe size={14} />,
        action: () => {
          if (showPreview) setShowPreview(false);
          else handleOpenPreview();
        },
      },
      {
        id: 'toggle-explorer',
        label: 'Toggle Explorer',
        group: 'Layout',
        hint: 'Ctrl+B',
        icon: <PanelLeft size={14} />,
        action: () => setShowExplorer((v) => !v),
      },
      {
        id: 'toggle-terminal',
        label: 'Toggle Terminal Panel',
        group: 'Layout',
        hint: 'Ctrl+J',
        icon: <PanelBottom size={14} />,
        action: () => {
          setView('workbench');
          setShowBottom((v) => !v);
        },
      },
      {
        id: 'toggle-agent',
        label: 'Toggle Assistant Panel',
        group: 'Layout',
        icon: <PanelRight size={14} />,
        action: () => {
          setView('workbench');
          setShowAgentPane((v) => !v);
        },
      },
      ...data.projects.map((p) => ({
        id: `proj-${p.id}`,
        label: p.name,
        group: 'Recent Folders',
        icon: <Folder size={14} />,
        action: async () => {
          setData(await window.haptic.setActiveProject(p.id));
          setView('workbench');
        },
      })),
    ];
  }, [data, theme]);

  if (!data) {
    return (
      <div className="flex h-screen items-center justify-center bg-canvas text-[12px] text-ink-muted">
        Loading Haptic...
      </div>
    );
  }

  if (!data.cloud.signedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-5 py-10 text-ink-primary">
        <div className="w-full max-w-[460px] space-y-5">
          <div className="text-center">
            <div className="text-[28px] font-semibold tracking-tight">Haptic</div>
            <p className="mt-1 text-[12px] text-ink-muted">Sign in to continue to your local workspace.</p>
          </div>
          <CloudSettingsCard
            cloud={data.cloud}
            onAuth={async (mode, email, password) => {
              const res = await window.haptic.cloudAuth({ mode, email, password });
              setData(res.snapshot);
              return { ok: res.ok, error: res.error, message: res.message };
            }}
            onSignOut={async () => {
              setData(await window.haptic.cloudSignout());
            }}
            onSync={async () => {
              const res = await window.haptic.cloudSync();
              setData(res.snapshot);
              return { ok: res.ok, error: res.error };
            }}
          />
          <p className="text-center text-[10.5px] leading-relaxed text-ink-faint">
            Your projects, conversations, provider credentials and settings remain stored locally on this computer.
            Signing in does not upload your workspace.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-canvas text-ink-primary">
      {/* ─── Titlebar (36px) ─── */}
      <header className="titlebar-drag flex h-[36px] shrink-0 items-center justify-between border-b border-hairline bg-rail pl-3 pr-[144px]">
        <div className="titlebar-no-drag flex items-center gap-2">
          <div className="flex h-[20px] w-[20px] items-center justify-center rounded-[5px] border border-hairline-strong bg-elevated font-mono text-[11px] font-bold text-ink-primary">
            H
          </div>
          <span className="text-[12px] font-semibold tracking-tight text-ink-primary">
            Haptic
          </span>
          {activeProject && (
            <>
              <span className="text-ink-faint">/</span>
              <span className="max-w-[180px] truncate text-[12px] text-ink-secondary">
                {activeProject.name}
              </span>
            </>
          )}
        </div>

        {/* Center Command Search */}
        <button
          onClick={() => setPaletteOpen(true)}
          className="titlebar-no-drag hidden h-[24px] w-[300px] items-center justify-between rounded-[5px] border border-hairline-strong bg-canvas px-2.5 text-[11px] text-ink-muted transition hover:border-ink-faint md:flex"
        >
          <span className="flex items-center gap-2">
            <Search size={11} />
            Search commands...
          </span>
          <span className="font-mono text-[10px] text-ink-faint">Ctrl+K</span>
        </button>

        {/* Right Utility Controls */}
        <div className="titlebar-no-drag flex items-center gap-0.5">
          <button
            onClick={() => {
              if (showPreview && view === 'workbench') setShowPreview(false);
              else handleOpenPreview();
            }}
            title="Live Website Preview"
            className={`btn-ghost !h-[26px] !px-2 !text-[11px] mr-0.5 ${
              showPreview && view === 'workbench'
                ? '!bg-accent-soft !text-accent-ink'
                : ''
            }`}
          >
            <Globe size={12} />
            <span className="hidden sm:inline">Preview</span>
          </button>

          <button
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
            aria-label="Toggle theme"
            className="btn-ghost !h-[26px] !w-[26px] !p-0"
          >
            {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          </button>

          <div className="mx-1 h-3.5 w-[1px] bg-elevated" />

          <button
            onClick={() => setShowExplorer((v) => !v)}
            title="Toggle Explorer (Ctrl+B)"
            className={`btn-ghost !h-[26px] !w-[26px] !p-0 ${
              showExplorer && view === 'workbench' ? '!bg-elevated !text-ink-primary' : ''
            }`}
          >
            <PanelLeft size={13} />
          </button>
          <button
            onClick={() => {
              setView('workbench');
              setShowBottom((v) => !v);
            }}
            title="Toggle Terminal (Ctrl+J)"
            className={`btn-ghost !h-[26px] !w-[26px] !p-0 ${
              showBottom && view === 'workbench' ? '!bg-elevated !text-ink-primary' : ''
            }`}
          >
            <PanelBottom size={13} />
          </button>
          <button
            onClick={() => {
              setView('workbench');
              setShowAgentPane((v) => !v);
            }}
            title="Toggle Assistant Panel"
            className={`btn-ghost !h-[26px] !w-[26px] !p-0 ${
              showAgentPane && view === 'workbench' ? '!bg-elevated !text-ink-primary' : ''
            }`}
          >
            <PanelRight size={13} />
          </button>
        </div>
      </header>

      {/* ─── Shell Body ─── */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Slim Activity Bar (44px) */}
        <nav className="flex w-[44px] shrink-0 flex-col items-center justify-between border-r border-hairline bg-rail py-1.5">
          <div className="flex flex-col items-center gap-0.5">
            {RAIL_ITEMS.map(({ id, label, icon: Icon, shortcut }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  onClick={() => setView(id)}
                  title={`${label}${shortcut ? ` (${shortcut})` : ''}`}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-[6px] transition ${
                    active
                      ? 'bg-elevated text-ink-primary'
                      : 'text-ink-muted hover:bg-surface hover:text-ink-primary'
                  }`}
                >
                  {active && (
                    <span className="absolute -left-[4px] top-2 bottom-2 w-[2px] rounded-r bg-accent" />
                  )}
                  <Icon size={17} />
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <button
              onClick={() => {
                setView('workbench');
                setBottomTab('activity');
                setShowBottom(true);
              }}
              title="Event Log"
              className="flex h-9 w-9 items-center justify-center rounded-[6px] text-ink-muted transition hover:bg-surface hover:text-ink-primary"
            >
              <Activity size={17} />
            </button>
            <button
              onClick={() => setView('settings')}
              title="Settings"
              className={`relative flex h-9 w-9 items-center justify-center rounded-[6px] transition ${
                view === 'settings'
                  ? 'bg-elevated text-ink-primary'
                  : 'text-ink-muted hover:bg-surface hover:text-ink-primary'
              }`}
            >
              {view === 'settings' && (
                <span className="absolute -left-[4px] top-2 bottom-2 w-[2px] rounded-r bg-accent" />
              )}
              <Settings size={17} />
            </button>
          </div>
        </nav>

        {/* ─── VIEW 1: WORKSPACE ─── */}
        {view === 'workbench' && (
          <div className="flex min-w-0 flex-1 overflow-hidden">
            {/* Explorer */}
            {showExplorer && (
              <>
                <aside
                  style={{ width: `${explorerWidth}px` }}
                  className="flex shrink-0 flex-col bg-rail"
                >
                <div className="flex h-[34px] shrink-0 items-center justify-between border-b border-hairline px-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Explorer
                  </span>
                  <button
                    onClick={handleOpenFolder}
                    title="Open Folder"
                    className="btn-ghost !h-6 !w-6 !p-0"
                  >
                    <Plus size={14} />
                  </button>
                </div>

                {!activeProject ? (
                  <div className="p-4">
                    <p className="text-[12px] leading-relaxed text-ink-muted">
                      No folder open. Open a local project directory to browse files.
                    </p>
                    <button
                      onClick={handleOpenFolder}
                      className="btn-primary mt-3 w-full"
                    >
                      <FolderOpen size={13} />
                      Open Folder
                    </button>
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col">
                    <div className="border-b border-hairline px-2.5 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11.5px] font-semibold text-ink-primary">
                          {activeProject.name}
                        </span>
                        {currentDir && currentDir !== activeProject.path && (
                          <button
                            onClick={handleGoUpDir}
                            className="text-[11px] text-accent-ink hover:underline"
                          >
                            Up
                          </button>
                        )}
                      </div>
                      <input
                        value={fileFilter}
                        onChange={(e) => setFileFilter(e.target.value)}
                        placeholder="Filter files"
                        className="field-input mt-1.5 px-2 py-1 text-[11px]"
                      />
                    </div>
                    {fileError && (
                      <div className="m-2 rounded-[5px] border border-hairline bg-status-err-soft px-2.5 py-1.5 text-[11px] text-status-err">
                        {fileError}
                      </div>
                    )}
                    <div className="min-h-0 flex-1 overflow-y-auto py-1">
                      {filteredFiles.length === 0 ? (
                        <div className="px-3 py-4 text-[11.5px] text-ink-faint">
                          No matching files.
                        </div>
                      ) : (
                        filteredFiles.map((f) => {
                          const isOpen = f.path === activeTabPath;
                          return (
                            <button
                              key={f.path}
                              onClick={() => handleOpenFile(f)}
                              className={`flex w-full items-center gap-2 px-3 py-[4.5px] text-left text-[12px] ${
                                isOpen
                                  ? 'bg-accent-soft font-medium text-ink-primary'
                                  : 'text-ink-secondary hover:bg-surface hover:text-ink-primary'
                              }`}
                            >
                              {f.isDirectory ? (
                                <ChevronRight size={12} className="text-ink-faint shrink-0" />
                              ) : (
                                <span className="w-3 shrink-0" />
                              )}
                              {f.isDirectory ? (
                                <Folder size={14} className="text-ink-muted shrink-0" />
                              ) : (
                                fileIcon(f.name)
                              )}
                              <span className="truncate">{f.name}</span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
                </aside>
                <div
                  className="sash-vertical"
                  data-dragging={draggingPane === 'explorer'}
                  title="Drag to resize Explorer (double-click to reset)"
                  onMouseDown={(e) => startResize('explorer', e)}
                  onDoubleClick={() => setExplorerWidth(240)}
                />
              </>
            )}

            {/* Center Area */}
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              <div className="min-h-0 flex-1 overflow-hidden">
                {showPreview && previewTarget ? (
                  <PreviewView
                    target={previewTarget}
                    onChangeUrl={(url) =>
                      setPreviewTarget({
                        mode: /^file:\/\//i.test(url) ? 'file' : 'url',
                        title: /^file:\/\//i.test(url)
                          ? decodeURIComponent(url.split('/').pop() || 'Preview')
                          : url,
                        src: url,
                      })
                    }
                    onBackToCode={() => setShowPreview(false)}
                    onClose={() => {
                      setShowPreview(false);
                      setPreviewTarget(null);
                    }}
                  />
                ) : openTabs.length > 0 ? (
                  <CodeView
                    tabs={openTabs}
                    activePath={activeTabPath}
                    onSelectTab={setActiveTabPath}
                    onCloseTab={handleCloseTab}
                    onPreviewFile={(tab) => {
                      setPreviewTarget({
                        mode: 'file',
                        title: tab.name,
                        src: toFileUrl(tab.path),
                      });
                      setShowPreview(true);
                    }}
                    onAskAiAboutFile={(tab) => {
                      setAttachedFile(tab);
                      setShowAgentPane(true);
                    }}
                  />
                ) : (
                  /* Classic Formal IDE Start Page (left-aligned editorial layout) */
                  <div className="flex h-full overflow-y-auto bg-canvas px-12 py-12">
                    <div className="w-full max-w-[680px]">
                      <div className="border-b border-hairline pb-6">
                        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink-primary">
                          Haptic
                        </h1>
                        <p className="mt-1 text-[13px] text-ink-muted">
                          Local-first desktop environment for software development.
                        </p>
                      </div>

                      <div className="mt-8 grid grid-cols-1 gap-10 md:grid-cols-2">
                        {/* Start Column */}
                        <div>
                          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
                            Start
                          </h2>
                          <div className="space-y-1">
                            <button
                              onClick={handleOpenFolder}
                              className="flex w-full items-center gap-2.5 rounded-[6px] px-2 py-2 text-left text-[12.5px] font-medium text-accent-ink transition hover:bg-surface"
                            >
                              <FolderOpen size={15} />
                              Open Local Folder...
                            </button>
                            <button
                              onClick={() => setView('providers')}
                              className="flex w-full items-center gap-2.5 rounded-[6px] px-2 py-2 text-left text-[12.5px] font-medium text-accent-ink transition hover:bg-surface"
                            >
                              <Cpu size={15} />
                              Configure AI Providers
                              <span className="ml-auto text-[11px] font-normal text-ink-faint">
                                {connectedProviders.length} active
                              </span>
                            </button>
                            <button
                              onClick={() => setView('agents')}
                              className="flex w-full items-center gap-2.5 rounded-[6px] px-2 py-2 text-left text-[12.5px] font-medium text-accent-ink transition hover:bg-surface"
                            >
                              <Bot size={15} />
                              Configure Agents
                            </button>
                            <button
                              onClick={() => setPaletteOpen(true)}
                              className="flex w-full items-center gap-2.5 rounded-[6px] px-2 py-2 text-left text-[12.5px] font-medium text-accent-ink transition hover:bg-surface"
                            >
                              <Command size={15} />
                              Open Command Palette
                              <span className="kbd ml-auto">Ctrl+K</span>
                            </button>
                          </div>
                        </div>

                        {/* Recent Column */}
                        <div>
                          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
                            Recent Folders
                          </h2>
                          {data.projects.length === 0 ? (
                            <p className="px-2 py-1 text-[12px] text-ink-muted">
                              No recent folders. Opened directories will appear here.
                            </p>
                          ) : (
                            <div className="space-y-1">
                              {data.projects.slice(0, 6).map((p) => (
                                <button
                                  key={p.id}
                                  onClick={async () =>
                                    setData(await window.haptic.setActiveProject(p.id))
                                  }
                                  className="flex w-full flex-col rounded-[6px] px-2 py-1.5 text-left transition hover:bg-surface"
                                >
                                  <span className="truncate text-[12.5px] font-medium text-ink-primary">
                                    {p.name}
                                  </span>
                                  <span className="truncate font-mono text-[10.5px] text-ink-faint">
                                    {p.path}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* System Status Summary */}
                      <div className="mt-10 panel-card p-4">
                        <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
                          Environment Status
                        </div>
                        <div className="grid grid-cols-1 gap-3 text-[12px] sm:grid-cols-3">
                          <div>
                            <div className="text-[11px] text-ink-muted">Storage Mode</div>
                            <div className="mt-0.5 font-medium text-ink-primary">Local-First</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-ink-muted">Credential Encryption</div>
                            <div className="mt-0.5 font-medium text-ink-primary">
                              {data.safeStorageAvailable ? 'OS Keyring Active' : 'Local Fallback'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-ink-muted">Failover Routing</div>
                            <div className="mt-0.5 font-medium text-ink-primary">
                              {data.autoFailover ? 'Enabled' : 'Disabled'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Drawer: Terminal / Event Log */}
              {showBottom && (
                <>
                  <div
                    className="sash-horizontal"
                    data-dragging={draggingPane === 'bottom'}
                    title="Drag to resize Terminal (double-click to reset)"
                    onMouseDown={(e) => startResize('bottom', e)}
                    onDoubleClick={() => setBottomHeight(220)}
                  />
                  <div
                    style={{ height: `${bottomHeight}px` }}
                    className="flex shrink-0 flex-col bg-rail"
                  >
                  <div className="flex h-[32px] shrink-0 items-center justify-between border-b border-hairline px-3">
                    <div className="flex items-center gap-4">
                      <button
                        onClick={() => setBottomTab('terminal')}
                        className={`flex h-[32px] items-center gap-1.5 border-b-2 text-[11px] font-semibold uppercase tracking-[0.05em] ${
                          bottomTab === 'terminal'
                            ? 'border-accent text-ink-primary'
                            : 'border-transparent text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        <TerminalIcon size={12} />
                        Terminal
                      </button>
                      <button
                        onClick={() => setBottomTab('activity')}
                        className={`flex h-[32px] items-center gap-1.5 border-b-2 text-[11px] font-semibold uppercase tracking-[0.05em] ${
                          bottomTab === 'activity'
                            ? 'border-accent text-ink-primary'
                            : 'border-transparent text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        <Activity size={12} />
                        Event Log
                        <span className="font-mono text-[10px] text-ink-faint tabular-nums">
                          ({data.activities.length})
                        </span>
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      {bottomTab === 'terminal' && termLogs.length > 0 && (
                        <button
                          onClick={() => setTermLogs([])}
                          title="Clear output"
                          className="btn-ghost !h-6 !w-6 !p-0"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      <button
                        onClick={() => setShowBottom(false)}
                        className="btn-ghost !h-6 !px-1.5 !text-[11px]"
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  {bottomTab === 'terminal' ? (
                    <div className="flex min-h-0 flex-1 flex-col bg-canvas">
                      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3.5 py-2 font-mono text-[11.5px]">
                        {termLogs.length === 0 ? (
                          <div className="flex flex-wrap items-center gap-2 text-ink-muted">
                            <span>Commands:</span>
                            {['node -v', 'npm -v', 'git status', 'dir'].map((c) => (
                              <button
                                key={c}
                                onClick={() => handleRunCommand(c)}
                                className="rounded-[4px] border border-hairline bg-elevated px-2 py-0.5 text-[10.5px] text-ink-secondary hover:border-hairline-strong hover:text-ink-primary"
                              >
                                {c}
                              </button>
                            ))}
                          </div>
                        ) : (
                          termLogs.map((l, idx) => (
                            <div key={idx} className="space-y-0.5">
                              <div className="text-accent-ink">
                                <span className="text-ink-faint">&gt; </span>
                                {l.cmd}
                              </div>
                              <pre
                                className={`whitespace-pre-wrap selectable ${
                                  l.ok ? 'text-ink-secondary' : 'text-status-warn'
                                }`}
                              >
                                {l.output}
                              </pre>

                            </div>
                          ))
                        )}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRunCommand();
                        }}
                        className="flex items-center gap-2 border-t border-hairline bg-rail px-3.5 py-1.5"
                      >
                        <span className="font-mono text-[11px] text-ink-muted">&gt;</span>
                        <input
                          value={termInput}
                          onChange={(e) => setTermInput(e.target.value)}
                          placeholder={`Execute command in ${activeProject ? activeProject.name : 'home'}`}
                          className="flex-1 bg-transparent font-mono text-[11.5px] text-ink-primary placeholder-ink-faint focus:outline-none"
                        />
                        <span className="text-[10.5px] text-ink-faint">
                          {termRunning ? 'Running...' : 'Enter'}
                        </span>
                      </form>
                    </div>
                  ) : (
                    <div className="min-h-0 flex-1 divide-y divide-hairline overflow-y-auto bg-canvas">
                      {data.activities.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center gap-3 px-4 py-1.5 text-[11.5px]"
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              a.type === 'success'
                                ? 'bg-[var(--status-ok)]'
                                : a.type === 'warning'
                                ? 'bg-[var(--status-warn)]'
                                : a.type === 'error'
                                ? 'bg-[var(--status-err)]'
                                : 'bg-accent'
                            }`}
                          />
                          <span className="truncate font-medium text-ink-primary">{a.message}</span>
                          {a.detail && (
                            <span className="truncate text-[11px] text-ink-muted">
                              {a.detail}
                            </span>
                          )}
                          <span className="ml-auto shrink-0 font-mono text-[10.5px] text-ink-faint tabular-nums">
                            {new Date(a.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  </div>
                </>
              )}
            </div>

            {/* Right Assistant Panel */}
            {showAgentPane && (
              <>
                <div
                  className="sash-vertical"
                  data-dragging={draggingPane === 'agent'}
                  title="Drag to resize Assistant (double-click to reset)"
                  onMouseDown={(e) => startResize('agent', e)}
                  onDoubleClick={() => setAgentWidth(370)}
                />
                <aside
                  style={{ width: `${agentWidth}px` }}
                  className="shrink-0"
                >
                  <ChatPanel
                    messages={messages}
                    conversations={conversations}
                    activeConversationId={activeConversationId}
                    providers={data.providers}
                    agents={data.agents}
                    selectedProviderId={selectedProviderId}
                    activeAgentId={activeAgentId}
                    mode={assistantMode}
                    autoFailover={data.autoFailover}
                    sending={sending}
                    hasProject={Boolean(activeProject)}
                    attachedFile={attachedFile}
                    actionResults={actionResults}
                    onClearAttachedFile={() => setAttachedFile(null)}
                    onSelectProvider={setSelectedProviderId}
                    onSelectModel={async (id, model) =>
                      setData(await window.haptic.selectModel({ id, model }))
                    }
                    onSelectAgent={setActiveAgentId}
                    onChangeMode={setAssistantMode}
                    onToggleFailover={async (en) => setData(await window.haptic.toggleFailover(en))}
                    onOpenProviders={() => setView('providers')}
                    onSend={handleSendChat}
                    onNewChat={async () => setData(await window.haptic.chatNew(projectKey))}
                    onSelectConversation={async (conversationId) => setData(await window.haptic.chatSelect({ projectKey, conversationId }))}
                    onRenameConversation={async (conversationId, title) => setData(await window.haptic.chatRename({ projectKey, conversationId, title }))}
                    onDeleteConversation={async (conversationId) => setData(await window.haptic.chatDelete({ projectKey, conversationId }))}
                    onApplyAction={handleApplyAction}
                    onRejectAction={handleRejectAction}
                  />
                </aside>
              </>
            )}
          </div>
        )}

        {/* ─── VIEW 1B: SOURCE CONTROL & GITHUB ─── */}
        {view === 'git' && (
          <GitPanel
            github={data.github}
            activeProjectName={activeProject?.name}
            onOpenFolder={handleOpenFolder}
            onOpenGitHubModal={() => setGithubModalOpen(true)}
            onDisconnectGitHub={async () => setData(await window.haptic.githubDisconnect())}
          />
        )}

        {/* ─── VIEW 2: PROVIDERS ─── */}
        {view === 'providers' && (
          <main className="min-w-0 flex-1 overflow-y-auto bg-canvas px-10 py-8">
            <div className="mx-auto max-w-[920px]">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
                <div>
                  <h1 className="text-[20px] font-semibold tracking-tight text-ink-primary">
                    Providers
                  </h1>
                  <p className="mt-1 text-[12.5px] text-ink-muted">
                    Connect authorized API credentials or a local Ollama instance. Keys remain encrypted on this machine.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 text-[12px] text-ink-secondary">
                  <span>Automatic Failover</span>
                  <button
                    className="toggle-switch"
                    data-on={data.autoFailover}
                    aria-label="Toggle automatic failover"
                    onClick={async () =>
                      setData(await window.haptic.toggleFailover(!data.autoFailover))
                    }
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>
              </div>

              {/* Clean Formal Table-Style List */}
              <div className="panel-card mt-6 divide-y divide-hairline overflow-hidden">
                {PROVIDERS.map((p) => {
                  const st = data.providers.find((s) => s.id === p.id);
                  const live = Boolean(st?.connected);
                  return (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:bg-elevated/40"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5">
                          <span className="text-[13.5px] font-semibold text-ink-primary">
                            {p.name}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-[4px] px-2 py-0.5 text-[10.5px] font-medium ${
                              live
                                ? 'bg-status-ok-soft text-status-ok'
                                : 'bg-elevated text-ink-muted'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                live ? 'bg-[var(--status-ok)]' : 'bg-[var(--ink-faint)]'
                              }`}
                            />
                            {live ? 'Connected' : 'Not configured'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12px] text-ink-muted">{p.description}</p>
                        {live && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[10.5px] text-ink-faint">
                            {st?.maskedKey && <span>Key: {st.maskedKey}</span>}
                            <span>{st?.availableModels.length || 0} models available</span>
                            <span>Active: {st?.selectedModel}</span>
                          </div>
                        )}
                        {st?.error && (
                          <p className="mt-1 text-[11px] text-status-err">{st.error}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          onClick={() => setModalProvider(p)}
                          className={live ? 'btn-secondary' : 'btn-primary'}
                        >
                          {live ? 'Configure' : 'Connect'}
                        </button>
                        {live && (
                          <button
                            onClick={async () =>
                              setData(await window.haptic.disconnectProvider(p.id))
                            }
                            title="Disconnect"
                            aria-label={`Disconnect ${p.name}`}
                            className="btn-danger-outline"
                          >
                            <Unplug size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </main>
        )}

        {/* ─── VIEW 3: AGENTS & ORCHESTRATION ─── */}
        {view === 'agents' && (
          <AgentsView
            agents={data.agents}
            projectKey={projectKey}
            activeProjectName={activeProject?.name}
            connectedProviderIds={connectedProviders.map((p) => p.id)}
            onToggleAgent={async (id, enabled) => {
              setData(await window.haptic.toggleAgent({ id, enabled }));
            }}
            onUpdateAgentProvider={async (id, preferredProvider) => {
              setData(await window.haptic.updateAgentModel({ id, preferredProvider }));
            }}
          />
        )}

        {/* ─── VIEW 4: UNIVERSAL PLUGINS & MCP INTEGRATIONS ─── */}
        {view === 'integrations' && (
          <IntegrationsView
            github={data.github}
            pluginStatuses={data.pluginStatuses || []}
            customPlugins={data.customPlugins || []}
            onOpenGitHubModal={() => setGithubModalOpen(true)}
            onOpenGitView={() => setView('git')}
            onOpenPluginModal={(plugin) => setActivePluginModal(plugin)}
            onOpenAddCustom={() => setAddCustomModalOpen(true)}
            onDisconnectPlugin={async (id) => {
              setData(await window.haptic.pluginDisconnect(id));
            }}
            onRemoveCustomPlugin={async (id) => {
              setData(await window.haptic.pluginRemoveCustom(id));
            }}
            onStartMcp={async (plugin) => {
              if (!plugin.mcp) return;
              const res = await window.haptic.mcpStart({
                id: plugin.id,
                command: plugin.mcp.command,
                args: plugin.mcp.args,
              });
              setData(res.snapshot);
            }}
            onStopMcp={async (id) => {
              setData(await window.haptic.mcpStop(id));
            }}
          />
        )}

        {/* ─── VIEW 5: SETTINGS ─── */}
        {view === 'settings' && (
          <main className="min-w-0 flex-1 overflow-y-auto bg-canvas px-10 py-8">
            <div className="mx-auto max-w-[740px] space-y-6">
              <div className="border-b border-hairline pb-5">
                <h1 className="text-[20px] font-semibold tracking-tight text-ink-primary">
                  Settings
                </h1>
                <p className="mt-1 text-[12.5px] text-ink-muted">
                  Manage appearance, security configuration, and automatic provider failover order.
                </p>
              </div>

              {/* Appearance */}
              <div className="panel-card overflow-hidden">
                <div className="border-b border-hairline bg-rail px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                  Appearance
                </div>
                <div className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <div className="text-[13px] font-medium text-ink-primary">Color Theme</div>
                    <div className="text-[11.5px] text-ink-muted">
                      Applies across the interface and window chrome.
                    </div>
                  </div>
                  <div className="inline-flex rounded-[6px] border border-hairline-strong bg-rail p-0.5">
                    <button
                      onClick={() => setTheme('light')}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1 text-[11.5px] font-medium transition ${
                        theme === 'light'
                          ? 'bg-surface text-ink-primary shadow-xs'
                          : 'text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      <Sun size={12} />
                      Light
                    </button>
                    <button
                      onClick={() => setTheme('dark')}
                      className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1 text-[11.5px] font-medium transition ${
                        theme === 'dark'
                          ? 'bg-surface text-ink-primary shadow-xs'
                          : 'text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      <Moon size={12} />
                      Dark
                    </button>
                  </div>
                </div>
              </div>

              {/* Cloud Account & Sync */}
              <CloudSettingsCard
                cloud={data.cloud}
                onAuth={async (mode, email, password) => {
                  const res = await window.haptic.cloudAuth({ mode, email, password });
                  setData(res.snapshot);
                  return { ok: res.ok, error: res.error, message: res.message };
                }}
                onSignOut={async () => {
                  setData(await window.haptic.cloudSignout());
                }}
                onSync={async () => {
                  const res = await window.haptic.cloudSync();
                  setData(res.snapshot);
                  return { ok: res.ok, error: res.error };
                }}
              />

              {/* Security */}
              <div className="panel-card overflow-hidden">
                <div className="border-b border-hairline bg-rail px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                  Security &amp; Storage
                </div>
                <div className="divide-y divide-hairline">
                  <div className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div>
                      <div className="text-[13px] font-medium text-ink-primary">
                        Credential Encryption
                      </div>
                      <div className="text-[11.5px] text-ink-muted">
                        API keys are encrypted on disk via Windows DPAPI / safeStorage.
                      </div>
                    </div>
                    <span className="shrink-0 rounded-[4px] bg-status-ok-soft px-2 py-0.5 text-[11px] font-medium text-status-ok">
                      {data.safeStorageAvailable ? 'Active' : 'Unavailable'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div>
                      <div className="text-[13px] font-medium text-ink-primary">
                        Project Data Location
                      </div>
                      <div className="text-[11.5px] text-ink-muted">
                        Source files stay local and are not uploaded to any Haptic cloud backend.
                      </div>
                    </div>
                    <span className="shrink-0 text-[11.5px] font-medium text-ink-secondary">
                      Local Only
                    </span>
                  </div>
                </div>
              </div>

              {/* Failover Order */}
              <div className="panel-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-hairline bg-rail px-4 py-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Automatic Failover Order
                  </span>
                  <button
                    className="toggle-switch"
                    data-on={data.autoFailover}
                    aria-label="Toggle automatic failover"
                    onClick={async () =>
                      setData(await window.haptic.toggleFailover(!data.autoFailover))
                    }
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>
                <div className="divide-y divide-hairline">
                  {data.fallbackOrder.map((id, idx) => {
                    const def = PROVIDERS.find((p) => p.id === id);
                    const st = data.providers.find((s) => s.id === id);
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between px-5 py-2 text-[12px]"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-5 font-mono text-[10.5px] text-ink-faint tabular-nums">
                            {idx + 1}.
                          </span>
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              st?.connected ? 'bg-[var(--status-ok)]' : 'bg-[var(--ink-faint)]'
                            }`}
                          />
                          <span className="font-medium text-ink-primary">{def?.name || id}</span>
                        </div>
                        <div className="flex items-center gap-0.5">
                          <button
                            onClick={() => moveFallback(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Move up"
                            className="btn-ghost !h-6 !w-6 !p-0"
                          >
                            <ChevronUp size={13} />
                          </button>
                          <button
                            onClick={() => moveFallback(idx, 1)}
                            disabled={idx === data.fallbackOrder.length - 1}
                            aria-label="Move down"
                            className="btn-ghost !h-6 !w-6 !p-0"
                          >
                            <ChevronDown size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </main>
        )}
      </div>

      {/* ─── Status Bar (24px) ─── */}
      <footer className="flex h-[24px] shrink-0 items-center justify-between border-t border-hairline bg-rail px-3 text-[11px] text-ink-muted">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={11} className="text-status-ok" />
            Local-First
          </span>
          {activeProject && (
            <span className="max-w-[200px] truncate text-ink-secondary">
              {activeProject.name}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setView('providers')}
            className="flex items-center gap-1.5 hover:text-ink-primary"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                currentProviderStatus?.connected
                  ? 'bg-[var(--status-ok)]'
                  : 'bg-[var(--ink-faint)]'
              }`}
            />
            <span className="font-mono text-[10.5px]">
              {currentProviderStatus?.connected
                ? currentProviderStatus.selectedModel
                : 'No provider'}
            </span>
          </button>
          <span className="text-ink-faint">|</span>
          <span>Failover: {data.autoFailover ? 'On' : 'Off'}</span>
          <span className="hidden text-ink-faint sm:inline">|</span>
          <button
            onClick={toggleTheme}
            className="hidden capitalize hover:text-ink-primary sm:inline"
          >
            {theme}
          </button>
        </div>
      </footer>

      {/* Modals */}
      <CommandPalette
        open={paletteOpen}
        commands={commands}
        onClose={() => setPaletteOpen(false)}
      />

      {githubModalOpen && (
        <GitHubModal
          safeStorageAvailable={data.safeStorageAvailable}
          onClose={() => setGithubModalOpen(false)}
          onConnect={async (token) => {
            const res = await window.haptic.githubConnect(token);
            setData(res.snapshot);
            return { ok: res.ok, error: res.error };
          }}
        />
      )}

      {activePluginModal && (
        <PluginConnectModal
          plugin={activePluginModal}
          safeStorageAvailable={data.safeStorageAvailable}
          onClose={() => setActivePluginModal(null)}
          onSave={async (values) => {
            const snap = await window.haptic.pluginConnect({
              id: activePluginModal.id,
              values,
            });
            setData(snap);
          }}
        />
      )}

      {addCustomModalOpen && (
        <AddCustomPluginModal
          onClose={() => setAddCustomModalOpen(false)}
          onAdd={async (manifest) => {
            const snap = await window.haptic.pluginAddCustom(manifest);
            setData(snap);
          }}
        />
      )}

      {modalProvider && (
        <ProviderModal
          provider={modalProvider}
          status={data.providers.find((p) => p.id === modalProvider.id)}
          safeStorageAvailable={data.safeStorageAvailable}
          onClose={() => setModalProvider(null)}
          onConnect={async (apiKey, baseUrl) => {
            const res = await window.haptic.connectProvider({
              id: modalProvider.id,
              apiKey: apiKey || undefined,
              baseUrl,
            });
            setData(res.snapshot);
            if (res.ok) setSelectedProviderId(modalProvider.id);
            return { ok: res.ok, error: res.error };
          }}
        />
      )}
    </div>
  );
}
