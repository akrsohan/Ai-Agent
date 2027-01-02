import { app, BrowserWindow, dialog, ipcMain, safeStorage, shell, clipboard, type IpcMainInvokeEvent } from 'electron';
import { pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';
import { exec, execFile, spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import crypto from 'crypto';
import { HAPTIC_SUPABASE_URL, HAPTIC_SUPABASE_PUBLISHABLE_KEY } from './cloudConfig';

// Minimal shared types kept self-contained for CommonJS electron compile
type ProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'deepseek'
  | 'xai'
  | 'openrouter'
  | 'mistral'
  | 'ollama';

interface StoredProvider {
  id: ProviderId;
  connected: boolean;
  authType: 'apiKey' | 'local';
  encryptedKey?: string; // base64 safeStorage buffer
  plainFallbackKey?: string; // only used if OS safeStorage unavailable
  baseUrl: string;
  selectedModel: string;
  availableModels: string[];
  lastValidatedAt?: string;
  error?: string;
}

interface StoredProject {
  id: string;
  name: string;
  path: string;
  lastOpenedAt: string;
}

interface ChatImage {
  mimeType: string;
  data: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  images?: ChatImage[];
  timestamp: string;
  providerId?: ProviderId;
  model?: string;
  failoverFrom?: string;
}

interface StoredConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

interface ActivityEvent {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  category: 'project' | 'provider' | 'ai' | 'terminal' | 'file' | 'security';
  message: string;
  detail?: string;
  timestamp: string;
}

interface AgentRole {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  preferredProvider?: ProviderId;
  preferredModel?: string;
}

interface StoredGitHub {
  connected: boolean;
  encryptedToken?: string;
  plainFallbackToken?: string;
  username?: string;
  name?: string;
  avatarUrl?: string;
  htmlUrl?: string;
  error?: string;
}

interface StoredPluginConfig {
  id: string;
  connected: boolean;
  secrets: Record<string, { encrypted?: string; plain?: string }>;
  error?: string;
}

interface StoredCustomPlugin {
  id: string;
  name: string;
  category: string;
  description: string;
  portalUrl?: string;
  portalLabel?: string;
  fields: { key: string; label: string; placeholder?: string; secret?: boolean; required?: boolean }[];
  mcp?: { command: string; args: string[] };
  custom?: boolean;
}

interface StoredMemoryItem {
  id: string;
  category: 'goal' | 'architecture' | 'decision' | 'convention';
  content: string;
  createdAt: string;
}

interface StoredCloudConfig {
  supabaseUrl?: string;
  encryptedAnonKey?: string;
  plainAnonKey?: string;
  // Legacy token fields are read once and migrated into the separate auth-session file.
  encryptedAccessToken?: string;
  plainAccessToken?: string;
  encryptedRefreshToken?: string;
  plainRefreshToken?: string;
  userId?: string;
  userEmail?: string;
  lastSyncedAt?: string;
  error?: string;
}

interface StoredAuthSession {
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  userId: string;
  userEmail?: string;
}

interface PersistedState {
  projects: StoredProject[];
  activeProjectId: string | null;
  providers: Record<string, StoredProvider>;
  chatsByProject: Record<string, ChatMessage[]>;
  conversationsByProject: Record<string, StoredConversation[]>;
  activeConversationByProject: Record<string, string>;
  activities: ActivityEvent[];
  agents: AgentRole[];
  autoFailover: boolean;
  fallbackOrder: ProviderId[];
  github: StoredGitHub;
  plugins: Record<string, StoredPluginConfig>;
  customPlugins: StoredCustomPlugin[];
  memoryByProject: Record<string, StoredMemoryItem[]>;
  cloud: StoredCloudConfig;
}

const DEFAULT_BASE_URLS: Record<ProviderId, string> = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
  xai: 'https://api.x.ai/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  mistral: 'https://api.mistral.ai/v1',
  ollama: 'http://localhost:11434',
};

const DEFAULT_MODELS: Record<ProviderId, string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-7-sonnet-20250219',
  deepseek: 'deepseek-chat',
  xai: 'grok-2-latest',
  openrouter: 'deepseek/deepseek-chat-v3-0324:free',
  mistral: 'codestral-latest',
  ollama: 'qwen2.5-coder:7b',
};

const DEFAULT_AGENTS: AgentRole[] = [
  {
    id: 'architect',
    name: 'Architect Agent',
    description: 'Plans system structure, folders, and technical decisions.',
    enabled: true,
  },
  {
    id: 'developer',
    name: 'Developer Agent',
    description: 'Writes features, edits project files, and fixes bugs.',
    enabled: true,
  },
  {
    id: 'designer',
    name: 'Designer Agent',
    description: 'Improves UI/UX layouts, accessibility, and styling.',
    enabled: true,
  },
  {
    id: 'reviewer',
    name: 'Reviewer Agent',
    description: 'Checks code quality, edge cases, and security risks.',
    enabled: true,
  },
  {
    id: 'tester',
    name: 'Tester Agent',
    description: 'Runs builds and tests to verify completed work.',
    enabled: false,
  },
  {
    id: 'devops',
    name: 'DevOps Agent',
    description: 'Manages Git workflows, Supabase migrations, and deployments.',
    enabled: false,
  },
];

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'dist-electron', '.next', 'build', '.cache']);
const DESTRUCTIVE_PATTERNS = [
  /\brm\s+-[^\n]*r[^\n]*f\b/i,
  /\brmdir\s+\/s\b/i,
  /\bdel\s+\/s\b/i,
  /\b(remove-item|ri)\b[^\n]*(-recurse|-r)\b/i,
  /\b(clear-content|clear-disk|format-volume|format-disk)\b/i,
  /\bformat\s+[a-z]:/i,
  /\bdiskpart\b/i,
  /\breg\s+delete\b/i,
  /\btruncate\b/i,
  /\bdrop\s+table\b/i,
  /\bdrop\s+database\b/i,
  /\bgit\s+push\s+--force\b/i,
  /\bgit\s+reset\s+--hard\b/i,
  /\bgit\s+clean\s+-[^\n]*f/i,
  /\bgit\s+(checkout|restore)\s+--\s+\./i,
  /\bshutdown\b/i,
];

let mainWindow: BrowserWindow | null = null;
let state: PersistedState;
let authSession: StoredAuthSession | null = null;

function getStatePath(): string {
  return path.join(app.getPath('userData'), 'haptic-state.json');
}

function getAuthSessionPath(): string {
  return path.join(app.getPath('userData'), 'haptic-auth-session.json');
}

function loadAuthSession(): StoredAuthSession | null {
  try {
    if (!fs.existsSync(getAuthSessionPath())) return null;
    const parsed = JSON.parse(fs.readFileSync(getAuthSessionPath(), 'utf-8')) as StoredAuthSession;
    return parsed?.encryptedAccessToken && parsed?.encryptedRefreshToken && parsed?.userId ? parsed : null;
  } catch {
    return null;
  }
}

function saveAuthSession(session: StoredAuthSession | null): void {
  const file = getAuthSessionPath();
  if (!session) {
    try { if (fs.existsSync(file)) fs.unlinkSync(file); } catch (error) { console.error('Could not clear Haptic auth session:', error); }
    return;
  }
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Secure OS credential storage is unavailable. Haptic cannot safely save your account session.');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(session), { encoding: 'utf-8', mode: 0o600 });
}

function createInitialState(): PersistedState {
  const providers = {} as Record<string, StoredProvider>;
  (Object.keys(DEFAULT_BASE_URLS) as ProviderId[]).forEach((id) => {
    providers[id] = {
      id,
      connected: false,
      authType: id === 'ollama' ? 'local' : 'apiKey',
      baseUrl: DEFAULT_BASE_URLS[id],
      selectedModel: DEFAULT_MODELS[id],
      availableModels: [DEFAULT_MODELS[id]],
    };
  });

  return {
    projects: [],
    activeProjectId: null,
    providers,
    chatsByProject: {},
    conversationsByProject: {},
    activeConversationByProject: {},
    activities: [
      {
        id: crypto.randomUUID(),
        type: 'info',
        category: 'security',
        message: 'Haptic started in Local-First mode',
        detail: 'Your project files stay on your computer. API keys are encrypted with OS credential storage when available.',
        timestamp: new Date().toISOString(),
      },
    ],
    agents: DEFAULT_AGENTS,
    autoFailover: true,
    fallbackOrder: ['gemini', 'openrouter', 'deepseek', 'openai', 'anthropic', 'mistral', 'xai', 'ollama'],
    github: { connected: false },
    plugins: {},
    customPlugins: [],
    memoryByProject: {},
    cloud: { supabaseUrl: HAPTIC_SUPABASE_URL, plainAnonKey: HAPTIC_SUPABASE_PUBLISHABLE_KEY },
  };
}

function loadState(): PersistedState {
  try {
    const file = getStatePath();
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf-8')) as Partial<PersistedState>;
      const base = createInitialState();
      const legacyCloud = { ...(parsed.cloud || {}) };
      const conversationsByProject = { ...(parsed.conversationsByProject || {}) } as Record<string, StoredConversation[]>;
      const activeConversationByProject = { ...(parsed.activeConversationByProject || {}) } as Record<string, string>;
      for (const [projectKey, messages] of Object.entries(parsed.chatsByProject || {})) {
        if (!conversationsByProject[projectKey]?.length && Array.isArray(messages) && messages.length) {
          const firstUserMessage = messages.find((message) => message.role === 'user')?.content || 'Previous conversation';
          const conversationId = crypto.randomUUID();
          conversationsByProject[projectKey] = [{
            id: conversationId,
            title: firstUserMessage.replace(/\s+/g, ' ').trim().slice(0, 56) || 'Previous conversation',
            messages,
            createdAt: messages[0]?.timestamp || new Date().toISOString(),
            updatedAt: messages[messages.length - 1]?.timestamp || new Date().toISOString(),
          }];
          activeConversationByProject[projectKey] = conversationId;
        }
      }
      const authFile = getAuthSessionPath();
      if (!fs.existsSync(authFile) && legacyCloud.encryptedAccessToken && legacyCloud.encryptedRefreshToken && legacyCloud.userId) {
        // One-time migration: keep the existing encrypted session, but move it out of the
        // durable workspace state so the NSIS uninstaller can remove auth only.
        try {
          saveAuthSession({
            encryptedAccessToken: legacyCloud.encryptedAccessToken,
            encryptedRefreshToken: legacyCloud.encryptedRefreshToken,
            userId: legacyCloud.userId,
            userEmail: legacyCloud.userEmail,
          });
        } catch { /* Require a fresh sign-in if secure migration is unavailable. */ }
      }
      delete legacyCloud.encryptedAccessToken;
      delete legacyCloud.plainAccessToken;
      delete legacyCloud.encryptedRefreshToken;
      delete legacyCloud.plainRefreshToken;
      return {
        ...base,
        ...parsed,
        providers: { ...base.providers, ...(parsed.providers || {}) },
        agents: parsed.agents && parsed.agents.length ? parsed.agents : base.agents,
        github: { ...base.github, ...(parsed.github || {}) },
        plugins: { ...(parsed.plugins || {}) },
        customPlugins: Array.isArray(parsed.customPlugins) ? parsed.customPlugins : [],
        memoryByProject: { ...(parsed.memoryByProject || {}) },
        cloud: legacyCloud,
        conversationsByProject,
        activeConversationByProject,
      };
    }
  } catch {
    // Fall back to fresh state
  }
  return createInitialState();
}

