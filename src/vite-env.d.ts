/// <reference types="vite/client" />
import type {
  ActivityEvent,
  ChatConversation,
  AgentWorktree,
  AppDataSnapshot,
  FileEntry,
  GitHubRepo,
  GitStatusSnapshot,
  McpToolInfo,
  MemoryCategory,
  PluginManifest,
  ProjectMemoryItem,
  ProviderId,
  SearchMatch,
} from './shared/types';

declare global {
  interface Window {
    haptic: {
      getState: () => Promise<AppDataSnapshot>;
      openExternal: (url: string) => Promise<boolean>;
      copyText: (text: string) => Promise<boolean>;
      saveImage: (payload: {
        data: string;
        mimeType: string;
        suggestedName?: string;
      }) => Promise<{ ok: boolean; path?: string; canceled?: boolean; error?: string }>;
      pickProjectFolder: () => Promise<AppDataSnapshot | null>;
      setActiveProject: (projectId: string) => Promise<AppDataSnapshot>;
      listFiles: (dirPath?: string) => Promise<FileEntry[]>;
      readFile: (filePath: string) => Promise<{ ok: boolean; content?: string; error?: string }>;
      getProjectTree: () => Promise<string[]>;
      writeFile: (payload: { relativePath: string; content: string }) => Promise<{
        ok: boolean;
        path?: string;
        relativePath?: string;
        name?: string;
        existed?: boolean;
        error?: string;
      }>;
      deleteFile: (payload: { relativePath: string }) => Promise<{
        ok: boolean;
        path?: string;
        relativePath?: string;
        error?: string;
      }>;
      searchProject: (query: string) => Promise<SearchMatch[]>;
      connectProvider: (payload: {
        id: ProviderId;
        apiKey?: string;
        baseUrl?: string;
      }) => Promise<{ ok: boolean; error?: string; snapshot: AppDataSnapshot }>;
      disconnectProvider: (id: ProviderId) => Promise<AppDataSnapshot>;
      selectModel: (payload: { id: ProviderId; model: string }) => Promise<AppDataSnapshot>;
      toggleFailover: (enabled: boolean) => Promise<AppDataSnapshot>;
      toggleAgent: (payload: { id: string; enabled: boolean }) => Promise<AppDataSnapshot>;
      updateAgentModel: (payload: {
        id: string;
        preferredProvider?: ProviderId;
        preferredModel?: string;
      }) => Promise<AppDataSnapshot>;
      setFallbackOrder: (order: ProviderId[]) => Promise<AppDataSnapshot>;
      setTheme: (theme: 'dark' | 'light') => Promise<boolean>;
      chatNew: (projectKey: string) => Promise<AppDataSnapshot>;
      chatSelect: (payload: { projectKey: string; conversationId: string }) => Promise<AppDataSnapshot>;
      chatRename: (payload: { projectKey: string; conversationId: string; title: string }) => Promise<AppDataSnapshot>;
      chatDelete: (payload: { projectKey: string; conversationId: string }) => Promise<AppDataSnapshot>;
      sendChat: (payload: {
        projectKey: string;
        providerId: ProviderId;
        model: string;
        userMessage: string;
        mode?: 'chat' | 'agent';
      }) => Promise<{ ok: boolean; error?: string; snapshot: AppDataSnapshot }>;
      runCommand: (payload: { command: string }) => Promise<{
        ok: boolean;
        cancelled?: boolean;
        stdout: string;
        stderr: string;
      }>;
      gitStatus: () => Promise<GitStatusSnapshot>;
      gitInit: () => Promise<{ ok: boolean; error?: string; status: GitStatusSnapshot }>;
      gitStage: (payload: { filePath?: string; all?: boolean }) => Promise<{
        ok: boolean;
        error?: string;
        status: GitStatusSnapshot;
      }>;
      gitUnstage: (filePath: string) => Promise<{
        ok: boolean;
        error?: string;
        status: GitStatusSnapshot;
      }>;
      gitCommit: (message: string) => Promise<{
        ok: boolean;
        error?: string;
        status: GitStatusSnapshot;
      }>;
      gitDiff: (payload: { filePath?: string; staged?: boolean }) => Promise<{
        ok: boolean;
        diff: string;
      }>;
      gitCheckout: (payload: { branch: string; create?: boolean }) => Promise<{
        ok: boolean;
        error?: string;
        status: GitStatusSnapshot;
      }>;
      gitSetRemote: (remoteUrl: string) => Promise<{
        ok: boolean;
        error?: string;
        status: GitStatusSnapshot;
      }>;
      gitPull: () => Promise<{
        ok: boolean;
        output?: string;
        error?: string;
        status: GitStatusSnapshot;
      }>;
      gitPush: () => Promise<{
        ok: boolean;
        output?: string;
        error?: string;
        status: GitStatusSnapshot;
      }>;
      githubConnect: (token: string) => Promise<{
        ok: boolean;
        error?: string;
        snapshot: AppDataSnapshot;
      }>;
      githubDisconnect: () => Promise<AppDataSnapshot>;
      githubListRepos: () => Promise<{ ok: boolean; error?: string; repos: GitHubRepo[] }>;
      githubCreateRepo: (payload: {
        name: string;
        description?: string;
        isPrivate?: boolean;
        linkOrigin?: boolean;
      }) => Promise<{
        ok: boolean;
        error?: string;
        repo?: GitHubRepo;
        status?: GitStatusSnapshot;
      }>;
      pluginConnect: (payload: {
        id: string;
        values: Record<string, string>;
      }) => Promise<AppDataSnapshot>;
      pluginDisconnect: (id: string) => Promise<AppDataSnapshot>;
      pluginAddCustom: (manifest: Omit<PluginManifest, 'id' | 'custom'>) => Promise<AppDataSnapshot>;
      pluginRemoveCustom: (id: string) => Promise<AppDataSnapshot>;
      mcpStart: (payload: { id: string; command: string; args: string[] }) => Promise<{
        ok: boolean;
        tools: McpToolInfo[];
        error?: string;
        snapshot: AppDataSnapshot;
      }>;
      mcpStop: (id: string) => Promise<AppDataSnapshot>;
      mcpCallTool: (payload: {
        id: string;
        toolName: string;
        args?: Record<string, any>;
      }) => Promise<{ ok: boolean; result?: any; error?: string }>;
      memoryList: (projectKey: string) => Promise<ProjectMemoryItem[]>;
      memoryAdd: (payload: {
        projectKey: string;
        category: MemoryCategory;
        content: string;
      }) => Promise<ProjectMemoryItem[]>;
      memoryDelete: (payload: {
        projectKey: string;
        id: string;
      }) => Promise<ProjectMemoryItem[]>;
      worktreeList: () => Promise<{
        ok: boolean;
        worktrees: AgentWorktree[];
        error?: string;
      }>;
      worktreeCreate: (agentId: string) => Promise<{
        ok: boolean;
        path?: string;
        branch?: string;
        error?: string;
      }>;
      worktreeRemove: (wtPath: string) => Promise<{ ok: boolean; error?: string }>;
      orchestratorRunStep: (payload: {
        agentId: string;
        goal: string;
        previousContext: string;
        projectKey: string;
        fallbackProviderId?: ProviderId;
      }) => Promise<{
        ok: boolean;
        output?: string;
        providerId?: ProviderId;
        model?: string;
        failoverFrom?: string;
        error?: string;
      }>;
      cloudAuth: (payload: {
        mode: 'signin' | 'signup';
        email: string;
        password: string;
      }) => Promise<{ ok: boolean; error?: string; message?: string; snapshot: AppDataSnapshot }>;
      cloudSignout: () => Promise<AppDataSnapshot>;
      cloudSync: () => Promise<{ ok: boolean; error?: string; snapshot: AppDataSnapshot }>;
      onActivity: (cb: (event: ActivityEvent) => void) => () => void;
    };
  }
}

export {};
