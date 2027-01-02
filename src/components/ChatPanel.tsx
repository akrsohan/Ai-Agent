import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Copy,
  Check,
  Paperclip,
  X,
  RefreshCw,
  Download,
  Image as ImageIcon,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  PROVIDERS,
  type AgentAction,
  type AgentActionResult,
  type AgentRole,
  type ChatMessage,
  type ChatConversation,
  type ConnectedProviderStatus,
  type ProviderId,
} from '../shared/types';
import { AgentActionCard } from './AgentActionCard';

interface Props {
  messages: ChatMessage[];
  conversations: ChatConversation[];
  activeConversationId?: string;
  providers: ConnectedProviderStatus[];
  agents: AgentRole[];
  selectedProviderId: ProviderId;
  activeAgentId: string;
  mode: 'chat' | 'agent';
  autoFailover: boolean;
  sending: boolean;
  hasProject: boolean;
  attachedFile?: { name: string; relativePath: string; content: string } | null;
  actionResults: Record<string, AgentActionResult>;
  onClearAttachedFile: () => void;
  onSelectProvider: (id: ProviderId) => void;
  onSelectModel: (id: ProviderId, model: string) => void;
  onSelectAgent: (id: string) => void;
  onChangeMode: (mode: 'chat' | 'agent') => void;
  onToggleFailover: (enabled: boolean) => void;
  onOpenProviders: () => void;
  onSend: (text: string) => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onApplyAction: (action: AgentAction) => void;
  onRejectAction: (action: AgentAction) => void;
}

type ParsedBlock =
  | { kind: 'text'; text: string }
  | { kind: 'code'; lang: string; code: string }
  | { kind: 'action'; action: AgentAction };