function decryptGitHubToken(): string | null {
  try {
    const g = state.github;
    if (!safeStorage.isEncryptionAvailable()) return null;
    if (g?.encryptedToken) return safeStorage.decryptString(Buffer.from(g.encryptedToken, 'base64'));
    if (g?.plainFallbackToken) {
      const legacyToken = g.plainFallbackToken;
      g.encryptedToken = safeStorage.encryptString(legacyToken).toString('base64');
      g.plainFallbackToken = undefined;
      saveState();
      return legacyToken;
    }
  } catch {
    return null;
  }
  return null;
}

// ── Universal MCP Stdio Host (1 engine powers 200+ MCP plugins) ──
interface McpSession {
  id: string;
  proc: ChildProcessWithoutNullStreams;
  buffer: string;
  nextId: number;
  pending: Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>;
  tools: { name: string; description?: string }[];
  lastError?: string;
}

const mcpSessions = new Map<string, McpSession>();

function getPluginEnv(pluginId: string): Record<string, string> {
  const cfg = state.plugins?.[pluginId];
  const env: Record<string, string> = {};
  if (!cfg?.secrets) return env;
  for (const [k, entry] of Object.entries(cfg.secrets)) {
    try {
      if (!safeStorage.isEncryptionAvailable()) continue;
      if (entry.encrypted) {
        env[k] = safeStorage.decryptString(Buffer.from(entry.encrypted, 'base64'));
      } else if (entry.plain) {
        env[k] = entry.plain;
        entry.encrypted = safeStorage.encryptString(entry.plain).toString('base64');
        entry.plain = undefined;
        saveState();
      }
    } catch {
      // skip undecryptable field
    }
  }
  return env;
}

function getPluginStatuses() {
  const ids = new Set<string>([
    ...Object.keys(state.plugins || {}),
    ...Array.from(mcpSessions.keys()),
  ]);
  return Array.from(ids).map((id) => {
    const cfg = state.plugins?.[id];
    const sess = mcpSessions.get(id);
    return {
      id,
      connected: Boolean(cfg?.connected),
      mcpRunning: Boolean(sess),
      tools: sess?.tools || [],
      savedKeys: cfg?.secrets ? Object.keys(cfg.secrets) : [],
      error: sess?.lastError || cfg?.error,
    };
  });
}

function sendMcpRpc(session: McpSession, method: string, params?: any, timeoutMs = 20000): Promise<any> {
  return new Promise((resolve, reject) => {
    const id = session.nextId++;
    const timer = setTimeout(() => {
      session.pending.delete(id);
      reject(new Error(`MCP request "${method}" timed out.`));
    }, timeoutMs);
    session.pending.set(id, {
      resolve: (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params: params ?? {} });
    session.proc.stdin.write(payload + '\n');
  });
}

function stopMcpSession(id: string): void {
  const sess = mcpSessions.get(id);
  if (!sess) return;
  try {
    sess.proc.kill();
  } catch {
    // ignore
  }
  for (const p of sess.pending.values()) {
    p.reject(new Error('MCP server stopped.'));
  }
  sess.pending.clear();
  mcpSessions.delete(id);
}

async function startMcpSession(
  id: string,
  command: string,
  args: string[]
): Promise<{ ok: boolean; tools: { name: string; description?: string }[]; error?: string }> {
  stopMcpSession(id);
  const pluginEnv = getPluginEnv(id);
  const isWin = process.platform === 'win32';
  const spawnCmd = isWin && (command === 'npx' || command === 'npm') ? `${command}.cmd` : command;

  let proc: ChildProcessWithoutNullStreams;
  try {
    proc = spawn(spawnCmd, args, {
      env: { ...process.env, ...pluginEnv },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
  } catch (err: any) {
    return { ok: false, tools: [], error: err?.message || 'Failed to spawn MCP server.' };
  }

  const session: McpSession = {
    id,
    proc,
    buffer: '',
    nextId: 1,
    pending: new Map(),
    tools: [],
  };
  mcpSessions.set(id, session);

  proc.stdout.on('data', (chunk) => {
    session.buffer += chunk.toString('utf-8');
    const lines = session.buffer.split(/\r?\n/);
    session.buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('{')) continue;
      try {
        const msg = JSON.parse(trimmed);
        if (msg.id !== undefined && session.pending.has(msg.id)) {
          const waiter = session.pending.get(msg.id)!;
          session.pending.delete(msg.id);
          if (msg.error) waiter.reject(new Error(msg.error.message || 'MCP error'));
          else waiter.resolve(msg.result);
        }
      } catch {
        // ignore non-JSON stdout lines
      }
    }
  });

  proc.stderr.on('data', (chunk) => {
    const txt = chunk.toString('utf-8').trim();
    if (txt) session.lastError = txt.slice(0, 240);
  });

  proc.on('exit', () => {
    for (const waiter of session.pending.values()) {
      waiter.reject(new Error('MCP server exited unexpectedly.'));
    }
    session.pending.clear();
    mcpSessions.delete(id);
  });

  try {
    await sendMcpRpc(
      session,
      'initialize',
      {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'Haptic', version: '0.1.0' },
      },
      25000
    );
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const toolRes = await sendMcpRpc(session, 'tools/list', {}, 15000);
    const tools = Array.isArray(toolRes?.tools)
      ? toolRes.tools.map((t: any) => ({ name: String(t.name), description: t.description ? String(t.description) : undefined }))
      : [];
    session.tools = tools;
    session.lastError = undefined;
    logActivity('success', 'provider', `MCP server started: ${id}`, `${tools.length} tool(s) discovered`);
    return { ok: true, tools };
  } catch (err: any) {
    const msg = err?.message || session.lastError || 'Failed to initialize MCP server.';
    stopMcpSession(id);
    logActivity('error', 'provider', `MCP failed for ${id}`, msg);
    return { ok: false, tools: [], error: msg };
  }
}

function runGit(
  args: string[],
  cwd: string,
  extraEnv?: Record<string, string>,
  timeoutMs = 20000
): Promise<{ ok: boolean; stdout: string; stderr: string; code: number | null }> {
  return new Promise((resolve) => {
    execFile(
      'git',
      args,
      {
        cwd,
        timeout: timeoutMs,
        maxBuffer: 2 * 1024 * 1024,
        windowsHide: true,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...(extraEnv || {}) },
      },
      (err, stdout, stderr) => {
        resolve({
          ok: !err,
          stdout: String(stdout || ''),
          stderr: String(stderr || (err ? err.message : '')),
          code: err ? ((err as any).code ?? 1) : 0,
        });
      }
    );
  });
}

function buildGitAuthArgs(remoteUrl?: string): string[] {
  const token = decryptGitHubToken();
  if (!token || !remoteUrl || !/^https:\/\/github\.com\//i.test(remoteUrl)) {
    return [];
  }
  const basic = Buffer.from(`x-access-token:${token}`).toString('base64');
  return ['-c', `http.https://github.com/.extraheader=AUTHORIZATION: basic ${basic}`];
}

async function inspectGitStatus(): Promise<any> {
  const active = state.projects.find((p) => p.id === state.activeProjectId);
  const ver = await runGit(['--version'], process.cwd(), undefined, 4000);
  if (!ver.ok) {
    return {
      gitInstalled: false,
      hasProject: Boolean(active),
      isRepo: false,
      branch: '',
      branches: [],
      ahead: 0,
      behind: 0,
      changes: [],
      commits: [],
      error: 'Git CLI is not installed or not available in PATH.',
    };
  }
  if (!active) {
    return {
      gitInstalled: true,
      hasProject: false,
      isRepo: false,
      branch: '',
      branches: [],
      ahead: 0,
      behind: 0,
      changes: [],
      commits: [],
    };
  }

  const check = await runGit(['rev-parse', '--is-inside-work-tree'], active.path);
  if (!check.ok || check.stdout.trim() !== 'true') {
    return {
      gitInstalled: true,
      hasProject: true,
      isRepo: false,
      branch: '',
      branches: [],
      ahead: 0,
      behind: 0,
      changes: [],
      commits: [],
    };
  }

  const [statusRes, branchRes, remoteRes, logRes] = await Promise.all([
    runGit(['status', '--porcelain=v1', '-b'], active.path),
    runGit(['branch', '--format=%(refname:short)'], active.path),
    runGit(['remote', 'get-url', 'origin'], active.path),
    runGit(['log', '-n', '12', '--pretty=format:%H%x1f%h%x1f%s%x1f%an%x1f%cr'], active.path),
  ]);

  let branch = 'HEAD';
  let ahead = 0;
  let behind = 0;
  const changes: { path: string; status: string; staged: boolean }[] = [];

  const statusLines = statusRes.stdout.split(/\r?\n/).filter(Boolean);
  for (const line of statusLines) {
    if (line.startsWith('## ')) {
      const header = line.slice(3);
      const branchPart = header.split('...')[0].trim();
      branch = branchPart.replace(/^No commits yet on /, '') || 'HEAD';
      const aheadMatch = header.match(/ahead (\d+)/);
      const behindMatch = header.match(/behind (\d+)/);
      if (aheadMatch) ahead = Number(aheadMatch[1]);
      if (behindMatch) behind = Number(behindMatch[1]);
      continue;
    }
    if (line.length < 4) continue;
    const x = line[0];
    const y = line[1];
    const rawPath = line.slice(3).trim();
    const filePath = rawPath.includes(' -> ') ? rawPath.split(' -> ').pop()!.trim() : rawPath;
    if (x === '?' && y === '?') {
      changes.push({ path: filePath, status: '??', staged: false });
    } else {
      if (x !== ' ') {
        changes.push({ path: filePath, status: x, staged: true });
      }
      if (y !== ' ') {
        changes.push({ path: filePath, status: y, staged: false });
      }
    }
  }

  const branches = branchRes.stdout
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const commits = logRes.ok
    ? logRes.stdout
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => {
          const [hash, shortHash, message, author, date] = line.split('\x1f');
          return { hash, shortHash, message, author, date };
        })
    : [];

  return {
    gitInstalled: true,
    hasProject: true,
    isRepo: true,
    branch,
    branches: branches.length ? branches : [branch],
    remoteUrl: remoteRes.ok ? remoteRes.stdout.trim() : undefined,
    ahead,
    behind,
    changes,
    commits,
  };
}

