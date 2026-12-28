import React, { useEffect, useRef } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { MessageBubble } from './MessageBubble';
import { SystemPromptModal } from './SystemPromptModal';
import { ModelPicker } from '../common/ModelPicker';
import { Terminal, Download, Sliders, Key } from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

export const ChatCanvas: React.FC = () => {
  const {
    conversations,
    activeConversationId,
    isStreaming,
    settings,
    setShowSystemPromptModal,
    providers,
    activeModel,
    setView,
    openProviderModal,
    showToast,
  } = useShadowStore();

  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const activeConv = conversations.find((c) => c.id === activeConversationId) || conversations[0];
  const enabledProviders = providers.filter((p) => p.enabled);
  const activeProvider = providers.find((p) => p.id === activeModel?.providerId);
  const messages = activeConv?.messages ?? [];
  const lastMsg = messages.length > 0 ? messages[messages.length - 1] : undefined;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, lastMsg?.text, isStreaming, activeConversationId]);

  useEffect(() => {
    stickRef.current = true;
  }, [activeConversationId]);

  const handleExportChat = () => {
    if (!activeConv) return;
    if (settings.soundFx) audio.playWarp();
    try {
      const dump = JSON.stringify(activeConv, null, 2);
      const blob = new Blob([dump], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shadowforge-session-${activeConv.id}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Session exported as JSON.', 'success');
    } catch {
      showToast('Could not export this session.', 'error');
    }
  };

  const needsSetup = enabledProviders.length === 0 || !activeModel;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
      <SystemPromptModal />

      {/* Session header */}
      <div className="min-h-14 obsidian-glass border-b border-[#00F5FF]/15 px-3 sm:px-6 py-2 flex items-center justify-between gap-2 z-20 flex-shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="p-1.5 rounded-lg bg-[#00F5FF]/15 text-[#00F5FF] border border-[#00F5FF]/30 hidden sm:flex flex-shrink-0">
            <Terminal className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex flex-col text-left">
            <h2 className="font-cyber font-bold text-xs sm:text-sm text-white tracking-wide truncate">
              {activeConv?.title || 'New Session'}
            </h2>
            <span className="text-[10px] font-mono text-slate-400 truncate hidden sm:block">
              {activeModel
                ? `${activeProvider?.name ?? 'Provider'} · ${activeModel.modelId}`
                : 'No model selected'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <div className="md:hidden">
            <ModelPicker />
          </div>
          <button
            type="button"
            onClick={() => setShowSystemPromptModal(true)}
            className="px-2.5 sm:px-3 py-2 rounded-lg bg-white/5 hover:bg-[#00F5FF]/10 text-slate-200 hover:text-[#00F5FF] border border-white/10 hover:border-[#00F5FF]/40 text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer"
            title="Edit the system prompt for this conversation"
          >
            <Sliders className="w-3.5 h-3.5 text-[#D946EF]" />
            <span className="hidden lg:inline font-cyber font-bold">SYSTEM PROMPT</span>
          </button>
          <button
            type="button"
            onClick={handleExportChat}
            className="px-2.5 sm:px-3 py-2 rounded-lg bg-white/5 hover:bg-[#00F5FF]/10 text-slate-300 hover:text-[#00F5FF] border border-white/10 hover:border-[#00F5FF]/40 text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer"
            title="Export this conversation as JSON"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline font-cyber">EXPORT</span>
          </button>
        </div>
      </div>

      {/* Message stream */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-6 space-y-5 z-10"
      >
        {needsSetup && (
          <div className="max-w-4xl mx-auto p-4 rounded-xl bg-[#0C161B] border border-[#00F5FF]/30 space-y-3">
            <div className="flex items-start gap-3">
              <Key className="w-5 h-5 text-[#00F5FF] flex-shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h3 className="font-cyber text-sm font-bold text-white">
                  {enabledProviders.length === 0 ? 'Connect a provider to start' : 'Pick a model to start'}
                </h3>
                <p className="text-xs text-slate-400 font-sans mt-1 leading-relaxed">
                  {enabledProviders.length === 0
                    ? 'ShadowForge calls real OpenAI-compatible APIs. Add a provider with its base URL and API key (OpenAI, OpenRouter, Ollama, Groq, ...). Keys stay in this browser only.'
                    : 'Your providers are ready. Choose a provider and model from the catalog. You can switch at any time, even in the middle of a chat.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {enabledProviders.length === 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => openProviderModal(null)}
                    className="px-4 py-2.5 rounded-lg bg-[#00F5FF] hover:bg-white text-black font-cyber font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    Add provider
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('settings')}
                    className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 font-cyber font-bold text-xs uppercase cursor-pointer"
                  >
                    Open Settings
                  </button>
                </>
              ) : (
                <>
                  <ModelPicker />
                  <button
                    type="button"
                    onClick={() => setView('settings')}
                    className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 font-cyber font-bold text-xs uppercase cursor-pointer"
                  >
                    Settings
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble key={msg.id} msg={msg} />
        ))}
      </div>
    </div>
  );
};
