import React, { useEffect, useState } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { Eye, EyeOff, Key, RefreshCw, Trash2, X } from 'lucide-react';
import { normalizeBaseUrl } from '../../lib/openai';

const PRESETS = [
  { label: 'OpenAI', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', keyHint: 'sk-...' },
  { label: 'OpenRouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', keyHint: 'sk-or-...' },
  { label: 'Ollama (local)', name: 'Ollama', baseUrl: 'http://localhost:11434/v1', keyHint: 'not needed for local Ollama' },
  { label: 'LM Studio (local)', name: 'LM Studio', baseUrl: 'http://localhost:1234/v1', keyHint: 'not needed for LM Studio' },
  { label: 'Groq', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', keyHint: 'gsk_...' },
  { label: 'DeepSeek', name: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', keyHint: 'sk-...' },
  { label: 'Together', name: 'Together AI', baseUrl: 'https://api.together.xyz/v1', keyHint: '...' },
  { label: 'Mistral', name: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', keyHint: '...' },
  { label: 'xAI (Grok)', name: 'xAI', baseUrl: 'https://api.x.ai/v1', keyHint: 'xai-...' },
];

export const ProviderModal: React.FC = () => {
  const { providerModal, providers, catalog, closeProviderModal, addProvider, updateProvider, deleteProvider, showToast } = useShadowStore();
  const editing = providerModal.open && providerModal.providerId ? providers.find((p) => p.id === providerModal.providerId) : null;

  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [extraHeaders, setExtraHeaders] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!providerModal.open) return;
    setError(null);
    setConfirmDelete(false);
    setShowKey(false);
    setBusy(false);
    if (editing) {
      setName(editing.name);
      setBaseUrl(editing.baseUrl);
      setApiKey(editing.apiKey);
      setExtraHeaders(editing.extraHeaders);
      setDefaultModel(editing.defaultModel);
      setEnabled(editing.enabled);
    } else {
      setName('');
      setBaseUrl('');
      setApiKey('');
      setExtraHeaders('');
      setDefaultModel('');
      setEnabled(true);
    }
  }, [providerModal.open, editing]);

  if (!providerModal.open) return null;

  const cachedModels = editing ? catalog[editing.id]?.models ?? [] : [];
  const normalizedPreview = (() => {
    try {
      if (!baseUrl.trim()) return '';
      return normalizeBaseUrl(baseUrl);
    } catch {
      return '';
    }
  })();

  const handleSave = async () => {
    setError(null);
    if (!baseUrl.trim()) {
      setError('Base URL is required. Example: https://api.openai.com/v1');
      return;
    }
    let normalized = '';
    try {
      normalized = normalizeBaseUrl(baseUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid base URL.');
      return;
    }
    if (!normalized) {
      setError('Invalid base URL.');
      return;
    }
    setBusy(true);
    try {
      const input = { name, baseUrl, apiKey, extraHeaders, defaultModel, enabled };
      if (editing) {
        await updateProvider(editing.id, input);
        showToast(
          enabled ? `Provider "${name.trim() || editing.name}" updated. Refreshing models...` : `Provider "${name.trim() || editing.name}" updated (disabled).`,
          'success'
        );
      } else {
        const id = await addProvider(input);
        showToast(enabled ? `Provider added. Fetching its model list...` : 'Provider added (disabled).', 'success');
        if (defaultModel.trim()) {
          useShadowStore.getState().setActiveModel({ providerId: id, modelId: defaultModel.trim() });
        }
      }
      closeProviderModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the provider.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = () => {
    if (!editing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteProvider(editing.id);
    showToast(`Provider "${editing.name}" deleted.`, 'info');
    closeProviderModal();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) closeProviderModal();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] obsidian-glass rounded-t-2xl sm:rounded-2xl border border-[#00F5FF]/45 flex flex-col overflow-hidden bg-[#0B1116] shadow-[0_20px_60px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-[#00F5FF]/15 text-[#00F5FF] border border-[#00F5FF]/30 flex-shrink-0">
              <Key className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-cyber font-bold text-sm text-white tracking-wider truncate">
                {editing ? 'EDIT PROVIDER' : 'ADD PROVIDER'}
              </h2>
              <p className="text-[10px] font-mono text-slate-400">OpenAI-compatible API · keys stay in this browser</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeProviderModal}
            disabled={busy}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer flex-shrink-0"
            aria-label="Close provider editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs font-mono">
          {!editing && (
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block mb-1.5">Quick fill</span>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setName(preset.name);
                      setBaseUrl(preset.baseUrl);
                      setError(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-[#00F5FF]/15 border border-white/10 hover:border-[#00F5FF]/40 text-[11px] text-slate-200 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-500 mt-1.5 font-sans">
                Quick fill only sets the name and base URL. Enter your own API key.
              </p>
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-slate-300 uppercase font-bold text-[11px]">Display name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. OpenAI, OpenRouter, Local Ollama"
              className="w-full px-3 py-2.5 rounded-lg bg-black/70 border border-white/15 focus:border-[#00F5FF] text-slate-100 text-base sm:text-xs focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-slate-300 uppercase font-bold text-[11px]">Base URL <span className="text-[#FF3399]">*</span></span>
            <input
              type="url"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="w-full px-3 py-2.5 rounded-lg bg-black/70 border border-white/15 focus:border-[#00F5FF] text-slate-100 text-base sm:text-xs focus:outline-none"
            />
            {normalizedPreview && normalizedPreview !== baseUrl.trim() && (
              <span className="text-[10px] text-slate-500 block break-all">Will be saved as: {normalizedPreview}</span>
            )}
            <span className="text-[10px] text-slate-500 font-sans block">
              With or without /v1 both work. Examples: https://api.openai.com/v1 · https://openrouter.ai/api/v1 · http://localhost:11434/v1
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-slate-300 uppercase font-bold text-[11px]">API key</span>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your provider API key"
                className="w-full pl-3 pr-11 py-2.5 rounded-lg bg-black/70 border border-white/15 focus:border-[#00F5FF] text-slate-100 text-base sm:text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded text-slate-400 hover:text-white cursor-pointer"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <span className="text-[10px] text-slate-500 font-sans block">
              Sent only to this provider (directly or through the /api/proxy pass-through). Never stored on a server.
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-slate-300 uppercase font-bold text-[11px]">Default model (optional)</span>
            <input
              type="text"
              list="provider-cached-models"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={defaultModel}
              onChange={(e) => setDefaultModel(e.target.value)}
              placeholder="e.g. gpt-4o-mini, or leave empty"
              className="w-full px-3 py-2.5 rounded-lg bg-black/70 border border-white/15 focus:border-[#00F5FF] text-slate-100 text-base sm:text-xs focus:outline-none"
            />
            <datalist id="provider-cached-models">
              {cachedModels.map((m) => (
                <option key={m.id} value={m.id} />
              ))}
            </datalist>
            <span className="text-[10px] text-slate-500 font-sans block">
              Used when this provider is picked as the default. You can still choose any model from the catalog.
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-slate-300 uppercase font-bold text-[11px]">Extra headers (optional)</span>
            <textarea
              rows={3}
              value={extraHeaders}
              onChange={(e) => setExtraHeaders(e.target.value)}
              placeholder={'X-Custom-Header: value\nAnother-Header: value'}
              className="w-full px-3 py-2.5 rounded-lg bg-black/70 border border-white/15 focus:border-[#00F5FF] text-slate-100 text-base sm:text-xs focus:outline-none resize-y leading-relaxed"
            />
            <span className="text-[10px] text-slate-500 font-sans block">
              One header per line as <code className="text-slate-300">Name: Value</code>. OpenRouter Referer and Title headers are added automatically.
            </span>
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-black/50 border border-white/10 cursor-pointer">
            <span>
              <span className="text-white font-semibold block">Enable this provider</span>
              <span className="text-[10px] text-slate-500 font-sans">Disabled providers are hidden from the model picker and skipped.</span>
            </span>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-5 h-5 accent-[#00F5FF] cursor-pointer flex-shrink-0"
            />
          </label>

          {error && (
            <div className="p-3 rounded-lg bg-[#FF007A]/10 border border-[#FF007A]/35 text-[#FF3399] text-[11px] font-mono break-words">
              {error}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-t border-white/10 bg-black/40 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          {editing ? (
            <button
              type="button"
              onClick={handleDelete}
              className={`px-3 py-2.5 rounded-lg border text-[11px] font-cyber font-bold uppercase flex items-center gap-1.5 cursor-pointer transition-colors ${
                confirmDelete
                  ? 'bg-[#FF007A] text-white border-[#FF007A]'
                  : 'bg-[#FF007A]/10 text-[#FF3399] border-[#FF007A]/35 hover:bg-[#FF007A]/20'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{confirmDelete ? 'CONFIRM DELETE' : 'DELETE'}</span>
            </button>
          ) : (
            <span className="text-[10px] font-mono text-slate-500">Models load after you save.</span>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] font-cyber uppercase cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={closeProviderModal}
              disabled={busy}
              className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] font-cyber font-bold uppercase cursor-pointer disabled:opacity-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={busy}
              className="px-5 py-2.5 rounded-lg bg-[#00F5FF] hover:bg-white text-black text-[11px] font-cyber font-extrabold uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-[0_0_18px_rgba(0,245,255,0.4)] disabled:opacity-50"
            >
              {busy && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{editing ? 'SAVE CHANGES' : 'ADD PROVIDER'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
