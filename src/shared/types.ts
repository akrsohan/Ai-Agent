export type ProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'deepseek'
  | 'xai'
  | 'openrouter'
  | 'mistral'
  | 'ollama';

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  description: string;
  authType: 'apiKey' | 'local';
  apiKeyUrl?: string;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  color: string;
  hint: string;
}

export const PROVIDERS: ProviderDefinition[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    description: 'Fast, long-context models from Google AI Studio.',
    authType: 'apiKey',
    apiKeyUrl: 'https://aistudio.google.com/api-keys',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    color: '#4285F4',
    hint: 'If you have multiple Google accounts, use "Copy Page Link" and open it in the right browser profile.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    description: 'GPT and reasoning models via OpenAI API.',
    authType: 'apiKey',
    apiKeyUrl: 'https://platform.openai.com/api-keys',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1', 'o3-mini'],
    color: '#10A37F',
    hint: 'Sign in to OpenAI Platform, create a secret API key, and paste it here.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    description: 'Strong coding and review models via Claude API.',
    authType: 'apiKey',
    apiKeyUrl: 'https://console.anthropic.com/',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-7-sonnet-20250219',
    suggestedModels: [
      'claude-3-7-sonnet-20250219',
      'claude-3-5-sonnet-20241022',
      'claude-3-5-haiku-20241022',
    ],
    color: '#D97757',
    hint: 'Open Claude Console → API Keys → Create Key. Consumer Claude Pro OAuth cannot be used in third-party apps.',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    description: 'Cost-effective coding and reasoning models.',
    authType: 'apiKey',
    apiKeyUrl: 'https://platform.deepseek.com/api_keys',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    color: '#4F6DF5',
    hint: 'Sign in to DeepSeek Platform and create an API key.',
  },
  {
    id: 'xai',
    name: 'xAI Grok',
    description: 'Grok models via xAI Console API.',
    authType: 'apiKey',
    apiKeyUrl: 'https://console.x.ai',
    defaultBaseUrl: 'https://api.x.ai/v1',
    defaultModel: 'grok-2-latest',
    suggestedModels: ['grok-2-latest', 'grok-beta'],
    color: '#94A3B8',
    hint: 'Create an API key inside xAI Console.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    description: 'One API key for hundreds of models & free tiers.',
    authType: 'apiKey',
    apiKeyUrl: 'https://openrouter.ai/keys',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'deepseek/deepseek-chat-v3-0324:free',
    suggestedModels: [
      'deepseek/deepseek-chat-v3-0324:free',
      'google/gemini-2.0-flash-exp:free',
      'anthropic/claude-3.5-sonnet',
      'openai/gpt-4o-mini',
    ],
    color: '#8B5CF6',
    hint: 'Great for beginners: one key gives access to many free and paid models.',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    description: 'Fast European coding and chat models.',
    authType: 'apiKey',
    apiKeyUrl: 'https://console.mistral.ai/api-keys',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'codestral-latest',
    suggestedModels: ['codestral-latest', 'mistral-small-latest', 'mistral-large-latest'],
    color: '#F97316',
    hint: 'Create an API key inside Mistral Console.',
  },
  {
    id: 'ollama',
    name: 'Ollama (Local AI)',
    description: 'Run AI models offline on your own computer for free.',
    authType: 'local',
    defaultBaseUrl: 'http://localhost:11434',
    defaultModel: 'qwen2.5-coder:7b',
    suggestedModels: ['qwen2.5-coder:7b', 'llama3.2:3b', 'deepseek-r1:7b'],
    color: '#22C55E',
    hint: 'No API key required. Start Ollama locally to auto-detect installed models.',
  },
];

export interface ConnectedProviderStatus {
  id: ProviderId;
  connected: boolean;
  authType: 'apiKey' | 'local';
  maskedKey?: string;
  baseUrl: string;
  selectedModel: string;
  availableModels: string[];
  lastValidatedAt?: string;
  error?: string;
}

export interface ProjectInfo {
  id: string;
  name: string;
  path: string;
  lastOpenedAt: string;
}

export interface FileEntry {
  name: string;
  path: string;
  relativePath: string;
  isDirectory: boolean;
  size?: number;
}

export interface ChatImage {
  mimeType: string;
  data: string; // base64
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  images?: ChatImage[];
  timestamp: string;
  providerId?: ProviderId;
  model?: string;
  failoverFrom?: string;
}

