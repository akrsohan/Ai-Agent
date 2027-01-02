import { contextBridge, ipcRenderer } from 'electron';

const hapticApi = {
  getState: () => ipcRenderer.invoke('haptic:get-state'),
  openExternal: (url: string) => ipcRenderer.invoke('haptic:open-external', url),
  copyText: (text: string) => ipcRenderer.invoke('haptic:copy-text', text),
  saveImage: (payload: { data: string; mimeType: string; suggestedName?: string }) =>
    ipcRenderer.invoke('haptic:save-image', payload),
  pickProjectFolder: () => ipcRenderer.invoke('haptic:pick-project-folder'),
  setActiveProject: (projectId: string) => ipcRenderer.invoke('haptic:set-active-project', projectId),
  listFiles: (dirPath?: string) => ipcRenderer.invoke('haptic:list-files', dirPath),
  readFile: (filePath: string) => ipcRenderer.invoke('haptic:read-file', filePath),
  getProjectTree: () => ipcRenderer.invoke('haptic:get-project-tree'),
  writeFile: (payload: { relativePath: string; content: string }) =>
    ipcRenderer.invoke('haptic:write-file', payload),
  deleteFile: (payload: { relativePath: string }) =>
    ipcRenderer.invoke('haptic:delete-file', payload),
  searchProject: (query: string) => ipcRenderer.invoke('haptic:search-project', query),
  connectProvider: (payload: { id: string; apiKey?: string; baseUrl?: string }) =>
    ipcRenderer.invoke('haptic:connect-provider', payload),
  disconnectProvider: (id: string) => ipcRenderer.invoke('haptic:disconnect-provider', id),
  selectModel: (payload: { id: string; model: string }) =>
    ipcRenderer.invoke('haptic:select-model', payload),
  toggleFailover: (enabled: boolean) => ipcRenderer.invoke('haptic:toggle-failover', enabled),
  toggleAgent: (payload: { id: string; enabled: boolean }) =>
    ipcRenderer.invoke('haptic:toggle-agent', payload),
  updateAgentModel: (payload: {
    id: string;
    preferredProvider?: string;
    preferredModel?: string;
  }) => ipcRenderer.invoke('haptic:update-agent-model', payload),
  setFallbackOrder: (order: string[]) => ipcRenderer.invoke('haptic:set-fallback-order', order),
  setTheme: (theme: 'dark' | 'light') => ipcRenderer.invoke('haptic:set-theme', theme),
  chatNew: (projectKey: string) => ipcRenderer.invoke('haptic:chat-new', projectKey),
  chatSelect: (payload: { projectKey: string; conversationId: string }) =>
    ipcRenderer.invoke('haptic:chat-select', payload),
  chatRename: (payload: { projectKey: string; conversationId: string; title: string }) =>
    ipcRenderer.invoke('haptic:chat-rename', payload),
  chatDelete: (payload: { projectKey: string; conversationId: string }) =>
    ipcRenderer.invoke('haptic:chat-delete', payload),
  sendChat: (payload: {
    projectKey: string;
    providerId: string;
    model: string;
    userMessage: string;
    mode?: 'chat' | 'agent';
  }) => ipcRenderer.invoke('haptic:send-chat', payload),
  runCommand: (payload: { command: string }) =>
    ipcRenderer.invoke('haptic:run-command', payload),
  gitStatus: () => ipcRenderer.invoke('haptic:git-status'),
  gitInit: () => ipcRenderer.invoke('haptic:git-init'),
  gitStage: (payload: { filePath?: string; all?: boolean }) =>
    ipcRenderer.invoke('haptic:git-stage', payload),
  gitUnstage: (filePath: string) => ipcRenderer.invoke('haptic:git-unstage', filePath),
  gitCommit: (message: string) => ipcRenderer.invoke('haptic:git-commit', message),
  gitDiff: (payload: { filePath?: string; staged?: boolean }) =>
    ipcRenderer.invoke('haptic:git-diff', payload),
  gitCheckout: (payload: { branch: string; create?: boolean }) =>
    ipcRenderer.invoke('haptic:git-checkout', payload),
  gitSetRemote: (remoteUrl: string) => ipcRenderer.invoke('haptic:git-set-remote', remoteUrl),
  gitPull: () => ipcRenderer.invoke('haptic:git-pull'),
  gitPush: () => ipcRenderer.invoke('haptic:git-push'),
  githubConnect: (token: string) => ipcRenderer.invoke('haptic:github-connect', token),
  githubDisconnect: () => ipcRenderer.invoke('haptic:github-disconnect'),
  githubListRepos: () => ipcRenderer.invoke('haptic:github-list-repos'),
  githubCreateRepo: (payload: {
    name: string;
    description?: string;
    isPrivate?: boolean;
    linkOrigin?: boolean;
  }) => ipcRenderer.invoke('haptic:github-create-repo', payload),
  pluginConnect: (payload: { id: string; values: Record<string, string> }) =>
    ipcRenderer.invoke('haptic:plugin-connect', payload),
  pluginDisconnect: (id: string) => ipcRenderer.invoke('haptic:plugin-disconnect', id),
  pluginAddCustom: (manifest: any) => ipcRenderer.invoke('haptic:plugin-add-custom', manifest),
  pluginRemoveCustom: (id: string) => ipcRenderer.invoke('haptic:plugin-remove-custom', id),
  mcpStart: (payload: { id: string; command: string; args: string[] }) =>
    ipcRenderer.invoke('haptic:mcp-start', payload),
  mcpStop: (id: string) => ipcRenderer.invoke('haptic:mcp-stop', id),
  mcpCallTool: (payload: { id: string; toolName: string; args?: Record<string, any> }) =>
    ipcRenderer.invoke('haptic:mcp-call-tool', payload),
  memoryList: (projectKey: string) => ipcRenderer.invoke('haptic:memory-list', projectKey),
  memoryAdd: (payload: { projectKey: string; category: string; content: string }) =>
    ipcRenderer.invoke('haptic:memory-add', payload),
  memoryDelete: (payload: { projectKey: string; id: string }) =>
    ipcRenderer.invoke('haptic:memory-delete', payload),
  worktreeList: () => ipcRenderer.invoke('haptic:worktree-list'),
  worktreeCreate: (agentId: string) => ipcRenderer.invoke('haptic:worktree-create', agentId),
  worktreeRemove: (wtPath: string) => ipcRenderer.invoke('haptic:worktree-remove', wtPath),
  orchestratorRunStep: (payload: {
    agentId: string;
    goal: string;
    previousContext: string;
    projectKey: string;
    fallbackProviderId?: string;
  }) => ipcRenderer.invoke('haptic:orchestrator-run-step', payload),
  cloudAuth: (payload: { mode: 'signin' | 'signup'; email: string; password: string }) =>
    ipcRenderer.invoke('haptic:cloud-auth', payload),
  cloudSignout: () => ipcRenderer.invoke('haptic:cloud-signout'),
  cloudSync: () => ipcRenderer.invoke('haptic:cloud-sync'),
  onActivity: (cb: (event: any) => void) => {
    const handler = (_e: any, evt: any) => cb(evt);
    ipcRenderer.on('haptic:activity', handler);
    return () => ipcRenderer.removeListener('haptic:activity', handler);
  },
};

contextBridge.exposeInMainWorld('haptic', hapticApi);
