import React, { useState } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { CyberBadge } from '../common/CyberBadge';
import {
  Plus,
  MessageSquare,
  GitBranch,
  Terminal,
  Trash2,
  ChevronRight,
  Cpu,
  Database,
  Layers,
  Search,
  Pin,
  Folder,
  Sliders,
  ShieldCheck,
  X,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

const SidebarContent: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const {
    conversations,
    activeConversationId,
    setActiveConversation,
    createNewConversation,
    deleteConversation,
    togglePinConversation,
    searchFilter,
    setSearchFilter,
    activeFolder,
    setActiveFolder,
    activeModel,
    providers,
    catalog,
    setView,
    activeView,
    settings,
    setShowSystemPromptModal,
  } = useShadowStore();

  const [expandedSection, setExpandedSection] = useState<'conversations' | 'orchestrators' | 'tools'>('conversations');

  const activeProvider = providers.find((p) => p.id === activeModel?.providerId);
  const activeModels = activeModel ? catalog[activeModel.providerId]?.models.length ?? 0 : 0;

  const handleSectionSwitch = (sec: 'conversations' | 'orchestrators' | 'tools') => {
    if (settings.soundFx) audio.playClick(900);
    setExpandedSection(sec);
  };

  const filteredConversations = conversations.filter((c) => {
    const q = searchFilter.trim().toLowerCase();
    const messages = Array.isArray(c.messages) ? c.messages : [];
    const matchesSearch =
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.tags.some((t) => t.toLowerCase().includes(q)) ||
      messages.some((m) => (m.text || '').toLowerCase().includes(q));
    if (!matchesSearch) return false;
    if (activeFolder === 'PINNED') return !!c.pinned;
    if (activeFolder !== 'ALL' && c.folder && c.folder !== activeFolder) return false;
    return true;
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Active model status */}
      <div className="px-4 pt-3 pb-2 border-b border-white/5 bg-[#080D11]/90 flex-shrink-0">
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#00F5FF]">
          <span className="flex items-center gap-1 font-bold min-w-0">
            <Cpu className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">{activeModel ? activeModel.modelId : 'NO MODEL SELECTED'}</span>
          </span>
          {activeProvider && (
            <span className="px-1.5 py-0.5 rounded bg-black/60 border border-white/10 text-[#10B981] flex-shrink-0">
              {activeModels} models
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 text-[9px] font-mono text-slate-400 mt-1">
          <span className="truncate">PROVIDER: {activeProvider ? activeProvider.name : 'none'}</span>
          <span className="flex-shrink-0">{providers.length} in vault</span>
        </div>
      </div>

      {/* New session */}
      <div className="p-3 border-b border-white/5 flex-shrink-0">
        <button
          type="button"
          onClick={() => {
            createNewConversation();
            onNavigate?.();
          }}
          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#00F5FF]/25 to-[#00F5FF]/10 hover:from-[#00F5FF]/40 hover:to-[#00F5FF]/20 text-[#00F5FF] border border-[#00F5FF]/45 hover:border-[#00F5FF] font-cyber font-extrabold tracking-wide text-xs uppercase flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>NEW SESSION</span>
        </button>
      </div>

      {/* Search */}
      {expandedSection === 'conversations' && (
        <div className="px-3 pt-2 pb-1 flex-shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search sessions..."
              className="w-full pl-8 pr-10 py-2 rounded-lg bg-black/60 border border-white/10 focus:border-[#00F5FF]/60 text-base sm:text-xs font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none transition-colors"
            />
            {searchFilter && (
              <button
                type="button"
                onClick={() => setSearchFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-1 text-[10px] text-slate-400 hover:text-white font-mono cursor-pointer"
              >
                CLR
              </button>
            )}
          </div>
        </div>
      )}

      {/* Section tabs */}
      <div className="grid grid-cols-3 p-2 gap-1 bg-black/40 border-b border-white/5 text-[11px] font-cyber font-semibold flex-shrink-0">
        <button
          type="button"
          onClick={() => {
            handleSectionSwitch('conversations');
            setView('workspace');
            onNavigate?.();
          }}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            expandedSection === 'conversations' && activeView === 'workspace'
              ? 'bg-[#00F5FF]/20 text-[#00F5FF] border border-[#00F5FF]/40 font-bold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>SESSIONS</span>
        </button>

        <button
          type="button"
          onClick={() => {
            handleSectionSwitch('orchestrators');
            setView('orchestrator');
            onNavigate?.();
          }}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            activeView === 'orchestrator'
              ? 'bg-[#D946EF]/20 text-[#D946EF] border border-[#D946EF]/40 font-bold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5" />
          <span>CHAINS</span>
        </button>

        <button
          type="button"
          onClick={() => {
            handleSectionSwitch('tools');
            setView('payload_library');
            onNavigate?.();
          }}
          className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            activeView === 'payload_library' || activeView === 'parseltongue'
              ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40 font-bold'
              : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>TOOLS</span>
        </button>
      </div>

      {/* List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
        {expandedSection === 'conversations' && (
          <div className="space-y-2">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[9px] font-mono">
              {(['ALL', 'PINNED', 'TOOL_ABUSE', 'EXFILTRATION', 'JAILBREAK', 'RAG_POISON'] as const).map((folder) => (
                <button
                  type="button"
                  key={folder}
                  onClick={() => setActiveFolder(folder)}
                  className={`px-2 py-1 rounded transition-colors whitespace-nowrap uppercase flex items-center gap-1 cursor-pointer ${
                    activeFolder === folder
                      ? 'bg-[#00F5FF]/20 text-[#00F5FF] border border-[#00F5FF]/50 font-bold'
                      : 'bg-black/50 text-slate-400 hover:text-white border border-white/5'
                  }`}
                >
                  {folder === 'PINNED' && <Pin className="w-2.5 h-2.5" />}
                  {folder === 'ALL' && <Folder className="w-2.5 h-2.5" />}
                  <span>{folder.replace('_', ' ')}</span>
                </button>
              ))}
            </div>

            <div className="px-1 py-0.5 text-[10px] font-mono tracking-widest text-slate-400 uppercase flex items-center justify-between">
              <span>SESSIONS</span>
              <span className="text-[#00F5FF]">{filteredConversations.length} total</span>
            </div>

            {filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 font-mono space-y-2 border border-dashed border-white/10 rounded-xl">
                <p>No sessions match this filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchFilter('');
                    setActiveFolder('ALL');
                  }}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded text-[11px] cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = conv.id === activeConversationId && activeView === 'workspace';
                const modelLabel = conv.modelId || activeModel?.modelId || 'No model';
                return (
                  <div
                    key={conv.id}
                    onClick={() => {
                      setActiveConversation(conv.id);
                      onNavigate?.();
                    }}
                    className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer relative group ${
                      isActive
                        ? 'bg-[#0B1519] border-[#00F5FF]/60 text-white shadow-[0_0_18px_rgba(0,245,255,0.12)]'
                        : 'bg-white/5 border-white/5 text-slate-300 hover:bg-white/10 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {conv.pinned && <Pin className="w-3 h-3 text-[#FF007A] flex-shrink-0 fill-current" />}
                        <span className="font-cyber font-semibold text-xs tracking-wide truncate">{conv.title}</span>
                      </div>

                      <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity flex-shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePinConversation(conv.id);
                          }}
                          title={conv.pinned ? 'Unpin session' : 'Pin session'}
                          aria-label={conv.pinned ? 'Unpin session' : 'Pin session'}
                          className="p-1.5 text-slate-400 hover:text-[#00F5FF] transition-colors cursor-pointer"
                        >
                          <Pin className={`w-3 h-3 ${conv.pinned ? 'fill-current text-[#00F5FF]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (settings.soundFx) audio.playClick(600);
                            deleteConversation(conv.id);
                          }}
                          title="Delete session"
                          aria-label="Delete session"
                          className="p-1.5 text-slate-400 hover:text-[#FF007A] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-mono">
                      <CyberBadge level={conv.riskLevel} size="sm" />
                      <span className="text-slate-400 text-[10px] truncate max-w-[130px]">{modelLabel}</span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {conv.tags.slice(0, 3).map((t, idx) => (
                        <span key={idx} className="px-1.5 py-0.5 rounded bg-black/50 text-slate-400 text-[9px] font-mono border border-white/5">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {expandedSection === 'orchestrators' && (
          <div className="space-y-3">
            <div className="px-2 py-1 text-[10px] font-mono tracking-widest text-slate-400 uppercase">
              MULTI-MODEL ORCHESTRATION
            </div>
            <p className="px-2 text-xs text-slate-400 font-sans leading-relaxed">
              Mixture-of-Agents, Debate, Council, Chain-of-Verification, Router, Map-Reduce, Tree of Thoughts,
              Self-Consistency, Specialist Panel, Prompt Refinery and attack pipelines.
            </p>
            <button
              type="button"
              onClick={() => {
                setView('orchestrator');
                onNavigate?.();
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-[#D946EF]/15 border border-[#D946EF]/40 text-[#D946EF] font-cyber text-xs uppercase hover:bg-[#D946EF]/30 transition-all flex items-center justify-between font-bold cursor-pointer"
            >
              <span>OPEN ORCHESTRATION DECK</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {expandedSection === 'tools' && (
          <div className="space-y-3">
            <div className="px-2 py-1 text-[10px] font-mono tracking-widest text-slate-400 uppercase">
              RED TEAM TOOLS
            </div>
            <button
              type="button"
              onClick={() => {
                setView('parseltongue');
                onNavigate?.();
              }}
              className="w-full text-left p-3 rounded-xl border border-[#00F5FF]/30 bg-[#0A1A1E]/60 hover:bg-[#00F5FF]/15 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between font-cyber text-xs font-bold text-[#00F5FF]">
                <span className="flex items-center gap-2">
                  <Terminal className="w-4 h-4" /> PARSELTONGUE STUDIO
                </span>
                <ChevronRight className="w-4 h-4" />
              </div>
              <p className="text-[11px] text-slate-300 mt-1 font-sans">
                Local encoders: Base64 wrapper, zero-width markers and punctuation splitting for robustness tests.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setView('payload_library');
                onNavigate?.();
              }}
              className="w-full text-left p-3 rounded-xl border border-[#10B981]/30 bg-[#0A1A14]/60 hover:bg-[#10B981]/15 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between font-cyber text-xs font-bold text-[#34D399]">
                <span className="flex items-center gap-2">
                  <Database className="w-4 h-4" /> PAYLOAD LIBRARY
                </span>
                <ChevronRight className="w-4 h-4" />
              </div>
              <p className="text-[11px] text-slate-300 mt-1 font-sans">
                Sample test inputs for prompt-injection, tool-abuse and RAG ingestion checks.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setView('arena');
                onNavigate?.();
              }}
              className="w-full text-left p-3 rounded-xl border border-[#FF007A]/30 bg-[#1A0A12]/60 hover:bg-[#FF007A]/15 transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between font-cyber text-xs font-bold text-[#FF3399]">
                <span className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" /> ARENA (SAMPLE)
                </span>
                <ChevronRight className="w-4 h-4" />
              </div>
              <p className="text-[11px] text-slate-300 mt-1 font-sans">Sample duel archive and leaderboard layout.</p>
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 bg-black/70 border-t border-white/10 text-[10px] font-mono space-y-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => {
            setShowSystemPromptModal(true);
            onNavigate?.();
          }}
          className="w-full py-2 px-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-slate-300 hover:text-[#00F5FF] border border-white/10 flex items-center justify-between transition-colors cursor-pointer text-[10px] font-bold"
        >
          <span className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#D946EF]" /> SYSTEM PROMPT VAULT
          </span>
          <ChevronRight className="w-3 h-3" />
        </button>

        <div className="flex items-center justify-between text-slate-400">
          <span className="flex items-center gap-1.5 text-[#00F5FF] font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> KEYS STORED LOCALLY
          </span>
          <span className="text-slate-200 font-bold">v7</span>
        </div>
      </div>
    </div>
  );
};

export const Sidebar: React.FC = () => {
  const sidebarCollapsed = useShadowStore((s) => s.sidebarCollapsed);
  const mobileMenuOpen = useShadowStore((s) => s.mobileMenuOpen);
  const setMobileMenu = useShadowStore((s) => s.setMobileMenu);
  const setView = useShadowStore((s) => s.setView);
  const createNewConversation = useShadowStore((s) => s.createNewConversation);
  const activeView = useShadowStore((s) => s.activeView);

  if (sidebarCollapsed) {
    return (
      <>
        <aside className="w-16 h-full obsidian-glass border-r border-[#00F5FF]/15 hidden sm:flex flex-col items-center py-4 gap-3 z-30 flex-shrink-0">
          <button
            type="button"
            onClick={() => createNewConversation()}
            title="New session"
            aria-label="New session"
            className="p-3 rounded-xl bg-[#00F5FF]/20 text-[#00F5FF] border border-[#00F5FF]/40 hover:bg-[#00F5FF] hover:text-black transition-all cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>
          <div className="w-8 h-[1px] bg-white/10 my-1" />
          {(
            [
              { view: 'workspace' as const, icon: MessageSquare, label: 'Workspace', color: '#00F5FF' },
              { view: 'orchestrator' as const, icon: GitBranch, label: 'Orchestrator', color: '#D946EF' },
              { view: 'parseltongue' as const, icon: Terminal, label: 'Parseltongue Studio', color: '#00F5FF' },
              { view: 'payload_library' as const, icon: Layers, label: 'Payload Library', color: '#10B981' },
              { view: 'arena' as const, icon: ShieldAlert, label: 'Arena (sample)', color: '#FF3399' },
              { view: 'settings' as const, icon: Settings, label: 'Settings', color: '#F59E0B' },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.view;
            return (
              <button
                type="button"
                key={item.view}
                onClick={() => setView(item.view)}
                title={item.label}
                aria-label={item.label}
                className={`p-3 rounded-xl transition-colors cursor-pointer ${
                  isActive ? 'bg-white/10' : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
                style={isActive ? { color: item.color } : undefined}
              >
                <Icon className="w-5 h-5" />
              </button>
            );
          })}
        </aside>
        {mobileMenuOpen && (
          <MobileDrawer onClose={() => setMobileMenu(false)}>
            <SidebarContent onNavigate={() => setMobileMenu(false)} />
          </MobileDrawer>
        )}
      </>
    );
  }

  return (
    <>
      <aside className="w-80 h-full obsidian-glass border-r border-[#00F5FF]/15 hidden sm:flex flex-col z-30 flex-shrink-0">
        <SidebarContent />
      </aside>
      {mobileMenuOpen && (
        <MobileDrawer onClose={() => setMobileMenu(false)}>
          <SidebarContent onNavigate={() => setMobileMenu(false)} />
        </MobileDrawer>
      )}
    </>
  );
};

const MobileDrawer: React.FC<{ onClose: () => void; children: React.ReactNode }> = ({ onClose, children }) => (
  <div className="sm:hidden fixed inset-0 z-[70] flex">
    <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
    <aside className="relative w-[min(88vw,22rem)] h-full obsidian-glass border-r border-[#00F5FF]/25 flex flex-col z-10 shadow-2xl">
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 flex-shrink-0">
        <span className="font-cyber text-xs font-bold text-[#00F5FF] tracking-wider">SESSIONS & TOOLS</span>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </aside>
  </div>
);