export interface ChatConversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export type AgentActionType = 'write_file' | 'delete_file' | 'run_command';

export interface AgentAction {
  id: string;
  type: AgentActionType;
  path?: string;
  content?: string;
  command?: string;
  summary?: string;
}

export type AgentActionStatus = 'pending' | 'running' | 'applied' | 'rejected' | 'error';

export interface AgentActionResult {
  status: AgentActionStatus;
  output?: string;
  error?: string;
}

export interface SearchMatch {
  path: string;
  relativePath: string;
  line: number;
  preview: string;
}

export interface GitHubStatus {
  connected: boolean;
  username?: string;
  name?: string;
  avatarUrl?: string;
  htmlUrl?: string;
  error?: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  private: boolean;
  htmlUrl: string;
  cloneUrl: string;
  defaultBranch: string;
  description?: string | null;
  updatedAt: string;
}

export interface GitFileChange {
  path: string;
  status: string; // M, A, D, ??, R, etc.
  staged: boolean;
}

export interface GitCommit {
  hash: string;
  shortHash: string;
  message: string;
  author: string;
  date: string;
}

export interface GitStatusSnapshot {
  gitInstalled: boolean;
  hasProject: boolean;
  isRepo: boolean;
  branch: string;
  branches: string[];
  remoteUrl?: string;
  ahead: number;
  behind: number;
  changes: GitFileChange[];
  commits: GitCommit[];
  error?: string;
}

export type PluginCategory =
  | 'Databases'
  | 'Deployment'
  | 'Productivity'
  | 'Design'
  | 'DevOps'
  | 'Monitoring'
  | 'AI & Search'
  | 'Custom';

export interface PluginCredentialField {
  key: string; // e.g. env var name like SUPABASE_ACCESS_TOKEN
  label: string;
  placeholder?: string;
  secret?: boolean;
  required?: boolean;
}

export interface PluginMcpConfig {
  command: string; // e.g. "npx"
  args: string[]; // e.g. ["-y", "@supabase/mcp-server-supabase@latest"]
}

export interface PluginManifest {
  id: string;
  name: string;
  category: PluginCategory;
  description: string;
  portalUrl?: string;
  portalLabel?: string;
  fields: PluginCredentialField[];
  mcp?: PluginMcpConfig;
  custom?: boolean;
}

export interface McpToolInfo {
  name: string;
  description?: string;
}

export interface PluginRuntimeStatus {
  id: string;
  connected: boolean;
  mcpRunning: boolean;
  tools: McpToolInfo[];
  savedKeys: string[];
  error?: string;
}

export type MemoryCategory = 'goal' | 'architecture' | 'decision' | 'convention';

export interface ProjectMemoryItem {
  id: string;
  category: MemoryCategory;
  content: string;
  createdAt: string;
}

export interface AgentWorktree {
  agentId: string;
  branch: string;
  path: string;
  head?: string;
}

export interface PipelineStepResult {
  agentId: string;
  agentName: string;
  status: 'pending' | 'running' | 'completed' | 'error';
  providerId?: ProviderId;
  model?: string;
  failoverFrom?: string;
  output?: string;
  error?: string;
}

export interface CloudStatus {
  configured: boolean;
  supabaseUrl?: string;
  signedIn: boolean;
  userEmail?: string;
  userId?: string;
  lastSyncedAt?: string;
  error?: string;
}

export interface ActivityEvent {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  category: 'project' | 'provider' | 'ai' | 'terminal' | 'file' | 'security';
  message: string;
  detail?: string;
  timestamp: string;
}

export interface AgentRole {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  preferredProvider?: ProviderId;
  preferredModel?: string;
}

export interface AppDataSnapshot {
  projects: ProjectInfo[];
  activeProjectId: string | null;
  providers: ConnectedProviderStatus[];
  chatsByProject: Record<string, ChatMessage[]>;
  conversationsByProject: Record<string, ChatConversation[]>;
  activeConversationByProject: Record<string, string>;
  activities: ActivityEvent[];
  agents: AgentRole[];
  autoFailover: boolean;
  fallbackOrder: ProviderId[];
  safeStorageAvailable: boolean;
  github: GitHubStatus;
  pluginStatuses: PluginRuntimeStatus[];
  customPlugins: PluginManifest[];
  cloud: CloudStatus;
}