function saveState(): void {
  try {
    fs.mkdirSync(path.dirname(getStatePath()), { recursive: true });
    fs.writeFileSync(getStatePath(), JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist Haptic state:', err);
  }
}

function logActivity(
  type: ActivityEvent['type'],
  category: ActivityEvent['category'],
  message: string,
  detail?: string
): ActivityEvent {
  const evt: ActivityEvent = {
    id: crypto.randomUUID(),
    type,
    category,
    message,
    detail,
    timestamp: new Date().toISOString(),
  };
  state.activities = [evt, ...state.activities].slice(0, 200);
  saveState();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('haptic:activity', evt);
  }
  return evt;
}

function encryptSecret(secret: string): { encryptedKey: string } {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Secure OS credential storage is unavailable. Haptic will not save API keys in plaintext.');
  }
  return { encryptedKey: safeStorage.encryptString(secret).toString('base64') };
}

function decryptSecret(p: StoredProvider): string | null {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    if (p.encryptedKey) return safeStorage.decryptString(Buffer.from(p.encryptedKey, 'base64'));
    // Migrate credentials saved by older Haptic versions without keeping a plaintext copy.
    if (p.plainFallbackKey) {
      const legacySecret = p.plainFallbackKey;
      p.encryptedKey = safeStorage.encryptString(legacySecret).toString('base64');
      p.plainFallbackKey = undefined;
      saveState();
      return legacySecret;
    }
  } catch {
    return null;
  }
  return null;
}

function maskSecret(secret: string | null): string | undefined {
  if (!secret) return undefined;
  if (secret.length <= 8) return '••••••••';
  return `${secret.slice(0, 4)}••••${secret.slice(-4)}`;
}

function getSnapshot() {
  const providers = (Object.keys(DEFAULT_BASE_URLS) as ProviderId[]).map((id) => {
    const p = state.providers[id];
    const key = p.authType === 'apiKey' ? decryptSecret(p) : null;
    return {
      id: p.id,
      connected: p.connected && (p.authType === 'local' || Boolean(key)),
      authType: p.authType,
      maskedKey: p.authType === 'apiKey' ? maskSecret(key) : undefined,
      baseUrl: p.baseUrl,
      selectedModel: p.selectedModel,
      availableModels: p.availableModels,
      lastValidatedAt: p.lastValidatedAt,
      error: p.error,
    };
  });

  return {
    projects: state.projects,
    activeProjectId: state.activeProjectId,
    providers,
    chatsByProject: state.chatsByProject,
    conversationsByProject: state.conversationsByProject || {},
    activeConversationByProject: state.activeConversationByProject || {},
    activities: state.activities,
    agents: state.agents,
    autoFailover: state.autoFailover,
    fallbackOrder: state.fallbackOrder,
    safeStorageAvailable: safeStorage.isEncryptionAvailable(),
    github: {
      connected: Boolean(state.github?.connected && decryptGitHubToken()),
      username: state.github?.username,
      name: state.github?.name,
      avatarUrl: state.github?.avatarUrl,
      htmlUrl: state.github?.htmlUrl,
      error: state.github?.error,
    },
    pluginStatuses: getPluginStatuses(),
    customPlugins: state.customPlugins || [],
    cloud: {
      configured: Boolean(state.cloud?.supabaseUrl && (state.cloud?.encryptedAnonKey || state.cloud?.plainAnonKey)),
      supabaseUrl: state.cloud?.supabaseUrl,
      signedIn: Boolean(authSession?.userId && authSession.encryptedRefreshToken),
      userEmail: authSession?.userEmail || state.cloud?.userEmail,
      userId: authSession?.userId,
      lastSyncedAt: state.cloud?.lastSyncedAt,
      error: state.cloud?.error,
    },
  };
}

function resolveInsideActiveProject(targetPath: string): string | null {
  const active = state.projects.find((p) => p.id === state.activeProjectId);
  if (!active || typeof targetPath !== 'string' || !targetPath.trim()) return null;
  try {
    const lexicalRoot = path.resolve(active.path);
    const lexicalTarget = path.resolve(targetPath);
    const lexicalRelative = path.relative(lexicalRoot, lexicalTarget);
    if (lexicalRelative.startsWith('..' + path.sep) || lexicalRelative === '..' || path.isAbsolute(lexicalRelative)) return null;

    const realRoot = fs.realpathSync(lexicalRoot);
    let cursor = lexicalTarget;
    const missing: string[] = [];
    while (true) {
      let exists = false;
      try {
        // lstat detects symlinks, including dangling links, before a write can follow them.
        fs.lstatSync(cursor);
        exists = true;
      } catch (error: any) {
        if (error?.code !== 'ENOENT' && error?.code !== 'ENOTDIR') return null;
      }

      if (exists) {
        let realCursor: string;
        try {
          realCursor = fs.realpathSync(cursor);
        } catch {
          // A dangling or inaccessible symlink is never treated as a missing directory.
          return null;
        }
        const canonicalTarget = path.resolve(realCursor, ...missing);
        const relative = path.relative(realRoot, canonicalTarget);
        if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return null;
        return canonicalTarget;
      }

      const parent = path.dirname(cursor);
      if (parent === cursor) return null;
      missing.unshift(path.basename(cursor));
      cursor = parent;
    }
  } catch {
    return null;
  }
}

function isInsideActiveProject(targetPath: string): boolean {
  return resolveInsideActiveProject(targetPath) !== null;
}

function collectProjectTree(rootDir: string, maxFiles = 150): string[] {
  const results: string[] = [];
  function walk(current: string, depth: number) {
    if (results.length >= maxFiles || depth > 5) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      if (IGNORED_DIRS.has(entry.name)) continue;
      const full = path.join(current, entry.name);
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        results.push(`${rel}/`);
        walk(full, depth + 1);
      } else {
        results.push(rel);
      }
    }
  }
  walk(rootDir, 0);
  return results;
}