function parseAssistantMessage(messageId: string, content: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const regex = /```([\w-]*)\r?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let actionIndex = 0;

  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      const text = content.slice(lastIndex, match.index);
      if (text.trim()) blocks.push({ kind: 'text', text });
    }
    const lang = (match[1] || '').trim().toLowerCase();
    const body = match[2] || '';

    if (lang === 'haptic-action') {
      try {
        const parsed = JSON.parse(body.trim());
        if (
          parsed &&
          (parsed.type === 'write_file' ||
            parsed.type === 'delete_file' ||
            parsed.type === 'run_command')
        ) {
          blocks.push({
            kind: 'action',
            action: {
              id: `${messageId}-action-${actionIndex++}`,
              type: parsed.type,
              path: typeof parsed.path === 'string' ? parsed.path : undefined,
              content: typeof parsed.content === 'string' ? parsed.content : undefined,
              command: typeof parsed.command === 'string' ? parsed.command : undefined,
              summary: typeof parsed.summary === 'string' ? parsed.summary : undefined,
            },
          });
        } else {
          blocks.push({ kind: 'code', lang: 'json', code: body });
        }
      } catch {
        blocks.push({ kind: 'code', lang: 'json', code: body });
      }
    } else {
      blocks.push({ kind: 'code', lang, code: body });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < content.length) {
    const tail = content.slice(lastIndex);
    if (tail.trim()) blocks.push({ kind: 'text', text: tail });
  }

  if (blocks.length === 0) {
    blocks.push({ kind: 'text', text: content });
  }
  return blocks;
}

const MessageContent: React.FC<{
  messageId: string;
  content: string;
  actionResults: Record<string, AgentActionResult>;
  onApplyAction: (action: AgentAction) => void;
  onRejectAction: (action: AgentAction) => void;
}> = ({ messageId, content, actionResults, onApplyAction, onRejectAction }) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const blocks = parseAssistantMessage(messageId, content);

  return (
    <div className="space-y-2.5 text-[12.5px] leading-[1.6] text-ink-secondary selectable">
      {blocks.map((block, i) => {
        if (block.kind === 'action') {
          return (
            <AgentActionCard
              key={block.action.id}
              action={block.action}
              result={actionResults[block.action.id]}
              onApply={onApplyAction}
              onReject={onRejectAction}
            />
          );
        }
        if (block.kind === 'code') {
          return (
            <div
              key={i}
              className="overflow-hidden rounded-[6px] border border-hairline bg-canvas"
            >
              <div className="flex items-center justify-between border-b border-hairline bg-rail px-2.5 py-1 text-[10.5px] text-ink-muted">
                <span className="font-mono">{block.lang || 'text'}</span>
                <button
                  onClick={async () => {
                    await window.haptic.copyText(block.code);
                    setCopiedIdx(i);
                    setTimeout(() => setCopiedIdx(null), 1500);
                  }}
                  className="flex items-center gap-1 hover:text-ink-primary"
                >
                  {copiedIdx === i ? (
                    <Check size={11} className="text-status-ok" />
                  ) : (
                    <Copy size={11} />
                  )}
                  {copiedIdx === i ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="tok-plain overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed">
                {block.code.replace(/\n$/, '')}
              </pre>
            </div>
          );
        }
        return (
          <div key={i} className="whitespace-pre-wrap break-words">
            {block.text}
          </div>
        );
      })}
    </div>
  );
};

export const ChatPanel: React.FC<Props> = ({
  messages,
  conversations,
  activeConversationId,
  providers,
  agents,
  selectedProviderId,
  activeAgentId,
  mode,
  autoFailover,
  sending,
  hasProject,
  attachedFile,
  actionResults,
  onClearAttachedFile,
  onSelectProvider,
  onSelectModel,
  onSelectAgent,
  onChangeMode,
  onToggleFailover,
  onOpenProviders,
  onSend,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onApplyAction,
  onRejectAction,
}) => {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const connected = providers.filter((p) => p.connected);
  const current = providers.find((p) => p.id === selectedProviderId);
  const activeAgent = agents.find((a) => a.id === activeAgentId) || agents[0];

  const isImageModelName = (name: string) => /-image|nano-banana|imagen/i.test(name);
  const textModels = (current?.availableModels || []).filter((m) => !isImageModelName(m));
  const imageModels = (current?.availableModels || []).filter((m) => isImageModelName(m));
  const selectedIsImage = Boolean(current?.selectedModel && isImageModelName(current.selectedModel));

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const submit = () => {
    if (!input.trim() || sending) return;
    if (!current?.connected) {
      onOpenProviders();
      return;
    }
    const text = input.trim();
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    onSend(text);
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId);

  return (
    <div className="flex h-full min-h-0 flex-col bg-rail">
      {/* Local conversation history */}
      <div className="flex h-[38px] shrink-0 items-center gap-1.5 border-b border-hairline px-2">
        <select value={activeConversationId || ""} onChange={(event) => onSelectConversation(event.target.value)} aria-label="Chat history" className="min-w-0 flex-1 truncate rounded-[4px] border border-hairline bg-surface px-2 py-1 text-[10.5px] text-ink-primary">
          {conversations.length === 0 && <option value="">No saved chats</option>}
          {conversations.map((conversation) => <option key={conversation.id} value={conversation.id}>{conversation.title}</option>)}
        </select>
        <button type="button" onClick={onNewChat} title="New chat" aria-label="New chat" className="btn-secondary !h-[25px] !w-[27px] !p-0"><Plus size={13} /></button>
        <button type="button" disabled={!activeConversation} title="Rename chat" aria-label="Rename chat" onClick={() => { if (!activeConversation) return; const next = window.prompt("Rename conversation", activeConversation.title); if (next?.trim()) onRenameConversation(activeConversation.id, next.trim()); }} className="btn-secondary !h-[25px] !w-[27px] !p-0"><Pencil size={11} /></button>
        <button type="button" disabled={!activeConversation} title="Delete chat" aria-label="Delete chat" onClick={() => { if (activeConversation && window.confirm("Delete this conversation? This cannot be undone.")) onDeleteConversation(activeConversation.id); }} className="btn-secondary !h-[25px] !w-[27px] !p-0"><Trash2 size={11} /></button>
      </div>
      {/* Header */}
      {/* Header */}
      <div className="flex h-[34px] shrink-0 items-center justify-between gap-2 border-b border-hairline px-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="inline-flex shrink-0 rounded-[4px] border border-hairline-strong bg-surface p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => onChangeMode('agent')}
              className={`rounded-[3px] px-1.5 py-0.5 transition ${
                mode === 'agent' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Agent
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('chat')}
              className={`rounded-[3px] px-1.5 py-0.5 transition ${
                mode === 'chat' ? 'bg-elevated text-ink-primary' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              Chat
            </button>
          </div>
          <select
            value={activeAgent?.id || 'developer'}
            onChange={(e) => onSelectAgent(e.target.value)}
            aria-label="Assistant role"
            className="min-w-0 max-w-[100px] truncate rounded-[4px] border border-hairline-strong bg-surface px-1.5 py-0.5 text-[11px] font-medium text-ink-primary focus:border-accent focus:outline-none"
          >
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name.replace(' Agent', '')}
              </option>
            ))}
          </select>
        </div>

        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[10.5px] text-ink-muted">
          <input
            type="checkbox"
            checked={autoFailover}
            onChange={(e) => onToggleFailover(e.target.checked)}
            className="h-3 w-3 accent-[#2f6feb]"
          />
          Failover
        </label>
      </div>

      {/* Transcript */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center px-1">
            <div className="rounded-[8px] border border-hairline bg-surface p-4">
              <p className="text-[12.5px] font-semibold text-ink-primary">
                {connected.length === 0
                  ? 'No provider configured'
                  : mode === 'agent'
                  ? hasProject
                    ? 'Coding Agent ready'
                    : 'Agent mode — open a folder first'
                  : `${activeAgent?.name || 'Assistant'} ready`}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
                {connected.length === 0
                  ? 'Configure an API key provider or local Ollama endpoint to begin working.'
                  : mode === 'agent'
                  ? hasProject
                    ? 'Ask Haptic to create files, update code, or run commands. Every change requires your approval before running.'
                    : 'Open a local project folder so the Agent can inspect its file tree and propose edits safely.'
                  : 'Submit a question, review code, or attach an open file as context.'}
              </p>
              {connected.length === 0 ? (
                <button
                  onClick={onOpenProviders}
                  className="btn-primary mt-3 !h-[28px] !px-3 !text-[11.5px]"
                >
                  Configure Providers
                </button>
              ) : (
                <div className="mt-3 space-y-1.5 border-t border-hairline pt-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-faint">
                    Suggested Prompts
                  </div>
                  {(mode === 'agent' && hasProject
                    ? [
                        'Inspect the project structure and suggest improvements',
                        'Create a clean README.md for this project',
                        'Add a simple test or helper file and verify with a command',
                      ]
                    : [
                        'Summarize the structure of this file',
                        'Identify potential bugs or security issues',
                        'Propose a modular folder layout',
                      ]
                  ).map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => onSend(prompt)}
                      className="block w-full rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-left text-[11.5px] text-ink-secondary transition hover:border-hairline-strong hover:text-ink-primary"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-[6px] border px-3 py-2.5 ${
                  m.role === 'user'
                    ? 'border-hairline-strong bg-elevated'
                    : 'border-hairline bg-surface'
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center gap-2 text-[10.5px]">
                  <span className="font-semibold text-ink-primary">
                    {m.role === 'user' ? 'You' : m.providerId || 'Assistant'}
                  </span>
                  {m.role !== 'user' && m.model && (
                    <span className="font-mono text-[10px] text-ink-faint">{m.model}</span>
                  )}
                  {m.failoverFrom && (
                    <span className="rounded-[4px] bg-status-warn-soft px-1.5 py-0.5 text-[10px] font-medium text-status-warn">
                      Fallback from {m.failoverFrom}
                    </span>
                  )}
                </div>
                {m.role === 'user' ? (
                  <div className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-ink-primary selectable">
                    {m.content}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <MessageContent
                      messageId={m.id}
                      content={m.content}
                      actionResults={actionResults}
                      onApplyAction={onApplyAction}
                      onRejectAction={onRejectAction}
                    />
                    {m.images && m.images.length > 0 && (
                      <div className="grid grid-cols-1 gap-2">
                        {m.images.map((img, idx) => (
                          <div
                            key={idx}
                            className="overflow-hidden rounded-[6px] border border-hairline bg-canvas"
                          >
                            <img
                              src={`data:${img.mimeType};base64,${img.data}`}
                              alt={`Generated ${idx + 1}`}
                              className="max-h-[320px] w-full object-contain bg-rail"
                            />
                            <div className="flex items-center justify-between border-t border-hairline px-2.5 py-1.5 text-[10.5px] text-ink-muted">
                              <span className="font-mono">{img.mimeType}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  window.haptic.saveImage({
                                    data: img.data,
                                    mimeType: img.mimeType,
                                  })
                                }
                                className="btn-secondary !h-[22px] !px-2 !text-[10.5px]"
                              >
                                <Download size={11} />
                                Save Image
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 px-1 text-[11.5px] text-ink-muted">
                <RefreshCw size={12} className="animate-spin text-accent-ink" />
                {mode === 'agent' ? 'Planning' : 'Processing'} ({current?.selectedModel || selectedProviderId})...
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-hairline bg-rail p-2.5">
        <div className="rounded-[6px] border border-hairline-strong bg-canvas transition focus-within:border-accent focus-within:shadow-[0_0_0_2px_var(--accent-soft)]">
          {attachedFile && (
            <div className="flex items-center gap-1.5 border-b border-hairline px-2.5 py-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-hairline bg-elevated px-2 py-0.5 font-mono text-[10.5px] text-ink-secondary">
                <Paperclip size={10} />
                {attachedFile.name}
                <button
                  onClick={onClearAttachedFile}
                  aria-label="Remove attachment"
                  className="text-ink-faint hover:text-ink-primary"
                >
                  <X size={10} />
                </button>
              </span>
            </div>
          )}

          {selectedIsImage && (
            <div className="flex items-center gap-1.5 border-b border-hairline bg-accent-soft px-2.5 py-1 text-[10.5px] text-accent-ink">
              <ImageIcon size={11} />
              Image model active — describe the image you want to generate.
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
            }}
            onKeyDown={handleKey}
            placeholder={
              current?.connected
                ? selectedIsImage
                  ? 'Describe an image to generate... (Enter to send)'
                  : mode === 'agent'
                  ? 'Describe a task for the Agent... (Enter to send)'
                  : 'Enter an instruction... (Enter to send)'
                : 'Configure an AI provider to send messages'
            }
            className="w-full resize-none bg-transparent px-3 pt-2 pb-1 text-[12px] leading-relaxed text-ink-primary placeholder-ink-faint focus:outline-none"
          />

          <div className="flex min-w-0 items-center gap-2 border-t border-hairline/60 px-2 py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
              <select
                value={selectedProviderId}
                onChange={(e) => onSelectProvider(e.target.value as ProviderId)}
                aria-label="Provider"
                className="min-w-0 shrink max-w-[100px] truncate rounded-[4px] border border-hairline bg-elevated px-1.5 py-0.5 text-[10.5px] text-ink-primary focus:outline-none"
              >
                {PROVIDERS.map((p) => {
                  const st = providers.find((s) => s.id === p.id);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name.replace('Google ', '').replace('Anthropic ', '')}
                      {st?.connected ? '' : ' (off)'}
                    </option>
                  );
                })}
              </select>

              {current?.connected && (
                <select
                  value={current.selectedModel}
                  onChange={(e) => onSelectModel(selectedProviderId, e.target.value)}
                  aria-label="Model"
                  className="min-w-0 flex-1 truncate rounded-[4px] border border-hairline bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary focus:outline-none"
                >
                  {imageModels.length > 0 ? (
                    <>
                      <optgroup label="Text & Coding Models">
                        {textModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Image Generation Models">
                        {imageModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </optgroup>
                    </>
                  ) : (
                    current.availableModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))
                  )}
                </select>
              )}
            </div>

            <button
              onClick={submit}
              disabled={sending || (!input.trim() && current?.connected)}
              className="btn-primary shrink-0 !h-[26px] !px-2.5 !text-[11px]"
              title="Send (Enter)"
            >
              {sending ? <RefreshCw size={11} className="animate-spin" /> : <Send size={11} />}
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
