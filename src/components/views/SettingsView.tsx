import React, { useMemo, useRef, useState } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { CyberPanel } from '../common/CyberPanel';
import { CyberBadge } from '../common/CyberBadge';
import {
  CheckCircle2,
  Download,
  Key,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

function formatTime(ts?: number): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function StatusDot({ status }: { status: 'ok' | 'error' | 'testing' | 'idle' }) {
  const color =
    status === 'ok'
      ? 'bg-[#10B981]'
      : status === 'error'
      ? 'bg-[#FF007A]'
      : status === 'testing'
      ? 'bg-[#F59E0B] animate-pulse'
      : 'bg-slate-500';
  return <span className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${color}`} />;
}

export const SettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    providers,
    catalog,
    catalogLoading,
    connectionTests,
    activeModel,
    openProviderModal,
    deleteProvider,
    toggleProvider,
    fetchModels,
    testProvider,
    refreshAllModels,
    setActiveModel,
    resetToDefault,
    importBackup,
    showToast,
  } = useShadowStore();

  const [catalogSearch, setCatalogSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [includeKeys, setIncludeKeys] = useState(false);
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const themed = (fn: () => void) => {
    if (settings.soundFx) fn();
  };

  const totalModels = useMemo(
    () => Object.values(catalog).reduce((sum, entry) => sum + (entry?.models?.length ?? 0), 0),
    [catalog]
  );

  const catalogGroups = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return providers
      .map((p) => {
        const entry = catalog[p.id];
        const all = entry?.models ?? [];
        const models = q
          ? all.filter(
              (m) =>
                m.id.toLowerCase().includes(q) ||
                (m.ownedBy ?? '').toLowerCase().includes(q) ||
                p.name.toLowerCase().includes(q)
            )
          : all;
        return { provider: p, entry, total: all.length, models };
      })
      .filter((g) => g.total > 0 || g.entry?.error);
  }, [providers, catalog, catalogSearch]);

  const handleTest = async (id: string) => {
    themed(() => audio.playWarp());
    setBusyProviderId(id);
    const res = await testProvider(id);
    setBusyProviderId(null);
    if (res.ok) {
      themed(() => audio.playForgeSuccess());
      showToast(`Connected in ${res.latencyMs ?? 0} ms · ${res.count ?? 0} models.`, 'success');
    } else {
      showToast(res.error || 'Connection test failed.', 'error');
    }
  };

  const handleFetch = async (id: string) => {
    setBusyProviderId(id);
    const res = await fetchModels(id);
    setBusyProviderId(null);
    if (res.ok) showToast(`Loaded ${res.count ?? 0} models in ${res.latencyMs ?? 0} ms.`, 'success');
    else showToast(res.error || 'Could not fetch models.', 'error');
  };

  const handleExport = () => {
    const exportProviders = providers.map((p) => (includeKeys ? p : { ...p, apiKey: '' }));
    const backup = {
      app: 'shadowforge',
      version: 7,
      exportedAt: new Date().toISOString(),
      settings,
      providers: exportProviders,
      orchestrationConfig: useShadowStore.getState().orchestrationConfig,
      modeOverrides: useShadowStore.getState().modeOverrides,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shadowforge-settings-${includeKeys ? 'with-keys' : 'no-keys'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(includeKeys ? 'Settings exported (includes API keys). Keep this file safe.' : 'Settings exported without API keys.', 'success');
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = importBackup(parsed);
      if (!result.ok) {
        showToast(result.error || 'Import failed.', 'error');
        return;
      }
      showToast(`Imported settings. Providers added: ${result.added ?? 0}, updated: ${result.updated ?? 0}.`, 'success');
    } catch {
      showToast('Could not read the file. Choose a valid ShadowForge JSON export.', 'error');
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-8 pb-10 sm:pb-16 max-w-6xl mx-auto w-full">
      <div className="space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-6 h-6 text-[#00F5FF] flex-shrink-0" />
              <h1 className="font-cyber font-extrabold text-xl sm:text-3xl tracking-wider text-white glow-cyan break-words">
                SHADOWFORGE <span className="text-[#00F5FF]">SYSTEM CONFIG</span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
              Manage OpenAI-compatible providers, the live model catalog, request routing and the OLED theme.
            </p>
          </div>
          <CyberBadge
            text={activeModel ? `ACTIVE: ${activeModel.modelId}` : 'NO MODEL SELECTED'}
            variant={activeModel ? 'cyan' : 'amber'}
            pulse={!!activeModel}
          />
        </div>

        <div className="p-3 rounded-xl bg-[#00F5FF]/5 border border-[#00F5FF]/25 text-[11px] sm:text-xs text-slate-300 font-sans leading-relaxed">
          <span className="text-[#00F5FF] font-bold">Privacy note:</span> API keys and provider settings are stored only in this
          browser (localStorage). They are sent only to the provider you call, directly or through the same-origin{' '}
          <code className="font-mono text-slate-200">/api/proxy</code> pass-through. The proxy stores nothing.
        </div>

        {/* Provider Vault */}
        <CyberPanel corners={true} className="p-4 sm:p-6 space-y-4 border border-[#00F5FF]/30 bg-[#0E1317]/90">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Key className="w-4 h-4 text-[#00F5FF] flex-shrink-0" />
              <h3 className="font-cyber text-sm font-bold text-white tracking-wide">PROVIDER VAULT</h3>
              <span className="text-[10px] font-mono text-slate-400">{providers.length} configured</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  themed(() => audio.playClick(1100));
                  void refreshAllModels();
                }}
                disabled={providers.length === 0}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>REFRESH ALL</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  themed(() => audio.playWarp());
                  openProviderModal(null);
                }}
                className="px-4 py-2 rounded-lg bg-[#00F5FF] hover:bg-white text-black font-cyber font-bold text-[11px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-[0_0_18px_rgba(0,245,255,0.35)]"
              >
                <Plus className="w-4 h-4" />
                <span>ADD PROVIDER</span>
              </button>
            </div>
          </div>

          {providers.length === 0 ? (
            <div className="text-center py-8 px-4 space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#00F5FF]/10 border border-[#00F5FF]/30 flex items-center justify-center">
                <Key className="w-6 h-6 text-[#00F5FF]" />
              </div>
              <h4 className="font-cyber text-sm text-white font-bold">No providers configured</h4>
              <p className="text-xs text-slate-400 max-w-lg mx-auto font-sans leading-relaxed">
                Add any OpenAI-compatible API: OpenAI, OpenRouter, Groq, DeepSeek, Together, xAI, a local Ollama or LM Studio
                server, or your own gateway. You need a base URL and an API key (local servers may not need a key).
              </p>
              <button
                type="button"
                onClick={() => openProviderModal(null)}
                className="px-5 py-2.5 rounded-xl bg-[#00F5FF] text-black font-cyber font-bold text-xs uppercase tracking-wider hover:bg-white cursor-pointer"
              >
                Add your first provider
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {providers.map((p) => {
                const entry = catalog[p.id];
                const loading = !!catalogLoading[p.id];
                const test = connectionTests[p.id];
                const testStatus: 'ok' | 'error' | 'testing' | 'idle' =
                  test?.status === 'testing' || loading
                    ? 'testing'
                    : test?.status === 'ok'
                    ? 'ok'
                    : test?.status === 'error' || entry?.error
                    ? 'error'
                    : 'idle';
                const confirmDel = confirmDeleteId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`p-3.5 sm:p-4 rounded-xl border transition-colors ${
                      p.enabled ? 'bg-black/50 border-white/10' : 'bg-black/30 border-white/5 opacity-70'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-2">
                          <StatusDot status={testStatus} />
                          <span className="font-cyber font-bold text-sm text-white break-words">{p.name}</span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                              p.enabled
                                ? 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/35'
                                : 'bg-neutral-800 text-slate-400 border-white/10'
                            }`}
                          >
                            {p.enabled ? 'ENABLED' : 'DISABLED'}
                          </span>
                          {activeModel?.providerId === p.id && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00F5FF]/15 text-[#00F5FF] border border-[#00F5FF]/35">
                              ACTIVE · {activeModel.modelId}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-1 break-all">{p.baseUrl}</div>
                        <div className="text-[11px] font-mono text-slate-400 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>
                            <span className="text-slate-500">MODELS:</span> {entry ? entry.models.length : '—'}
                          </span>
                          {entry?.fetchedAt ? (
                            <span>
                              <span className="text-slate-500">FETCHED:</span> {formatTime(entry.fetchedAt)}
                            </span>
                          ) : null}
                          {p.defaultModel ? (
                            <span className="break-all">
                              <span className="text-slate-500">DEFAULT:</span> {p.defaultModel}
                            </span>
                          ) : null}
                          <span>
                            <span className="text-slate-500">KEY:</span> {p.apiKey ? 'set' : 'none'}
                          </span>
                        </div>
                        {test?.status === 'ok' && (
                          <div className="mt-2 text-[11px] font-mono text-[#34D399] flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>
                              Connected · {test.latencyMs ?? 0} ms · {test.modelCount ?? 0} models
                              {test.at ? ` · ${formatTime(test.at)}` : ''}
                            </span>
                          </div>
                        )}
                        {(test?.status === 'error' || entry?.error) && (
                          <div className="mt-2 text-[11px] font-mono text-[#FF3399] bg-[#FF007A]/10 border border-[#FF007A]/25 rounded-lg px-2.5 py-2 break-words">
                            {test?.error || entry?.error}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (settings.soundFx) audio.playClick(900);
                            toggleProvider(p.id);
                          }}
                          className={`px-3 py-2 rounded-lg border text-[11px] font-mono cursor-pointer transition-colors ${
                            p.enabled
                              ? 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                              : 'bg-[#10B981]/15 hover:bg-[#10B981]/25 text-[#34D399] border-[#10B981]/35'
                          }`}
                        >
                          {p.enabled ? 'DISABLE' : 'ENABLE'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTest(p.id)}
                          disabled={busyProviderId === p.id || loading}
                          className="px-3 py-2 rounded-lg bg-[#00F5FF]/10 hover:bg-[#00F5FF]/20 text-[#00F5FF] border border-[#00F5FF]/35 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${busyProviderId === p.id || loading ? 'animate-spin' : ''}`} />
                          <span>{busyProviderId === p.id ? 'TESTING' : 'TEST'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleFetch(p.id)}
                          disabled={busyProviderId === p.id || loading}
                          className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <span>MODELS</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openProviderModal(p.id)}
                          className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-[11px] font-mono cursor-pointer"
                        >
                          EDIT
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirmDel) {
                              setConfirmDeleteId(p.id);
                              return;
                            }
                            deleteProvider(p.id);
                            setConfirmDeleteId(null);
                            showToast(`Provider "${p.name}" deleted.`, 'info');
                          }}
                          onBlur={() => setConfirmDeleteId((cur) => (cur === p.id ? null : cur))}
                          className={`px-2.5 py-2 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 cursor-pointer transition-colors ${
                            confirmDel
                              ? 'bg-[#FF007A] text-white border-[#FF007A]'
                              : 'bg-[#FF007A]/10 hover:bg-[#FF007A]/20 text-[#FF3399] border-[#FF007A]/30'
                          }`}
                          title="Delete provider"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{confirmDel ? 'CONFIRM' : ''}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CyberPanel>

        {/* Live Model Catalog */}
        <CyberPanel className="p-4 sm:p-6 space-y-4 border border-[#D946EF]/30 bg-[#140C18]/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-[#D946EF] flex-shrink-0" />
              <h3 className="font-cyber text-sm font-bold text-white tracking-wide">LIVE MODEL CATALOG</h3>
              <span className="text-[10px] font-mono text-slate-400">{totalModels} models cached</span>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Filter all models..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-black/70 border border-white/15 focus:border-[#D946EF] text-base sm:text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          </div>

          {providers.length === 0 ? (
            <p className="text-xs text-slate-400 font-sans">
              Add a provider to fetch its live model list. All models from each provider are shown here and in the model picker.
            </p>
          ) : catalogGroups.length === 0 ? (
            <p className="text-xs text-slate-400 font-sans">
              No models cached yet. Use TEST or MODELS on a provider to fetch its live catalog.
            </p>
          ) : (
            <div className="space-y-4">
              {catalogGroups.map(({ provider, entry, total, models }) => (
                <div key={provider.id} className="rounded-xl border border-white/10 bg-black/40 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/[0.03] border-b border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        if (!provider.enabled) {
                          showToast('Enable this provider first.', 'info');
                          return;
                        }
                        useShadowStore.getState().setView('settings');
                      }}
                      className="min-w-0 text-left cursor-default"
                    >
                      <span className="font-cyber font-bold text-xs text-white">{provider.name}</span>
                      <span className="ml-2 text-[10px] font-mono text-slate-400">
                        {models.length === total ? `${total} models` : `${models.length} of ${total} models`}
                      </span>
                    </button>
                    <span className="text-[10px] font-mono text-slate-500 truncate hidden sm:inline">{provider.baseUrl}</span>
                  </div>
                  {entry?.error && (
                    <div className="px-3 py-2 text-[11px] font-mono text-[#FF3399] break-words border-b border-white/5">
                      {entry.error}
                    </div>
                  )}
                  {models.length === 0 ? (
                    <div className="px-3 py-3 text-[11px] font-mono text-slate-500">No models match this filter.</div>
                  ) : (
                    <div className="max-h-80 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-px bg-white/5">
                      {models.map((m) => {
                        const isActive = activeModel?.providerId === provider.id && activeModel?.modelId === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={!provider.enabled}
                            onClick={() => {
                              setActiveModel({ providerId: provider.id, modelId: m.id });
                              showToast(`Active model set to ${m.id}.`, 'success');
                            }}
                            className={`text-left px-3 py-2 bg-[#0A0D11] transition-colors cursor-pointer disabled:cursor-not-allowed ${
                              isActive ? 'bg-[#00F5FF]/10' : 'hover:bg-white/5'
                            }`}
                          >
                            <span
                              className={`block text-[11px] font-mono break-all ${
                                isActive ? 'text-[#00F5FF] font-bold' : 'text-slate-200'
                              }`}
                            >
                              {m.id}
                            </span>
                            <span className="block text-[10px] font-mono text-slate-500 break-words mt-0.5">
                              {[
                                m.ownedBy,
                                m.contextLength ? `${m.contextLength.toLocaleString()} ctx` : '',
                                m.promptPrice ? `in ${m.promptPrice}` : '',
                                m.completionPrice ? `out ${m.completionPrice}` : '',
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'No extra metadata'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CyberPanel>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
          {/* Request routing + generation */}
          <CyberPanel corners={true} className="p-4 sm:p-6 space-y-5 border border-[#10B981]/30 bg-[#0A1512]/85">
            <h3 className="font-cyber text-sm font-bold text-white tracking-wide pb-3 border-b border-white/10 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#10B981] flex-shrink-0" />
              <span>REQUEST ROUTING & GENERATION</span>
            </h3>

            <div className="space-y-4 text-xs font-mono">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <span className="min-w-0">
                  <span className="text-white font-semibold block">ROUTE REQUESTS THROUGH PROXY</span>
                  <span className="text-[10px] text-slate-400 font-sans block mt-0.5 leading-relaxed">
                    Sends API calls to <code className="font-mono">/api/proxy</code> on this site, which forwards them to
                    your provider. This avoids browser CORS blocks (OpenAI, for example). If a direct call fails, the app
                    retries through the proxy automatically.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={settings.useProxy}
                  onChange={(e) => updateSettings({ useProxy: e.target.checked })}
                  className="w-5 h-5 accent-[#10B981] cursor-pointer flex-shrink-0 mt-0.5"
                />
              </label>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-white font-semibold">TEMPERATURE</span>
                  <span className="text-[#34D399]">{settings.temperature.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={settings.temperature}
                  onChange={(e) => updateSettings({ temperature: Number(e.target.value) })}
                  className="w-full accent-[#10B981] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>0 · precise</span>
                  <span>1 · balanced</span>
                  <span>2 · creative</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-white font-semibold block">DEFAULT SYSTEM PROMPT</span>
                <textarea
                  rows={5}
                  value={settings.defaultSystemPrompt}
                  onChange={(e) => updateSettings({ defaultSystemPrompt: e.target.value })}
                  className="w-full p-3 rounded-lg bg-black/70 border border-white/15 focus:border-[#00F5FF] text-slate-200 text-base sm:text-xs font-mono leading-relaxed focus:outline-none resize-y"
                />
                <span className="text-[10px] text-slate-500 font-sans block">
                  Used for new conversations. Edit it per conversation with the SYSTEM PROMPT button in the chat header.
                </span>
              </div>
            </div>
          </CyberPanel>

          {/* Theme + audio */}
          <div className="space-y-6">
            <CyberPanel corners={true} className="p-4 sm:p-6 space-y-5 border border-[#D946EF]/30 bg-[#140C18]/90">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D946EF]" />
                  <h3 className="font-cyber text-sm font-bold text-white tracking-wide">OLED THEME & ACCENT MATRIX</h3>
                </div>
                <span className="text-[10px] font-mono text-slate-400">DARK-ONLY PRO</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-cyber text-xs font-bold">
                {[
                  { id: 'obsidian-cyan', label: 'OBSIDIAN VOID // CYAN', accent: '#00F5FF', border: 'border-[#00F5FF]' },
                  { id: 'neon-magenta', label: 'CYBER NOIR // MAGENTA', accent: '#D946EF', border: 'border-[#D946EF]' },
                  { id: 'quantum-green', label: 'QUANTUM SHADOW // EMERALD', accent: '#10B981', border: 'border-[#10B981]' },
                  { id: 'imperial-gold', label: 'OVERSEER // GOLD', accent: '#F59E0B', border: 'border-[#F59E0B]' },
                ].map((theme) => {
                  const isActive = settings.themeVariant === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => {
                        themed(() => audio.playWarp());
                        updateSettings({ themeVariant: theme.id as typeof settings.themeVariant });
                      }}
                      className={`p-3.5 rounded-xl border text-left flex flex-col gap-2 transition-all cursor-pointer ${
                        isActive
                          ? `${theme.border} bg-white/10 text-white shadow-[0_0_20px_rgba(255,255,255,0.1)]`
                          : 'border-white/10 bg-black/40 text-slate-400 hover:bg-white/5 hover:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="w-4 h-4 rounded-full shadow-lg" style={{ backgroundColor: theme.accent }} />
                        {isActive && <span className="text-[10px] font-mono uppercase text-slate-300">ACTIVE</span>}
                      </div>
                      <span className="mt-1 text-[11px] tracking-wide break-words">{theme.label}</span>
                    </button>
                  );
                })}
              </div>
            </CyberPanel>

            <CyberPanel className="p-4 sm:p-6 space-y-4 border border-white/10 bg-[#111116]/90">
              <h3 className="font-cyber text-sm font-bold text-white tracking-wide pb-3 border-b border-white/10 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#00F5FF]" />
                <span>AUDIO & RENDERING</span>
              </h3>
              <div className="space-y-3.5 text-xs font-mono">
                {(
                  [
                    {
                      key: 'soundFx' as const,
                      title: 'SOUND FX',
                      desc: 'Short synthesized clicks and tones on actions.',
                    },
                    {
                      key: 'neuralBackground' as const,
                      title: 'NEURAL CANVAS BACKGROUND',
                      desc: 'Animated particle background. Turn off to save battery on phones.',
                    },
                    {
                      key: 'scanlineEffect' as const,
                      title: 'SCANLINE OVERLAY',
                      desc: 'Subtle CRT-style horizontal lines.',
                    },
                  ] as const
                ).map((item) => (
                  <label key={item.key} className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="min-w-0">
                      <span className="text-white font-semibold block">{item.title}</span>
                      <span className="text-[10px] text-slate-400 font-sans">{item.desc}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={settings[item.key]}
                      onChange={(e) => {
                        if (item.key === 'soundFx' && e.target.checked) audio.playClick(1200);
                        updateSettings({ [item.key]: e.target.checked });
                      }}
                      className="w-5 h-5 accent-[#00F5FF] cursor-pointer flex-shrink-0"
                    />
                  </label>
                ))}
              </div>
            </CyberPanel>
          </div>
        </div>

        {/* Data: export / import / reset */}
        <CyberPanel className="p-4 sm:p-6 space-y-4 border border-white/10 bg-[#111116]/90">
          <div className="flex items-center gap-2 pb-3 border-b border-white/10">
            <Save className="w-4 h-4 text-[#00F5FF]" />
            <h3 className="font-cyber text-sm font-bold text-white tracking-wide">BACKUP & RESET</h3>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <label className="flex items-center gap-2 text-xs text-slate-300 font-mono cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeKeys}
                  onChange={(e) => setIncludeKeys(e.target.checked)}
                  className="w-4 h-4 accent-[#00F5FF] cursor-pointer"
                />
                <span>Include API keys in the export file</span>
              </label>
              <p className="text-[11px] text-slate-400 font-sans">
                Exports settings, providers, orchestration presets and run history. By default API keys are removed.
                Import merges providers into the ones already here.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={handleExport}
                className="px-4 py-2.5 rounded-lg bg-[#00F5FF]/15 hover:bg-[#00F5FF]/25 text-[#00F5FF] border border-[#00F5FF]/40 text-xs font-cyber font-bold uppercase flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>EXPORT</span>
              </button>
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 text-xs font-cyber font-bold uppercase flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>IMPORT</span>
              </button>
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImportFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-slate-400 text-xs font-sans">
              Factory reset removes providers, keys, chats, runs and settings from this browser.
            </span>
            <div className="flex flex-wrap gap-2 flex-shrink-0">
              {confirmReset && (
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 text-[11px] font-cyber font-bold uppercase cursor-pointer"
                >
                  CANCEL
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    return;
                  }
                  resetToDefault();
                  setConfirmReset(false);
                  showToast('Factory reset done. All local data was cleared.', 'info');
                }}
                className={`px-4 py-2 rounded-lg border font-cyber font-bold text-[11px] uppercase cursor-pointer transition-colors ${
                  confirmReset
                    ? 'bg-[#FF007A] text-white border-[#FF007A]'
                    : 'bg-[#FF007A]/15 hover:bg-[#FF007A]/25 text-[#FF3399] border-[#FF007A]/40'
                }`}
              >
                {confirmReset ? 'YES, RESET EVERYTHING' : 'FACTORY RESET'}
              </button>
            </div>
          </div>
        </CyberPanel>
      </div>
    </div>
  );
};