async function fetchJsonWithTimeout(url: string, options: RequestInit, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

async function validateProvider(
  id: ProviderId,
  apiKey: string | null,
  baseUrl: string
): Promise<{ ok: boolean; models: string[]; error?: string }> {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  try {
    if (id === 'ollama') {
      const res = await fetchJsonWithTimeout(`${cleanUrl}/api/tags`, { method: 'GET' }, 5000);
      if (!res.ok) return { ok: false, models: [], error: `Ollama unreachable (HTTP ${res.status}). Make sure Ollama is running.` };
      const models = Array.isArray(res.json?.models)
        ? res.json.models.map((m: any) => String(m.name)).filter(Boolean)
        : [];
      return { ok: true, models: models.length ? models : [DEFAULT_MODELS.ollama] };
    }

    if (!apiKey || !apiKey.trim()) {
      return { ok: false, models: [], error: 'API key is required.' };
    }

    if (id === 'gemini') {
      const res = await fetchJsonWithTimeout(
        `${cleanUrl}/models?key=${encodeURIComponent(apiKey.trim())}`,
        { method: 'GET' },
        10000
      );
      if (!res.ok) {
        return {
          ok: false,
          models: [],
          error: res.json?.error?.message || `Gemini validation failed (HTTP ${res.status}).`,
        };
      }
      const models = Array.isArray(res.json?.models)
        ? res.json.models
            .filter((m: any) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
            .map((m: any) => String(m.name).replace(/^models\//, ''))
            .slice(0, 25)
        : [];
      return { ok: true, models: models.length ? models : [DEFAULT_MODELS.gemini] };
    }

    if (id === 'anthropic') {
      const res = await fetchJsonWithTimeout(
        `${cleanUrl}/models`,
        {
          method: 'GET',
          headers: {
            'x-api-key': apiKey.trim(),
            'anthropic-version': '2023-06-01',
          },
        },
        10000
      );
      if (!res.ok) {
        return {
          ok: false,
          models: [],
          error: res.json?.error?.message || `Anthropic validation failed (HTTP ${res.status}).`,
        };
      }
      const models = Array.isArray(res.json?.data)
        ? res.json.data.map((m: any) => String(m.id)).slice(0, 25)
        : [];
      return { ok: true, models: models.length ? models : [DEFAULT_MODELS.anthropic] };
    }

    // OpenAI-compatible: openai, deepseek, xai, openrouter, mistral
    const res = await fetchJsonWithTimeout(
      `${cleanUrl}/models`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
        },
      },
      10000
    );
    if (!res.ok) {
      return {
        ok: false,
        models: [],
        error: res.json?.error?.message || `Validation failed (HTTP ${res.status}).`,
      };
    }
    const models = Array.isArray(res.json?.data)
      ? res.json.data.map((m: any) => String(m.id)).slice(0, 40)
      : [];
    return { ok: true, models: models.length ? models : [DEFAULT_MODELS[id]] };
  } catch (err: any) {
    return { ok: false, models: [], error: err?.message || 'Network error while validating provider.' };
  }
}

async function callProviderChat(
  id: ProviderId,
  model: string,
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[]
): Promise<{
  ok: boolean;
  content?: string;
  images?: ChatImage[];
  error?: string;
  status?: number;
}> {
  const p = state.providers[id];
  if (!p || !p.connected) {
    return { ok: false, error: `${id} is not connected.` };
  }
  const cleanUrl = p.baseUrl.replace(/\/+$/, '');
  const apiKey = p.authType === 'apiKey' ? decryptSecret(p) : null;

  try {
    if (id === 'ollama') {
      const res = await fetchJsonWithTimeout(
        `${cleanUrl}/api/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, messages, stream: false }),
        },
        60000
      );
      if (!res.ok) return { ok: false, status: res.status, error: res.json?.error || `HTTP ${res.status}` };
      return { ok: true, content: res.json?.message?.content || '' };
    }

    if (!apiKey) return { ok: false, error: `Missing API key for ${id}.` };

    if (id === 'gemini') {
      const isImageModel = /-image|nano-banana|imagen/i.test(model);
      const contents = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));
      const sys = messages.find((m) => m.role === 'system')?.content;
      const body: any = { contents };
      if (isImageModel) {
        body.generationConfig = { responseModalities: ['TEXT', 'IMAGE'] };
      } else if (sys) {
        body.systemInstruction = { parts: [{ text: sys }] };
      }

      const res = await fetchJsonWithTimeout(
        `${cleanUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        90000
      );
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          error: res.json?.error?.message || `Gemini error (HTTP ${res.status})`,
        };
      }
      const parts = res.json?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter((pt: any) => typeof pt.text === 'string')
        .map((pt: any) => pt.text)
        .join('');
      const images: ChatImage[] = parts
        .filter((pt: any) => pt.inlineData?.data && pt.inlineData?.mimeType)
        .map((pt: any) => ({
          mimeType: String(pt.inlineData.mimeType),
          data: String(pt.inlineData.data),
        }));
      return { ok: true, content: text, images: images.length ? images : undefined };
    }

    if (id === 'anthropic') {
      const sys = messages.find((m) => m.role === 'system')?.content;
      const chatMsgs = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({ role: m.role, content: m.content }));
      const body: any = { model, max_tokens: 2048, messages: chatMsgs };
      if (sys) body.system = sys;

      const res = await fetchJsonWithTimeout(
        `${cleanUrl}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify(body),
        },
        60000
      );
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          error: res.json?.error?.message || `Anthropic error (HTTP ${res.status})`,
        };
      }
      const text = Array.isArray(res.json?.content)
        ? res.json.content.map((c: any) => c.text || '').join('')
        : '';
      return { ok: true, content: text };
    }

    // OpenAI-compatible
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (id === 'openrouter') {
      headers['HTTP-Referer'] = 'https://haptic.local';
      headers['X-Title'] = 'Haptic';
    }

    const res = await fetchJsonWithTimeout(
      `${cleanUrl}/chat/completions`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ model, messages }),
      },
      60000
    );
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: res.json?.error?.message || `Provider error (HTTP ${res.status})`,
      };
    }
    const text = res.json?.choices?.[0]?.message?.content || '';
    return { ok: true, content: text };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error while calling AI provider.' };
  }
}

function isTrustedIpcSender(event: IpcMainInvokeEvent): boolean {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false;
  const frameUrl = event.senderFrame?.url || event.sender.getURL();
  try {
    if (process.env.VITE_DEV_SERVER_URL) {
      return new URL(frameUrl).origin === new URL(process.env.VITE_DEV_SERVER_URL).origin;
    }
    const trustedEntry = pathToFileURL(path.join(__dirname, '..', 'dist', 'index.html')).href;
    return frameUrl.split('#')[0] === trustedEntry;
  } catch {
    return false;
  }
}

function registerIpcHandler(
  channel: string,
  listener: (event: IpcMainInvokeEvent, ...args: any[]) => any
): void {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isTrustedIpcSender(event)) {
      console.warn(`Blocked IPC request from an untrusted renderer: ${channel}`);
      throw new Error('Untrusted renderer IPC request blocked.');
    }
    return listener(event, ...args);
  });
}

function registerIpcHandlers(): void {
  registerIpcHandler('haptic:get-state', () => getSnapshot());

  registerIpcHandler('haptic:open-external', async (_e, url: string) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  registerIpcHandler('haptic:copy-text', (_e, text: string) => {
    clipboard.writeText(String(text));
    return true;
  });

  registerIpcHandler(
    'haptic:save-image',
    async (_e, payload: { data: string; mimeType: string; suggestedName?: string }) => {
      if (!mainWindow) return { ok: false, error: 'Window unavailable.' };
      const extMap: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
        'image/gif': 'gif',
      };
      const ext = extMap[payload.mimeType] || 'png';
      const defaultName = payload.suggestedName || `haptic-image-${Date.now()}.${ext}`;
      const res = await dialog.showSaveDialog(mainWindow, {
        title: 'Save Generated Image',
        defaultPath: defaultName,
        filters: [{ name: 'Image', extensions: [ext] }],
      });
      if (res.canceled || !res.filePath) return { ok: false, canceled: true };
      try {
        fs.writeFileSync(res.filePath, Buffer.from(payload.data, 'base64'));
        logActivity('success', 'file', `Saved generated image: ${path.basename(res.filePath)}`);
        return { ok: true, path: res.filePath };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Failed to save image.' };
      }
    }
  );

  registerIpcHandler('haptic:pick-project-folder', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Local Project Folder — Haptic',
      properties: ['openDirectory'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const folderPath = result.filePaths[0];
    const existing = state.projects.find((p) => path.resolve(p.path) === path.resolve(folderPath));
    const project: StoredProject = existing
      ? { ...existing, lastOpenedAt: new Date().toISOString() }
      : {
          id: crypto.randomUUID(),
          name: path.basename(folderPath) || folderPath,
          path: folderPath,
          lastOpenedAt: new Date().toISOString(),
        };
    if (!existing) state.projects.unshift(project);
    else state.projects = [project, ...state.projects.filter((p) => p.id !== project.id)];
    state.activeProjectId = project.id;
    saveState();
    logActivity('success', 'project', `Opened local project: ${project.name}`, project.path);
    return getSnapshot();
  });

  registerIpcHandler('haptic:set-active-project', (_e, projectId: string) => {
    const project = state.projects.find((p) => p.id === projectId);
    if (project) {
      state.activeProjectId = project.id;
      project.lastOpenedAt = new Date().toISOString();
      saveState();
      logActivity('info', 'project', `Switched project to ${project.name}`);
    }
    return getSnapshot();
  });

  registerIpcHandler('haptic:list-files', (_e, dirPath?: string) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return [];
    const requestedTarget = dirPath ? path.resolve(dirPath) : path.resolve(active.path);
    const target = resolveInsideActiveProject(requestedTarget);
    if (!target) return [];
    try {
      const entries = fs.readdirSync(target, { withFileTypes: true });
      return entries
        .filter((e) => !IGNORED_DIRS.has(e.name) && !e.isSymbolicLink())
        .map((e) => {
          const full = path.join(target, e.name);
          let size: number | undefined;
          if (!e.isDirectory()) {
            try {
              size = fs.statSync(full).size;
            } catch {
              size = undefined;
            }
          }
          return {
            name: e.name,
            path: full,
            relativePath: path.relative(active.path, full),
            isDirectory: e.isDirectory(),
            size,
          };
        })
        .sort((a, b) => Number(b.isDirectory) - Number(a.isDirectory) || a.name.localeCompare(b.name));
    } catch {
      return [];
    }
  });

  registerIpcHandler('haptic:read-file', (_e, filePath: string) => {
    const safePath = resolveInsideActiveProject(filePath);
    if (!safePath) {
      return { ok: false, error: 'Access denied: file is outside the active project folder or resolves through an unsafe symlink.' };
    }
    try {
      const stat = fs.statSync(safePath);
      if (stat.size > 512 * 1024) {
        return { ok: false, error: 'File is larger than 512 KB (skipped to keep Haptic lightweight).' };
      }
      const content = fs.readFileSync(safePath, 'utf-8');
      logActivity('info', 'file', `Read file: ${path.basename(filePath)}`);
      return { ok: true, content };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not read file.' };
    }
  });

  registerIpcHandler('haptic:get-project-tree', () => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return [];
    return collectProjectTree(active.path, 150);
  });

  registerIpcHandler('haptic:write-file', (_e, payload: { relativePath: string; content: string }) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder is open.' };
    const cleanRel = String(payload.relativePath || '').trim().replace(/^[/\\]+/, '');
    if (!cleanRel) return { ok: false, error: 'Invalid file path.' };
    const requestedPath = path.resolve(active.path, cleanRel);
    const targetPath = resolveInsideActiveProject(requestedPath);
    if (!targetPath) {
      return { ok: false, error: 'Access denied: target path is outside the active project folder or resolves through an unsafe symlink.' };
    }
    try {
      const existed = fs.existsSync(targetPath);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, payload.content ?? '', 'utf-8');
      logActivity(
        'success',
        'file',
        `${existed ? 'Updated' : 'Created'} file: ${cleanRel}`,
        active.name
      );
      return {
        ok: true,
        path: targetPath,
        relativePath: path.relative(active.path, targetPath),
        name: path.basename(targetPath),
        existed,
      };
    } catch (err: any) {
      logActivity('error', 'file', `Failed to write file: ${cleanRel}`, err?.message);
      return { ok: false, error: err?.message || 'Failed to write file.' };
    }
  });

  registerIpcHandler('haptic:delete-file', (_e, payload: { relativePath: string }) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder is open.' };
    const cleanRel = String(payload.relativePath || '').trim().replace(/^[/\\]+/, '');
    if (!cleanRel) return { ok: false, error: 'Invalid file path.' };
    const requestedPath = path.resolve(active.path, cleanRel);
    const targetPath = resolveInsideActiveProject(requestedPath);
    if (!targetPath) {
      return { ok: false, error: 'Access denied: target path is outside the active project folder or resolves through an unsafe symlink.' };
    }
    try {
      if (!fs.existsSync(targetPath)) {
        return { ok: false, error: `File does not exist: ${cleanRel}` };
      }
      const stat = fs.statSync(targetPath);
      if (stat.isDirectory()) {
        return { ok: false, error: 'Refusing to delete a directory automatically.' };
      }
      fs.unlinkSync(targetPath);
      logActivity('warning', 'file', `Deleted file: ${cleanRel}`, active.name);
      return { ok: true, path: targetPath, relativePath: cleanRel };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to delete file.' };
    }
  });

  registerIpcHandler('haptic:search-project', (_e, query: string) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    const q = String(query || '').trim().toLowerCase();
    if (!active || !q) return [];
    const matches: { path: string; relativePath: string; line: number; preview: string }[] = [];
    const maxMatches = 50;

    function walk(dir: string, depth: number) {
      if (matches.length >= maxMatches || depth > 5) return;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (matches.length >= maxMatches) break;
        if (IGNORED_DIRS.has(entry.name)) continue;
        if (entry.isSymbolicLink()) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, depth + 1);
          continue;
        }
        try {
          const stat = fs.statSync(full);
          if (stat.size > 256 * 1024) continue;
          const text = fs.readFileSync(full, 'utf-8');
          if (text.includes('\0')) continue;
          const lines = text.split(/\r?\n/);
          for (let i = 0; i < lines.length && matches.length < maxMatches; i++) {
            if (lines[i].toLowerCase().includes(q)) {
              matches.push({
                path: full,
                relativePath: path.relative(active!.path, full).replace(/\\/g, '/'),
                line: i + 1,
                preview: lines[i].trim().slice(0, 140),
              });
            }
          }
        } catch {
          // skip unreadable file
        }
      }
    }
    walk(active.path, 0);
    return matches;
  });

  registerIpcHandler(
    'haptic:connect-provider',
    async (_e, payload: { id: ProviderId; apiKey?: string; baseUrl?: string }) => {
      const { id, apiKey, baseUrl } = payload;
      if (id !== 'ollama' && !safeStorage.isEncryptionAvailable()) {
        return { ok: false, error: 'Secure OS credential storage is unavailable. Haptic will not save API keys in plaintext.', snapshot: getSnapshot() };
      }
      const targetUrl = (baseUrl || DEFAULT_BASE_URLS[id]).trim();
      const validation = await validateProvider(id, apiKey || null, targetUrl);
      const current = state.providers[id];

      if (!validation.ok) {
        current.error = validation.error;
        saveState();
        logActivity('error', 'provider', `Failed to connect ${id}`, validation.error);
        return { ok: false, error: validation.error, snapshot: getSnapshot() };
      }

      current.connected = true;
      if (id !== 'ollama' && apiKey) {
        current.encryptedKey = encryptSecret(apiKey.trim()).encryptedKey;
        current.plainFallbackKey = undefined;
      }
      current.baseUrl = targetUrl;
      current.availableModels = validation.models;
      if (!validation.models.includes(current.selectedModel)) {
        current.selectedModel = validation.models[0] || DEFAULT_MODELS[id];
      }
      current.lastValidatedAt = new Date().toISOString();
      current.error = undefined;

      saveState();
      logActivity('success', 'provider', `Connected ${id}`, `${validation.models.length} model(s) discovered`);
      return { ok: true, snapshot: getSnapshot() };
    }
  );

  registerIpcHandler('haptic:disconnect-provider', (_e, id: ProviderId) => {
    const p = state.providers[id];
    if (p) {
      p.connected = false;
      p.encryptedKey = undefined;
      p.plainFallbackKey = undefined;
      p.error = undefined;
      saveState();
      logActivity('info', 'provider', `Disconnected ${id}`);
    }
    return getSnapshot();
  });

  registerIpcHandler('haptic:select-model', (_e, payload: { id: ProviderId; model: string }) => {
    const p = state.providers[payload.id];
    if (p) {
      p.selectedModel = payload.model;
      saveState();
    }
    return getSnapshot();
  });

  registerIpcHandler('haptic:toggle-failover', (_e, enabled: boolean) => {
    state.autoFailover = Boolean(enabled);
    saveState();
    return getSnapshot();
  });

  registerIpcHandler('haptic:toggle-agent', (_e, payload: { id: string; enabled: boolean }) => {
    const ag = state.agents.find((a) => a.id === payload.id);
    if (ag) {
      ag.enabled = payload.enabled;
      saveState();
      logActivity('info', 'ai', `${ag.name} ${ag.enabled ? 'enabled' : 'disabled'}`);
    }
    return getSnapshot();
  });

  registerIpcHandler(
    'haptic:update-agent-model',
    (_e, payload: { id: string; preferredProvider?: ProviderId; preferredModel?: string }) => {
      const ag = state.agents.find((a) => a.id === payload.id);
      if (ag) {
        ag.preferredProvider = payload.preferredProvider;
        ag.preferredModel = payload.preferredModel;
        saveState();
      }
      return getSnapshot();
    }
  );

  registerIpcHandler('haptic:set-fallback-order', (_e, order: ProviderId[]) => {
    if (Array.isArray(order) && order.length > 0) {
      state.fallbackOrder = order;
      saveState();
    }
    return getSnapshot();
  });

  registerIpcHandler('haptic:set-theme', (_e, theme: 'dark' | 'light') => {
    if (mainWindow && !mainWindow.isDestroyed() && process.platform === 'win32') {
      try {
        mainWindow.setTitleBarOverlay(
          theme === 'light'
            ? { color: '#f4f5f7', symbolColor: '#424a53', height: 36 }
            : { color: '#16181d', symbolColor: '#b6becb', height: 36 }
        );
      } catch {
        // Ignore if platform does not support runtime overlay update
      }
    }
    return true;
  });

  registerIpcHandler(
    'haptic:send-chat',
    async (
      _e,
      payload: {
        projectKey: string;
        providerId: ProviderId;
        model: string;
        userMessage: string;
        mode?: 'chat' | 'agent';
      }
    ) => {
      const { projectKey, providerId, model, userMessage, mode = 'agent' } = payload;
      state.conversationsByProject ||= {};
      state.activeConversationByProject ||= {};
      const conversations = state.conversationsByProject[projectKey] || [];
      const activeConversationId = state.activeConversationByProject[projectKey];
      let conversation = conversations.find((item) => item.id === activeConversationId);
      if (!conversation) {
        const now = new Date().toISOString();
        conversation = { id: crypto.randomUUID(), title: userMessage.replace(/\s+/g, ' ').trim().slice(0, 56) || 'New chat', messages: [], createdAt: now, updatedAt: now };
        conversations.unshift(conversation);
        state.activeConversationByProject[projectKey] = conversation.id;
      }
      const history = conversation.messages;
      const userMsg: ChatMessage = { id: crypto.randomUUID(), role: 'user', content: userMessage, timestamp: new Date().toISOString() };
      history.push(userMsg);
      conversation.updatedAt = userMsg.timestamp;
      if (history.length === 1) conversation.title = userMessage.replace(/\s+/g, ' ').trim().slice(0, 56) || 'New chat';
      state.conversationsByProject[projectKey] = conversations;
      state.chatsByProject[projectKey] = history;
      saveState();

      const activeProject = state.projects.find((p) => p.id === state.activeProjectId);
      const tree = activeProject ? collectProjectTree(activeProject.path, 100) : [];
      const treeSnippet =
        tree.length > 0
          ? `\nCurrent local project structure (${tree.length} entries):\n${tree.join('\n')}\n`
          : '';
      const memItems = state.memoryByProject?.[projectKey] || [];
      const memorySnippet =
        memItems.length > 0
          ? `\nPersistent local project memory:\n${memItems.map((m) => `- [${m.category.toUpperCase()}] ${m.content}`).join('\n')}\n`
          : '';

      const agentInstructions =
        mode === 'agent' && activeProject
          ? `\nYou are in AGENT MODE. The user can approve and execute local actions directly in Haptic.\nWhen you want to create/edit a file, delete a file, or run a terminal command, emit one or more fenced blocks using the exact language tag "haptic-action" containing a single valid JSON object:\n\n\`\`\`haptic-action\n{"type":"write_file","path":"relative/path/to/file.ext","summary":"Short description","content":"full file contents here"}\n\`\`\`\n\nSupported action types:\n- "write_file": requires "path" (relative to project root), "summary", and full "content".\n- "delete_file": requires "path" (relative to project root) and "summary".\n- "run_command": requires "command" and "summary".\n\nAlways briefly explain your plan before emitting action blocks. Never claim an action has already been executed — the user must click Apply/Run to execute it.`
          : '';

      const sysPrompt = activeProject
        ? `You are Haptic, a professional local-first AI software development assistant. Active local project: "${activeProject.name}".${treeSnippet}${memorySnippet}${agentInstructions}\nKeep answers concise, clear, and accurate.`
        : `You are Haptic, a professional local-first AI software development assistant.${memorySnippet}\nKeep answers concise, clear, and accurate.`;

      const apiMessages: { role: 'user' | 'assistant' | 'system'; content: string }[] = [
        { role: 'system', content: sysPrompt },
        ...history.slice(-14).map((m) => ({
          role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
          content: m.content,
        })),
      ];

      logActivity('info', 'ai', `Sending request to ${providerId} (${model})`);
      let usedProvider: ProviderId = providerId;
      let usedModel = model;
      let failoverFrom: string | undefined;

      let result = await callProviderChat(providerId, model, apiMessages);

      // Automatic failover if enabled:
      // 1) Try alternative text models on the SAME provider (handles temporary high-demand / 503 spikes)
      // 2) Then try other connected providers in fallbackOrder
      if (!result.ok && state.autoFailover) {
        const isImageModel = (name: string) => /-image|nano-banana|imagen/i.test(name);
        const sameProviderCandidates = !isImageModel(model)
          ? (state.providers[providerId]?.availableModels || [])
              .filter((m) => m !== model && !isImageModel(m))
              .sort((a, b) => {
                const score = (n: string) =>
                  /2\.5-flash$/i.test(n)
                    ? 0
                    : /flash-latest/i.test(n)
                    ? 1
                    : /2\.5-pro$/i.test(n)
                    ? 2
                    : /pro-latest/i.test(n)
                    ? 3
                    : /flash/i.test(n)
                    ? 4
                    : 5;
                return score(a) - score(b);
              })
              .slice(0, 3)
          : [];

        for (const altModel of sameProviderCandidates) {
          logActivity(
            'warning',
            'ai',
            `Failover: ${providerId} (${model}) busy — trying ${altModel}`,
            result.error
          );
          const altRes = await callProviderChat(providerId, altModel, apiMessages);
          if (altRes.ok) {
            result = altRes;
            failoverFrom = `${providerId} (${model})`;
            usedProvider = providerId;
            usedModel = altModel;
            break;
          }
        }

        if (!result.ok) {
          const candidates = state.fallbackOrder.filter(
            (id) => id !== providerId && state.providers[id]?.connected
          );
          for (const fallbackId of candidates) {
            const fbModel = state.providers[fallbackId].selectedModel;
            logActivity(
              'warning',
              'ai',
              `Failover: ${providerId} failed — switching to ${fallbackId} (${fbModel})`,
              result.error
            );
            const fbRes = await callProviderChat(fallbackId, fbModel, apiMessages);
            if (fbRes.ok) {
              result = fbRes;
              failoverFrom = `${providerId} (${model})`;
              usedProvider = fallbackId;
              usedModel = fbModel;
              break;
            }
          }
        }
      }

      if (!result.ok) {
        logActivity('error', 'ai', `AI request failed (${providerId})`, result.error);
        const errMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `Error: ${result.error || 'Request failed.'}`,
          timestamp: new Date().toISOString(),
          providerId,
          model,
        };
        history.push(errMsg);
        conversation.updatedAt = errMsg.timestamp;
        if (state.activeConversationByProject[projectKey] === conversation.id) state.chatsByProject[projectKey] = history;
        saveState();
        return { ok: false, error: result.error, snapshot: getSnapshot() };
      }

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content:
          result.content || (result.images?.length ? 'Generated image:' : '(Empty response)'),
        images: result.images,
        timestamp: new Date().toISOString(),
        providerId: usedProvider,
        model: usedModel,
        failoverFrom,
      };
      history.push(assistantMsg);
      conversation.updatedAt = assistantMsg.timestamp;
      if (state.activeConversationByProject[projectKey] === conversation.id) state.chatsByProject[projectKey] = history;
      saveState();
      logActivity(
        'success',
        'ai',
        `Response received from ${usedProvider} (${usedModel})`,
        failoverFrom ? `Automatically switched from ${failoverFrom}` : undefined
      );
      return { ok: true, snapshot: getSnapshot() };
    }
  );

  registerIpcHandler(
    'haptic:run-command',
    async (_e, payload: { command: string }) => {
      const active = state.projects.find((p) => p.id === state.activeProjectId);
      const cwd = active ? active.path : app.getPath('home');
      const cmd = payload.command.trim();
      if (!cmd) return { ok: false, stdout: '', stderr: 'Empty command.' };

      const isDestructive = DESTRUCTIVE_PATTERNS.some((rx) => rx.test(cmd));
      if (isDestructive) {
        const options = {
          type: 'warning' as const,
          buttons: ['Cancel', 'Run command'],
          defaultId: 0,
          cancelId: 0,
          noLink: true,
          title: 'Confirm potentially destructive command',
          message: 'This command may modify or delete data.',
          detail: `Command: ${cmd}\nWorking directory: ${cwd}\nOnly continue if you understand the command and trust its source.`,
        };
        const confirmation = mainWindow && !mainWindow.isDestroyed()
          ? await dialog.showMessageBox(mainWindow, options)
          : await dialog.showMessageBox(options);
        if (confirmation.response !== 1) {
          logActivity('warning', 'security', 'Potentially destructive command was cancelled', cmd);
          return { ok: false, cancelled: true, stdout: '', stderr: 'Command cancelled by user.' };
        }
      }

      logActivity('info', 'terminal', `Running command: ${cmd}`, cwd);
      return new Promise((resolve) => {
        exec(cmd, { cwd, timeout: 30000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
          if (err) {
            logActivity('warning', 'terminal', `Command exited with error: ${cmd}`, stderr || err.message);
            resolve({ ok: false, stdout: stdout || '', stderr: stderr || err.message });
          } else {
            logActivity('success', 'terminal', `Command completed: ${cmd}`);
            resolve({ ok: true, stdout: stdout || '', stderr: stderr || '' });
          }
        });
      });
    }
  );

  // ── Phase 4: Local Git Engine ──
  registerIpcHandler('haptic:git-status', () => inspectGitStatus());

  registerIpcHandler('haptic:git-init', async () => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder.' };
    const res = await runGit(['init', '-b', 'main'], active.path);
    const fallbackRes = res.ok ? res : await runGit(['init'], active.path);
    if (fallbackRes.ok) {
      logActivity('success', 'project', `Initialized Git repository in ${active.name}`);
    }
    return {
      ok: fallbackRes.ok,
      error: fallbackRes.ok ? undefined : fallbackRes.stderr,
      status: await inspectGitStatus(),
    };
  });

  registerIpcHandler(
    'haptic:git-stage',
    async (_e, payload: { filePath?: string; all?: boolean }) => {
      const active = state.projects.find((p) => p.id === state.activeProjectId);
      if (!active) return { ok: false, error: 'No active project folder.' };
      const args = payload.all ? ['add', '-A'] : ['add', '--', payload.filePath || '.'];
      const res = await runGit(args, active.path);
      return {
        ok: res.ok,
        error: res.ok ? undefined : res.stderr,
        status: await inspectGitStatus(),
      };
    }
  );

  registerIpcHandler('haptic:git-unstage', async (_e, filePath: string) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder.' };
    const res = await runGit(['reset', 'HEAD', '--', filePath], active.path);
    return {
      ok: res.ok,
      error: res.ok ? undefined : res.stderr,
      status: await inspectGitStatus(),
    };
  });

  registerIpcHandler('haptic:git-commit', async (_e, message: string) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder.' };
    const msg = String(message || '').trim();
    if (!msg) return { ok: false, error: 'Commit message is required.' };
    const res = await runGit(['commit', '-m', msg], active.path);
    if (res.ok) {
      logActivity('success', 'project', `Committed changes: ${msg}`, active.name);
    }
    return {
      ok: res.ok,
      error: res.ok ? undefined : res.stderr || res.stdout,
      status: await inspectGitStatus(),
    };
  });

  registerIpcHandler(
    'haptic:git-diff',
    async (_e, payload: { filePath?: string; staged?: boolean }) => {
      const active = state.projects.find((p) => p.id === state.activeProjectId);
      if (!active) return { ok: false, diff: '' };
      const args = ['diff'];
      if (payload.staged) args.push('--cached');
      if (payload.filePath) args.push('--', payload.filePath);
      const res = await runGit(args, active.path);
      // For untracked files, git diff returns empty; show raw file preview as additions
      if (!res.stdout.trim() && payload.filePath && !payload.staged) {
        const full = path.resolve(active.path, payload.filePath);
        if (isInsideActiveProject(full) && fs.existsSync(full)) {
          try {
            const stat = fs.statSync(full);
            if (!stat.isDirectory() && stat.size <= 128 * 1024) {
              const content = fs.readFileSync(full, 'utf-8');
              const preview = content
                .split(/\r?\n/)
                .slice(0, 200)
                .map((l) => `+${l}`)
                .join('\n');
              return { ok: true, diff: `--- /dev/null\n+++ b/${payload.filePath}\n${preview}` };
            }
          } catch {
            // ignore
          }
        }
      }
      return { ok: res.ok, diff: res.stdout || res.stderr };
    }
  );

  registerIpcHandler(
    'haptic:git-checkout',
    async (_e, payload: { branch: string; create?: boolean }) => {
      const active = state.projects.find((p) => p.id === state.activeProjectId);
      if (!active) return { ok: false, error: 'No active project folder.' };
      const name = String(payload.branch || '').trim();
      if (!name) return { ok: false, error: 'Branch name is required.' };
      const args = payload.create ? ['checkout', '-b', name] : ['checkout', name];
      const res = await runGit(args, active.path);
      if (res.ok) {
        logActivity('info', 'project', `Switched to branch: ${name}`, active.name);
      }
      return {
        ok: res.ok,
        error: res.ok ? undefined : res.stderr,
        status: await inspectGitStatus(),
      };
    }
  );

  registerIpcHandler('haptic:git-set-remote', async (_e, remoteUrl: string) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder.' };
    const clean = String(remoteUrl || '').trim();
    if (!clean) return { ok: false, error: 'Remote URL is required.' };
    const existing = await runGit(['remote', 'get-url', 'origin'], active.path);
    const res = existing.ok
      ? await runGit(['remote', 'set-url', 'origin', clean], active.path)
      : await runGit(['remote', 'add', 'origin', clean], active.path);
    if (res.ok) {
      logActivity('success', 'project', `Linked remote origin`, clean);
    }
    return {
      ok: res.ok,
      error: res.ok ? undefined : res.stderr,
      status: await inspectGitStatus(),
    };
  });

  registerIpcHandler('haptic:git-pull', async () => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder.' };
    const remoteRes = await runGit(['remote', 'get-url', 'origin'], active.path);
    const authArgs = buildGitAuthArgs(remoteRes.ok ? remoteRes.stdout.trim() : undefined);
    const res = await runGit([...authArgs, 'pull'], active.path, undefined, 45000);
    if (res.ok) logActivity('success', 'project', `Pulled latest changes from origin`, active.name);
    else logActivity('warning', 'project', `Git pull failed`, res.stderr);
    return {
      ok: res.ok,
      output: res.stdout,
      error: res.ok ? undefined : res.stderr,
      status: await inspectGitStatus(),
    };
  });

  registerIpcHandler('haptic:git-push', async () => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder.' };
    const cur = await inspectGitStatus();
    if (!cur.remoteUrl) {
      return { ok: false, error: 'No origin remote configured. Link or create a GitHub repository first.' };
    }
    const authArgs = buildGitAuthArgs(cur.remoteUrl);
    const branchName = cur.branch && cur.branch !== 'HEAD' ? cur.branch : 'main';
    const res = await runGit(
      [...authArgs, 'push', '-u', 'origin', branchName],
      active.path,
      undefined,
      60000
    );
    if (res.ok) {
      logActivity('success', 'project', `Pushed branch "${branchName}" to origin`, active.name);
    } else {
      logActivity('error', 'project', `Git push failed`, res.stderr);
    }
    return {
      ok: res.ok,
      output: res.stdout || res.stderr,
      error: res.ok ? undefined : res.stderr,
      status: await inspectGitStatus(),
    };
  });

  // ── Phase 4: GitHub API Integration (encrypted token) ──
  registerIpcHandler('haptic:github-connect', async (_e, rawToken: string) => {
    const token = String(rawToken || '').trim();
    if (!token) {
      return { ok: false, error: 'GitHub token is required.', snapshot: getSnapshot() };
    }
    if (!safeStorage.isEncryptionAvailable()) {
      return { ok: false, error: 'Secure OS credential storage is unavailable. Haptic will not save your GitHub token in plaintext.', snapshot: getSnapshot() };
    }
    try {
      const res = await fetchJsonWithTimeout(
        'https://api.github.com/user',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'Haptic-Desktop',
          },
        },
        10000
      );
      if (!res.ok) {
        const msg = res.json?.message || `GitHub authentication failed (HTTP ${res.status}).`;
        state.github = { connected: false, error: msg };
        saveState();
        logActivity('error', 'security', 'GitHub connection failed', msg);
        return { ok: false, error: msg, snapshot: getSnapshot() };
      }

      const enc = encryptSecret(token);
      state.github = {
        connected: true,
        encryptedToken: enc.encryptedKey,
        plainFallbackToken: undefined,
        username: res.json?.login,
        name: res.json?.name || res.json?.login,
        avatarUrl: res.json?.avatar_url,
        htmlUrl: res.json?.html_url,
        error: undefined,
      };
      saveState();
      logActivity('success', 'security', `Connected GitHub account: @${res.json?.login}`);
      return { ok: true, snapshot: getSnapshot() };
    } catch (err: any) {
      const msg = err?.message || 'Network error while connecting to GitHub.';
      return { ok: false, error: msg, snapshot: getSnapshot() };
    }
  });

  registerIpcHandler('haptic:github-disconnect', () => {
    state.github = { connected: false };
    saveState();
    logActivity('info', 'security', 'Disconnected GitHub account');
    return getSnapshot();
  });

  registerIpcHandler('haptic:github-list-repos', async () => {
    const token = decryptGitHubToken();
    if (!token) return { ok: false, error: 'GitHub is not connected.', repos: [] };
    try {
      const res = await fetchJsonWithTimeout(
        'https://api.github.com/user/repos?per_page=30&sort=updated',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'Haptic-Desktop',
          },
        },
        12000
      );
      if (!res.ok) {
        return { ok: false, error: res.json?.message || `HTTP ${res.status}`, repos: [] };
      }
      const repos = Array.isArray(res.json)
        ? res.json.map((r: any) => ({
            id: r.id,
            name: r.name,
            fullName: r.full_name,
            private: Boolean(r.private),
            htmlUrl: r.html_url,
            cloneUrl: r.clone_url,
            defaultBranch: r.default_branch || 'main',
            description: r.description,
            updatedAt: r.updated_at,
          }))
        : [];
      return { ok: true, repos };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Could not load repositories.', repos: [] };
    }
  });

  registerIpcHandler(
    'haptic:github-create-repo',
    async (
      _e,
      payload: { name: string; description?: string; isPrivate?: boolean; linkOrigin?: boolean }
    ) => {
      const token = decryptGitHubToken();
      if (!token) return { ok: false, error: 'GitHub is not connected.' };
      const repoName = String(payload.name || '').trim();
      if (!repoName) return { ok: false, error: 'Repository name is required.' };
      try {
        const res = await fetchJsonWithTimeout(
          'https://api.github.com/user/repos',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/vnd.github+json',
              'Content-Type': 'application/json',
              'User-Agent': 'Haptic-Desktop',
            },
            body: JSON.stringify({
              name: repoName,
              description: payload.description || undefined,
              private: Boolean(payload.isPrivate),
            }),
          },
          15000
        );
        if (!res.ok) {
          return {
            ok: false,
            error: res.json?.errors?.[0]?.message || res.json?.message || `HTTP ${res.status}`,
          };
        }
        const cloneUrl = String(res.json?.clone_url || '');
        logActivity('success', 'project', `Created GitHub repository: ${res.json?.full_name}`);

        const active = state.projects.find((p) => p.id === state.activeProjectId);
        if (payload.linkOrigin && active && cloneUrl) {
          const check = await runGit(['rev-parse', '--is-inside-work-tree'], active.path);
          if (!check.ok || check.stdout.trim() !== 'true') {
            await runGit(['init', '-b', 'main'], active.path);
          }
          const existing = await runGit(['remote', 'get-url', 'origin'], active.path);
          if (existing.ok) await runGit(['remote', 'set-url', 'origin', cloneUrl], active.path);
          else await runGit(['remote', 'add', 'origin', cloneUrl], active.path);
          logActivity('info', 'project', `Linked origin remote to ${res.json?.full_name}`);
        }

        return {
          ok: true,
          repo: {
            id: res.json.id,
            name: res.json.name,
            fullName: res.json.full_name,
            private: Boolean(res.json.private),
            htmlUrl: res.json.html_url,
            cloneUrl,
            defaultBranch: res.json.default_branch || 'main',
            description: res.json.description,
            updatedAt: res.json.updated_at,
          },
          status: await inspectGitStatus(),
        };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Failed to create repository.' };
      }
    }
  );

  // ── Phase 5: Universal Plugin Engine & MCP IPC ──
  registerIpcHandler(
    'haptic:plugin-connect',
    (_e, payload: { id: string; values: Record<string, string> }) => {
      const { id, values } = payload;
      const credentialValues = Object.values(values || {}).some((v) => String(v || '').trim());
      if (credentialValues && !safeStorage.isEncryptionAvailable()) {
        return { ok: false, error: 'Secure OS credential storage is unavailable. Haptic will not save plugin credentials in plaintext.', snapshot: getSnapshot() };
      }
      const secrets: Record<string, { encrypted?: string; plain?: string }> = {};
      for (const [k, v] of Object.entries(values || {})) {
        const trimmed = String(v || '').trim();
        if (!trimmed) continue;
        const enc = encryptSecret(trimmed);
        secrets[k] = { encrypted: enc.encryptedKey };
      }
      if (!state.plugins) state.plugins = {};
      state.plugins[id] = { id, connected: true, secrets, error: undefined };
      saveState();
      logActivity('success', 'security', `Connected plugin: ${id}`, `${Object.keys(secrets).length} credential field(s) stored securely`);
      return getSnapshot();
    }
  );

  registerIpcHandler('haptic:plugin-disconnect', (_e, id: string) => {
    stopMcpSession(id);
    if (state.plugins && state.plugins[id]) {
      delete state.plugins[id];
      saveState();
      logActivity('info', 'security', `Disconnected plugin: ${id}`);
    }
    return getSnapshot();
  });

  registerIpcHandler('haptic:plugin-add-custom', (_e, manifest: StoredCustomPlugin) => {
    const cleanId = String(manifest.name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `custom-${Date.now()}`;
    const entry: StoredCustomPlugin = {
      id: cleanId,
      name: String(manifest.name || cleanId).trim(),
      category: 'Custom',
      description: String(manifest.description || 'Custom MCP server plugin.').trim(),
      portalUrl: manifest.portalUrl ? String(manifest.portalUrl).trim() : undefined,
      portalLabel: manifest.portalUrl ? 'Open Portal' : undefined,
      fields: Array.isArray(manifest.fields) ? manifest.fields : [],
      mcp: manifest.mcp?.command
        ? {
            command: String(manifest.mcp.command).trim(),
            args: Array.isArray(manifest.mcp.args)
              ? manifest.mcp.args.map((a) => String(a))
              : [],
          }
        : undefined,
      custom: true,
    };
    if (!state.customPlugins) state.customPlugins = [];
    state.customPlugins = [entry, ...state.customPlugins.filter((p) => p.id !== entry.id)];
    saveState();
    logActivity('success', 'provider', `Added custom plugin: ${entry.name}`);
    return getSnapshot();
  });

  registerIpcHandler('haptic:plugin-remove-custom', (_e, id: string) => {
    stopMcpSession(id);
    state.customPlugins = (state.customPlugins || []).filter((p) => p.id !== id);
    if (state.plugins?.[id]) delete state.plugins[id];
    saveState();
    logActivity('info', 'provider', `Removed custom plugin: ${id}`);
    return getSnapshot();
  });

  registerIpcHandler(
    'haptic:mcp-start',
    async (_e, payload: { id: string; command: string; args: string[] }) => {
      const res = await startMcpSession(payload.id, payload.command, payload.args);
      if (state.plugins?.[payload.id]) {
        state.plugins[payload.id].error = res.ok ? undefined : res.error;
        saveState();
      }
      return { ...res, snapshot: getSnapshot() };
    }
  );

  registerIpcHandler('haptic:mcp-stop', (_e, id: string) => {
    stopMcpSession(id);
    logActivity('info', 'provider', `Stopped MCP server: ${id}`);
    return getSnapshot();
  });

  registerIpcHandler(
    'haptic:mcp-call-tool',
    async (_e, payload: { id: string; toolName: string; args?: Record<string, any> }) => {
      const sess = mcpSessions.get(payload.id);
      if (!sess) return { ok: false, error: 'MCP server is not running for this plugin.' };
      try {
        const result = await sendMcpRpc(sess, 'tools/call', {
          name: payload.toolName,
          arguments: payload.args || {},
        });
        return { ok: true, result };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'MCP tool call failed.' };
      }
    }
  );

  // ── Phase 6: Local Project Memory ──
  registerIpcHandler('haptic:memory-list', (_e, projectKey: string) => {
    return state.memoryByProject?.[projectKey || 'global'] || [];
  });

  registerIpcHandler(
    'haptic:memory-add',
    (
      _e,
      payload: {
        projectKey: string;
        category: 'goal' | 'architecture' | 'decision' | 'convention';
        content: string;
      }
    ) => {
      const key = payload.projectKey || 'global';
      const content = String(payload.content || '').trim();
      if (!content) return state.memoryByProject?.[key] || [];
      if (!state.memoryByProject) state.memoryByProject = {};
      const item: StoredMemoryItem = {
        id: crypto.randomUUID(),
        category: payload.category || 'decision',
        content,
        createdAt: new Date().toISOString(),
      };
      state.memoryByProject[key] = [item, ...(state.memoryByProject[key] || [])].slice(0, 100);
      saveState();
      logActivity('info', 'project', `Saved project memory (${item.category})`, content.slice(0, 80));
      return state.memoryByProject[key];
    }
  );

  registerIpcHandler(
    'haptic:memory-delete',
    (_e, payload: { projectKey: string; id: string }) => {
      const key = payload.projectKey || 'global';
      if (!state.memoryByProject?.[key]) return [];
      state.memoryByProject[key] = state.memoryByProject[key].filter((m) => m.id !== payload.id);
      saveState();
      return state.memoryByProject[key];
    }
  );

  // ── Phase 6: Git Worktree Isolation (for parallel agents) ──
  registerIpcHandler('haptic:worktree-list', async () => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, worktrees: [] };
    const res = await runGit(['worktree', 'list', '--porcelain'], active.path);
    if (!res.ok) return { ok: false, worktrees: [], error: res.stderr };

    const items: { agentId: string; branch: string; path: string; head?: string }[] = [];
    let curPath = '';
    let curHead = '';
    let curBranch = '';

    const flush = () => {
      if (curPath && curPath.replace(/\\/g, '/').includes('.haptic/worktrees/')) {
        const parts = curPath.replace(/\\/g, '/').split('.haptic/worktrees/');
        items.push({
          agentId: parts[1] || path.basename(curPath),
          branch: curBranch.replace(/^refs\/heads\//, '') || 'detached',
          path: curPath,
          head: curHead.slice(0, 7),
        });
      }
      curPath = '';
      curHead = '';
      curBranch = '';
    };

    for (const line of res.stdout.split(/\r?\n/)) {
      if (!line.trim()) {
        flush();
        continue;
      }
      if (line.startsWith('worktree ')) curPath = line.slice(9).trim();
      else if (line.startsWith('HEAD ')) curHead = line.slice(5).trim();
      else if (line.startsWith('branch ')) curBranch = line.slice(7).trim();
    }
    flush();
    return { ok: true, worktrees: items };
  });

  registerIpcHandler('haptic:worktree-create', async (_e, agentId: string) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder open.' };
    const check = await runGit(['rev-parse', '--is-inside-work-tree'], active.path);
    if (!check.ok || check.stdout.trim() !== 'true') {
      return { ok: false, error: 'Initialize a Git repository first in Source Control.' };
    }
    const safeId = String(agentId || 'agent').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const wtDir = path.join(active.path, '.haptic', 'worktrees', safeId);
    const branch = `haptic/${safeId}`;
    fs.mkdirSync(path.dirname(wtDir), { recursive: true });

    let res = await runGit(['worktree', 'add', '-b', branch, wtDir], active.path);
    if (!res.ok) {
      // Branch might already exist — attach to existing branch
      res = await runGit(['worktree', 'add', wtDir, branch], active.path);
    }
    if (!res.ok) {
      return { ok: false, error: res.stderr || 'Failed to create worktree. Make sure the repo has at least one commit.' };
    }
    logActivity('success', 'project', `Created isolated worktree for ${safeId}`, branch);
    return { ok: true, path: wtDir, branch };
  });

  registerIpcHandler('haptic:worktree-remove', async (_e, wtPath: string) => {
    const active = state.projects.find((p) => p.id === state.activeProjectId);
    if (!active) return { ok: false, error: 'No active project folder open.' };
    if (!isInsideActiveProject(wtPath)) {
      return { ok: false, error: 'Access denied: worktree path outside active project.' };
    }
    const res = await runGit(['worktree', 'remove', '--force', wtPath], active.path);
    if (res.ok) logActivity('info', 'project', `Removed worktree`, path.basename(wtPath));
    return { ok: res.ok, error: res.ok ? undefined : res.stderr };
  });

  // ── Phase 6: Multi-Agent Pipeline Step Runner (with automatic failover) ──
  registerIpcHandler(
    'haptic:orchestrator-run-step',
    async (
      _e,
      payload: {
        agentId: string;
        goal: string;
        previousContext: string;
        projectKey: string;
        fallbackProviderId?: ProviderId;
      }
    ) => {
      const agent = state.agents.find((a) => a.id === payload.agentId);
      if (!agent) return { ok: false, error: `Unknown agent: ${payload.agentId}` };

      // Resolve best connected provider: agent preference -> fallback -> first in fallbackOrder
      let targetProvider: ProviderId | undefined;
      if (agent.preferredProvider && state.providers[agent.preferredProvider]?.connected) {
        targetProvider = agent.preferredProvider;
      } else if (payload.fallbackProviderId && state.providers[payload.fallbackProviderId]?.connected) {
        targetProvider = payload.fallbackProviderId;
      } else {
        targetProvider = state.fallbackOrder.find((id) => state.providers[id]?.connected);
      }

      if (!targetProvider) {
        return { ok: false, error: 'No AI provider is connected. Configure one in Providers first.' };
      }

      const activeProject = state.projects.find((p) => p.id === state.activeProjectId);
      const tree = activeProject ? collectProjectTree(activeProject.path, 80) : [];
      const memItems = state.memoryByProject?.[payload.projectKey || 'global'] || [];

      const sysPrompt = [
        `You are the ${agent.name} inside Haptic's multi-agent development pipeline.`,
        `Responsibility: ${agent.description}`,
        activeProject ? `Active project: "${activeProject.name}".` : '',
        tree.length ? `Project files:\n${tree.join('\n')}` : '',
        memItems.length
          ? `Project memory:\n${memItems.map((m) => `- [${m.category.toUpperCase()}] ${m.content}`).join('\n')}`
          : '',
        'Produce a concise, concrete, actionable handoff for the next agent in the pipeline.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const userPrompt = payload.previousContext
        ? `Goal: ${payload.goal}\n\nPrevious agent outputs:\n${payload.previousContext}\n\nNow execute your role (${agent.name}).`
        : `Goal: ${payload.goal}\n\nExecute your role (${agent.name}).`;

      let usedProvider = targetProvider;
      let usedModel = state.providers[targetProvider].selectedModel;
      let failoverFrom: string | undefined;

      logActivity('info', 'ai', `Pipeline: ${agent.name} running on ${usedProvider} (${usedModel})`);
      let result = await callProviderChat(usedProvider, usedModel, [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: userPrompt },
      ]);

      if (!result.ok && state.autoFailover) {
        const candidates = state.fallbackOrder.filter(
          (id) => id !== targetProvider && state.providers[id]?.connected
        );
        for (const fbId of candidates) {
          const fbModel = state.providers[fbId].selectedModel;
          const fbRes = await callProviderChat(fbId, fbModel, [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: userPrompt },
          ]);
          if (fbRes.ok) {
            result = fbRes;
            failoverFrom = `${targetProvider} (${usedModel})`;
            usedProvider = fbId;
            usedModel = fbModel;
            logActivity('warning', 'ai', `Pipeline failover: ${agent.name} switched to ${fbId} (${fbModel})`);
            break;
          }
        }
      }

      if (!result.ok) {
        logActivity('error', 'ai', `Pipeline: ${agent.name} failed`, result.error);
        return { ok: false, error: result.error || 'Step failed.' };
      }

      logActivity('success', 'ai', `Pipeline: ${agent.name} completed on ${usedProvider} (${usedModel})`);
      return {
        ok: true,
        output: result.content || '',
        providerId: usedProvider,
        model: usedModel,
        failoverFrom,
      };
    }
  );

  registerIpcHandler('haptic:chat-new', (_e, projectKey: string) => {
    const key = String(projectKey || 'global');
    state.conversationsByProject ||= {};
    state.activeConversationByProject ||= {};
    const now = new Date().toISOString();
    const conversation: StoredConversation = {
      id: crypto.randomUUID(), title: 'New chat', messages: [], createdAt: now, updatedAt: now,
    };
    state.conversationsByProject[key] = [conversation, ...(state.conversationsByProject[key] || [])];
    state.activeConversationByProject[key] = conversation.id;
    state.chatsByProject[key] = [];
    saveState();
    return getSnapshot();
  });

  registerIpcHandler('haptic:chat-select', (_e, payload: { projectKey: string; conversationId: string }) => {
    const key = String(payload?.projectKey || 'global');
    const conversation = (state.conversationsByProject?.[key] || []).find((item) => item.id === payload?.conversationId);
    if (!conversation) return getSnapshot();
    state.activeConversationByProject[key] = conversation.id;
    state.chatsByProject[key] = conversation.messages;
    saveState();
    return getSnapshot();
  });

  registerIpcHandler('haptic:chat-rename', (_e, payload: { projectKey: string; conversationId: string; title: string }) => {
    const list = state.conversationsByProject?.[String(payload?.projectKey || 'global')] || [];
    const conversation = list.find((item) => item.id === payload?.conversationId);
    if (conversation) {
      const title = String(payload.title || '').trim().slice(0, 80);
      if (title) conversation.title = title;
      conversation.updatedAt = new Date().toISOString();
      saveState();
    }
    return getSnapshot();
  });

  registerIpcHandler('haptic:chat-delete', (_e, payload: { projectKey: string; conversationId: string }) => {
    const key = String(payload?.projectKey || 'global');
    const list = state.conversationsByProject?.[key] || [];
    state.conversationsByProject[key] = list.filter((item) => item.id !== payload?.conversationId);
    if (state.activeConversationByProject?.[key] === payload?.conversationId) {
      const next = state.conversationsByProject[key][0];
      if (next) {
        state.activeConversationByProject[key] = next.id;
        state.chatsByProject[key] = next.messages;
      } else {
        delete state.activeConversationByProject[key];
        state.chatsByProject[key] = [];
      }
    }
    saveState();
    return getSnapshot();
  });

  // ── Phase 7: Safe Supabase Cloud Auth & Metadata Sync ──
  const getCloudSecret = (enc?: string): string | null => {
    try {
      if (enc && safeStorage.isEncryptionAvailable()) return safeStorage.decryptString(Buffer.from(enc, 'base64'));
      return null;
    } catch { return null; }
  };

  const saveCloudTokenPair = (accessToken: string, refreshToken: string, user: any) => {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('Secure OS credential storage is unavailable. Haptic cannot safely save your account session on this device.');
    }
    authSession = {
      encryptedAccessToken: safeStorage.encryptString(accessToken).toString('base64'),
      encryptedRefreshToken: safeStorage.encryptString(refreshToken).toString('base64'),
      userId: user?.id || authSession?.userId || '',
      userEmail: user?.email || authSession?.userEmail,
    };
    saveAuthSession(authSession);
    state.cloud = { ...state.cloud, userId: authSession.userId, userEmail: authSession.userEmail, error: undefined };
    saveState();
  };

  const cloudUrl = HAPTIC_SUPABASE_URL;
  const cloudKey = HAPTIC_SUPABASE_PUBLISHABLE_KEY;

  registerIpcHandler(
    'haptic:cloud-auth',
    async (_e, payload: { mode: 'signin' | 'signup'; email: string; password: string }) => {
      const email = String(payload.email || '').trim().toLowerCase();
      const password = String(payload.password || '');
      if (!email || !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Enter a valid email address.', snapshot: getSnapshot() };
      if (payload.mode === 'signup' && password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.', snapshot: getSnapshot() };
      if (!password) return { ok: false, error: 'Enter your password.', snapshot: getSnapshot() };
      if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'Secure OS credential storage is unavailable. Haptic cannot safely store your account session on this device.', snapshot: getSnapshot() };
      try {
        const endpoint = payload.mode === 'signup'
          ? `${cloudUrl}/auth/v1/signup`
          : `${cloudUrl}/auth/v1/token?grant_type=password`;
        const res = await fetchJsonWithTimeout(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: cloudKey },
          body: JSON.stringify({ email, password }),
        }, 20000);
        if (!res.ok) {
          const msg = res.json?.msg || res.json?.error_description || res.json?.message || `Authentication failed (HTTP ${res.status}).`;
          return { ok: false, error: msg, snapshot: getSnapshot() };
        }
        const accessToken = res.json?.access_token;
        const refreshToken = res.json?.refresh_token;
        const user = res.json?.user;
        if (accessToken && refreshToken && user?.id) {
          saveCloudTokenPair(accessToken, refreshToken, user);
          logActivity('success', 'security', `Signed in to Haptic: ${user.email || email}`);
          return { ok: true, snapshot: getSnapshot() };
        }
        return {
          ok: true,
          message: 'Account created. Check your email to verify your address, then sign in to Haptic.',
          snapshot: getSnapshot(),
        };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Network error while contacting Haptic Cloud.', snapshot: getSnapshot() };
      }
    }
  );

  registerIpcHandler('haptic:cloud-signout', async () => {
    const accessToken = getCloudSecret(authSession?.encryptedAccessToken);
    if (accessToken) {
      try {
        await fetchJsonWithTimeout(`${cloudUrl}/auth/v1/logout`, {
          method: 'POST',
          headers: { apikey: cloudKey, Authorization: `Bearer ${accessToken}` },
        }, 10000);
      } catch { /* Local sign-out must still complete while offline. */ }
    }
    authSession = null;
    saveAuthSession(null);
    state.cloud = { supabaseUrl: cloudUrl, plainAnonKey: cloudKey };
    saveState();
    logActivity('info', 'security', 'Signed out from Haptic account');
    return getSnapshot();
  });

  // Account session maintenance only. Haptic never uploads local projects, chats,
  // source files, provider credentials, or settings to the account backend.
  registerIpcHandler('haptic:cloud-sync', async () => {
    const refreshToken = getCloudSecret(authSession?.encryptedRefreshToken);
    if (!refreshToken || !authSession?.userId) {
      return { ok: false, error: 'Sign in to your Haptic account first.', snapshot: getSnapshot() };
    }
    try {
      const refreshed = await fetchJsonWithTimeout(`${cloudUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: cloudKey },
        body: JSON.stringify({ refresh_token: refreshToken }),
      }, 15000);
      if (!refreshed.ok || !refreshed.json?.access_token || !refreshed.json?.refresh_token) {
        throw new Error(refreshed.json?.msg || refreshed.json?.error_description || 'Your session expired. Please sign in again.');
      }
      saveCloudTokenPair(refreshed.json.access_token, refreshed.json.refresh_token, refreshed.json.user);
      state.cloud.lastSyncedAt = new Date().toISOString();
      state.cloud.error = undefined;
      saveState();
      logActivity('success', 'security', 'Haptic account session refreshed', 'Local projects, chats, provider keys and settings were not uploaded.');
      return { ok: true, snapshot: getSnapshot() };
    } catch (err: any) {
      const msg = err?.message || 'Could not refresh Haptic account session.';
      state.cloud.error = msg;
      saveState();
      logActivity('error', 'security', 'Haptic account session refresh failed', msg);
      return { ok: false, error: msg, snapshot: getSnapshot() };
    }
  });
}

function createWindow(): void {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#121417',
    title: 'Haptic',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#16181d',
      symbolColor: '#b6becb',
      height: 36,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const productionEntry = pathToFileURL(path.join(__dirname, '..', 'dist', 'index.html')).href;
  const isTrustedNavigation = (url: string) => {
    try {
      if (devServerUrl) return new URL(url).origin === new URL(devServerUrl).origin;
      return url.split('#')[0] === productionEntry;
    } catch {
      return false;
    }
  };
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isTrustedNavigation(url)) event.preventDefault();
  });
  mainWindow.webContents.on('will-redirect', (event, url) => {
    if (!isTrustedNavigation(url)) event.preventDefault();
  });

  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  state = loadState();
  authSession = loadAuthSession();
  // Persist removal of legacy token fields after the one-time migration above.
  saveState();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  for (const id of Array.from(mcpSessions.keys())) {
    stopMcpSession(id);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
