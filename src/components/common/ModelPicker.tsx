import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useShadowStore } from '../../stores/useShadowStore';
import { CachedModel, Provider } from '../../types';
import {
  Check,
  ChevronDown,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

function formatContext(n?: number): string {
  if (!n) return '';
  if (n >= 1000000) return `${(n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1)}M ctx`;
  if (n >= 1000) return `${Math.round(n / 1000)}k ctx`;
  return `${n} ctx`;
}

function modelMeta(m: CachedModel): string {
  const parts: string[] = [];
  if (m.ownedBy) parts.push(m.ownedBy);
  const ctx = formatContext(m.contextLength);
  if (ctx) parts.push(ctx);
  if (m.promptPrice) parts.push(`in ${m.promptPrice}`);
  if (m.completionPrice) parts.push(`out ${m.completionPrice}`);
  return parts.join(' · ');
}

export const ModelPicker: React.FC<{ className?: string }> = ({ className = '' }) => {
  const providers = useShadowStore((s) => s.providers);
  const catalog = useShadowStore((s) => s.catalog);
  const catalogLoading = useShadowStore((s) => s.catalogLoading);
  const activeModel = useShadowStore((s) => s.activeModel);
  const setActiveModel = useShadowStore((s) => s.setActiveModel);
  const fetchModels = useShadowStore((s) => s.fetchModels);
  const openProviderModal = useShadowStore((s) => s.openProviderModal);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => searchRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const enabledProviders = useMemo(() => providers.filter((p) => p.enabled), [providers]);
  const activeProvider = providers.find((p) => p.id === activeModel?.providerId);
  const activeInCatalog =
    activeModel && (catalog[activeModel.providerId]?.models ?? []).some((m) => m.id === activeModel.modelId);
  const label = activeModel ? `${activeProvider?.name ?? 'Provider'} · ${activeModel.modelId}` : 'Select model';

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result: { provider: Provider; models: CachedModel[] }[] = [];
    for (const p of enabledProviders) {
      const all = catalog[p.id]?.models ?? [];
      const providerMatches = !q || p.name.toLowerCase().includes(q) || p.baseUrl.toLowerCase().includes(q);
      const models = providerMatches
        ? all
        : all.filter(
            (m) => m.id.toLowerCase().includes(q) || (m.ownedBy ?? '').toLowerCase().includes(q)
          );
      if (!q || providerMatches || models.length > 0) result.push({ provider: p, models });
    }
    // Keep the active provider visible even if it is disabled.
    return result;
  }, [enabledProviders, catalog, query]);

  const handleRefresh = async (providerId: string) => {
    const res = await fetchModels(providerId);
    if (!res.ok && res.error) {
      useShadowStore.getState().showToast(res.error, 'error');
    }
  };

  const selectModel = (providerId: string, modelId: string) => {
    setActiveModel({ providerId, modelId });
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`min-w-0 max-w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-[#12121A]/90 border border-[#00F5FF]/30 hover:border-[#00F5FF] text-left transition-colors cursor-pointer ${className}`}
        title="Choose provider and model"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#00F5FF] flex-shrink-0" />
        <span className="min-w-0 flex flex-col">
          <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 leading-none">
            {activeModel ? activeProvider?.name ?? 'Model' : 'Model'}
          </span>
          <span className="text-[11px] sm:text-xs font-mono text-white truncate max-w-[150px] sm:max-w-[240px]">
            {activeModel ? activeModel.modelId : label}
          </span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
      </button>

      {open &&
        createPortal(
        <div
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full sm:max-w-xl h-[86dvh] sm:h-auto sm:max-h-[80dvh] obsidian-glass rounded-t-2xl sm:rounded-2xl border border-[#00F5FF]/40 flex flex-col overflow-hidden bg-[#0B1116] shadow-[0_20px_60px_rgba(0,0,0,0.9)]">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10 flex-shrink-0">
              <div className="min-w-0">
                <h2 className="font-cyber font-bold text-sm text-white tracking-wider">MODEL CATALOG</h2>
                <p className="text-[10px] font-mono text-slate-400 truncate">
                  Pick a provider and model. It applies to this chat and new sessions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer flex-shrink-0"
                aria-label="Close model picker"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search + Refresh all */}
            <div className="flex items-center gap-2 p-3 border-b border-white/10 flex-shrink-0">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search models or providers..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-black/70 border border-white/15 focus:border-[#00F5FF] text-base sm:text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => openProviderModal(null)}
                className="px-3 py-2.5 rounded-lg bg-[#00F5FF]/15 hover:bg-[#00F5FF]/25 text-[#00F5FF] border border-[#00F5FF]/40 text-xs font-cyber font-bold flex items-center gap-1.5 cursor-pointer flex-shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">ADD PROVIDER</span>
              </button>
            </div>

            {/* List */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4 overscroll-contain">
              {providers.length === 0 && (
                <div className="text-center py-10 px-4 space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-[#00F5FF]/10 border border-[#00F5FF]/30 flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-[#00F5FF]" />
                  </div>
                  <div>
                    <h3 className="font-cyber text-sm text-white font-bold">No providers yet</h3>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      Add any OpenAI-compatible provider (OpenAI, OpenRouter, Ollama, Groq, LM Studio, ...).
                      Use the base URL and API key. Keys stay in this browser only.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openProviderModal(null)}
                    className="px-5 py-2.5 rounded-xl bg-[#00F5FF] text-black font-cyber font-bold text-xs uppercase tracking-wider hover:bg-white cursor-pointer"
                  >
                    Add your first provider
                  </button>
                </div>
              )}

              {providers.length > 0 && enabledProviders.length === 0 && (
                <div className="p-3 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-xs text-[#F59E0B] font-mono">
                  All providers are disabled. Enable one in Settings → Provider Vault.
                </div>
              )}

              {groups.length === 0 && providers.length > 0 && query.trim() !== '' && (
                <div className="p-6 text-center text-xs text-slate-400 font-mono">No models match “{query}”.</div>
              )}

              {groups.map(({ provider, models }) => {
                const entry = catalog[provider.id];
                const loading = !!catalogLoading[provider.id];
                const error = entry?.error;
                return (
                  <div key={provider.id} className="rounded-xl border border-white/10 bg-black/40 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-white/[0.03] border-b border-white/10">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-cyber font-bold text-xs text-white truncate">{provider.name}</span>
                          <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                            {entry ? `${entry.models.length} models` : 'not fetched'}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">{provider.baseUrl}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRefresh(provider.id)}
                        disabled={loading}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-[#00F5FF]/15 text-slate-300 hover:text-[#00F5FF] border border-white/10 text-[10px] font-mono flex items-center gap-1.5 cursor-pointer disabled:opacity-50 flex-shrink-0"
                        title="Fetch the live model list from this provider"
                      >
                        <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                        <span>{loading ? 'FETCHING' : 'REFRESH'}</span>
                      </button>
                    </div>

                    {error && (
                      <div className="px-3 py-2 bg-[#FF007A]/10 border-b border-[#FF007A]/20 text-[11px] text-[#FF3399] font-mono break-words">
                        {error}
                      </div>
                    )}

                    {loading && models.length === 0 && (
                      <div className="px-3 py-4 text-xs font-mono text-slate-400 animate-pulse">
                        Loading models from {provider.baseUrl}...
                      </div>
                    )}

                    {!loading && !entry && (
                      <div className="px-3 py-4 flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-400">
                          {error ? 'Could not load the model list.' : 'The model list has not been fetched yet.'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleRefresh(provider.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#00F5FF]/15 text-[#00F5FF] border border-[#00F5FF]/40 text-[11px] font-mono cursor-pointer"
                        >
                          Fetch models
                        </button>
                      </div>
                    )}

                    {!loading && entry && models.length === 0 && (
                      <div className="px-3 py-3 text-xs text-slate-400 font-mono">
                        {query.trim() ? 'No models match your search in this provider.' : 'The provider returned an empty model list.'}
                      </div>
                    )}

                    {models.length > 0 && (
                      <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                        {models.map((m) => {
                          const isActive =
                            activeModel?.providerId === provider.id && activeModel?.modelId === m.id;
                          const meta = modelMeta(m);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => selectModel(provider.id, m.id)}
                              className={`w-full text-left px-3 py-2.5 flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                                isActive ? 'bg-[#00F5FF]/10' : 'hover:bg-white/5'
                              }`}
                            >
                              <span className="min-w-0">
                                <span
                                  className={`block text-xs font-mono break-all ${
                                    isActive ? 'text-[#00F5FF] font-bold' : 'text-slate-200'
                                  }`}
                                >
                                  {m.id}
                                </span>
                                {meta && (
                                  <span className="block text-[10px] font-mono text-slate-500 mt-0.5 break-words">
                                    {meta}
                                  </span>
                                )}
                              </span>
                              {isActive && <Check className="w-4 h-4 text-[#00F5FF] flex-shrink-0 mt-0.5" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="px-4 py-3 border-t border-white/10 bg-black/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 flex-shrink-0">
              <span className="text-[10px] font-mono text-slate-400 leading-relaxed">
                Base URLs and API keys stay in this browser (localStorage). They are sent only to the provider you call.
              </span>
              {activeModel && !activeInCatalog && (
                <span className="text-[10px] font-mono text-[#F59E0B] flex-shrink-0">
                  Current model is not in the fetched list.
                </span>
              )}
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
};
