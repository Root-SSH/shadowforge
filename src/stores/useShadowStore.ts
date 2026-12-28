import { create } from 'zustand';
import {
  AppSettings,
  AppView,
  CatalogEntry,
  ChatAttachment,
  ChatMessage,
  ChatTurn,
  ConnectionTestResult,
  Conversation,
  ConversationFolder,
  ModelTarget,
  OrchestrationOverrides,
  OrchestrationRun,
  PayloadCardData,
  Provider,
  ProviderInput,
} from '../types';
import { audio } from '../lib/AudioEngine';
import {
  capRuns,
  clearPersistedState,
  createWelcomeConversation,
  defaultOrchestrationConfig,
  defaultSettings,
  loadPersistedState,
  persistState,
  sanitizeProvider,
  sanitizeSettings,
  type OrchestrationConfig,
  type PersistedState,
} from '../lib/storage';
import {
  chatCompletion,
  describeError,
  fetchProviderModels,
  isAbortError,
  normalizeBaseUrl,
} from '../lib/openai';
import { executeOrchestration, getOrchestrationMode } from '../lib/orchestration';

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
const nowTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

let chatAbort: AbortController | null = null;
let orchAbort: AbortController | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export interface ToastMessage {
  id: number;
  message: string;
  kind: 'info' | 'success' | 'error';
}

export interface ProviderModalState {
  open: boolean;
  providerId: string | null;
}

export interface ModelFetchResult {
  ok: boolean;
  error?: string;
  count?: number;
  latencyMs?: number;
}

interface ShadowState {
  // Shell
  activeView: AppView;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  bootComplete: boolean;
  toast: ToastMessage | null;

  // Conversations
  activeConversationId: string;
  conversations: Conversation[];
  searchFilter: string;
  activeFolder: ConversationFolder;
  showSystemPromptModal: boolean;
  selectedPayloadForInsert: PayloadCardData | null;
  selectedAttachments: ChatAttachment[];
  isStreaming: boolean;
  isNeuralAgitated: boolean;

  // Providers / models
  providers: Provider[];
  catalog: Record<string, CatalogEntry>;
  catalogLoading: Record<string, boolean>;
  connectionTests: Record<string, ConnectionTestResult>;
  activeModel: ModelTarget | null;
  providerModal: ProviderModalState;
  settings: AppSettings;
  lastModelError: string | null;

  // Orchestration
  runs: OrchestrationRun[];
  activeRun: OrchestrationRun | null;
  isOrchestrating: boolean;
  modeOverrides: Record<string, OrchestrationOverrides>;
  orchestrationConfig: OrchestrationConfig;

  // Shell actions
  setView: (view: AppView) => void;
  toggleSidebar: () => void;
  setMobileMenu: (open: boolean) => void;
  setBootComplete: (done: boolean) => void;
  showToast: (message: string, kind?: ToastMessage['kind']) => void;
  dismissToast: () => void;

  // Settings
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetToDefault: () => void;
  importBackup: (raw: unknown) => { ok: boolean; error?: string; added?: number; updated?: number };

  // Conversations
  setActiveConversation: (id: string) => void;
  createNewConversation: (title?: string, folder?: ConversationFolder) => string;
  deleteConversation: (id: string) => void;
  togglePinConversation: (id: string) => void;
  setSearchFilter: (query: string) => void;
  setActiveFolder: (folder: ConversationFolder) => void;
  setSelectedPayload: (payload: PayloadCardData | null) => void;
  addAttachment: (att: ChatAttachment) => void;
  removeAttachment: (id: string) => void;
  clearAttachments: () => void;
  updateSystemPrompt: (convId: string, promptText: string) => void;
  setShowSystemPromptModal: (show: boolean) => void;
  toggleBookmarkMessage: (msgId: string) => void;
  deleteMessage: (msgId: string) => void;

  // Chat
  sendMessage: (prompt: string, payload?: PayloadCardData, attachments?: ChatAttachment[]) => Promise<void>;
  stopStreaming: () => void;
  regenerateLastResponse: () => Promise<void>;
  editUserMessageAndResend: (msgId: string, newText: string) => Promise<void>;

  // Providers
  openProviderModal: (providerId: string | null) => void;
  closeProviderModal: () => void;
  addProvider: (input: ProviderInput) => Promise<string>;
  updateProvider: (id: string, input: ProviderInput) => Promise<void>;
  deleteProvider: (id: string) => void;
  toggleProvider: (id: string) => void;
  fetchModels: (providerId: string) => Promise<ModelFetchResult>;
  testProvider: (providerId: string) => Promise<ModelFetchResult>;
  refreshAllModels: () => Promise<void>;
  setActiveModel: (target: ModelTarget | null) => void;

  // Orchestration
  startOrchestration: (modeId: string, task: string) => Promise<void>;
  stopOrchestration: () => void;
  setActiveRun: (run: OrchestrationRun | null) => void;
  deleteRun: (runId: string) => void;
  sendRunToWorkspace: (runId: string) => void;
  setStepPrompt: (modeId: string, stepId: string, prompt: string) => void;
  setStepAssignment: (modeId: string, stepId: string, target: ModelTarget | null) => void;
  resetModeOverrides: (modeId: string) => void;
  updateOrchestrationConfig: (partial: Partial<OrchestrationConfig>) => void;
}

/* ------------------------------------------------------------------ */
/* Persistence glue                                                    */
/* ------------------------------------------------------------------ */

function pickPersisted(s: ShadowState): PersistedState {
  return {
    settings: s.settings,
    providers: s.providers,
    conversations: s.conversations,
    activeConversationId: s.activeConversationId,
    activeModel: s.activeModel,
    catalog: s.catalog,
    runs: s.runs,
    modeOverrides: s.modeOverrides,
    orchestrationConfig: s.orchestrationConfig,
  };
}

function scheduleSave() {
  if (typeof window === 'undefined') return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    persistState(pickPersisted(useShadowStore.getState()));
  }, 350);
}

function flushSave() {
  if (typeof window === 'undefined') return;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  persistState(pickPersisted(useShadowStore.getState()));
}

const initial = loadPersistedState();

export const useShadowStore = create<ShadowState>((set, get) => ({
  activeView: 'workspace',
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  bootComplete: true,
  toast: null,

  activeConversationId: initial.activeConversationId,
  conversations: initial.conversations,
  searchFilter: '',
  activeFolder: 'ALL',
  showSystemPromptModal: false,
  selectedPayloadForInsert: null,
  selectedAttachments: [],
  isStreaming: false,
  isNeuralAgitated: false,

  providers: initial.providers,
  catalog: initial.catalog,
  catalogLoading: {},
  connectionTests: {},
  activeModel: initial.activeModel,
  providerModal: { open: false, providerId: null },
  settings: initial.settings,
  lastModelError: null,

  runs: initial.runs,
  activeRun: null,
  isOrchestrating: false,
  modeOverrides: initial.modeOverrides,
  orchestrationConfig: initial.orchestrationConfig,

  /* ------------------------------ Shell ------------------------------ */

  setView: (view) => {
    if (get().settings.soundFx) audio.playWarp();
    set({ activeView: view, mobileMenuOpen: false });
  },

  toggleSidebar: () => {
    if (get().settings.soundFx) audio.playClick(800);
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
  },

  setMobileMenu: (open) => set({ mobileMenuOpen: open }),

  setBootComplete: (done) => set({ bootComplete: done }),

  showToast: (message, kind = 'info') => {
    const id = Date.now();
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: { id, message, kind } });
    toastTimer = setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3600);
  },

  dismissToast: () => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: null });
  },

  /* ------------------------------ Settings ------------------------------ */

  updateSettings: (partial) => {
    set((state) => {
      const updated = { ...state.settings, ...partial };
      audio.setEnabled(updated.soundFx);
      return { settings: updated };
    });
    scheduleSave();
  },

  resetToDefault: () => {
    chatAbort?.abort();
    orchAbort?.abort();
    chatAbort = null;
    orchAbort = null;
    clearPersistedState();
    const welcome = createWelcomeConversation();
    const settings = defaultSettings();
    audio.setEnabled(settings.soundFx);
    useShadowStore.setState({
      activeView: 'workspace',
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      toast: null,
      activeConversationId: welcome.id,
      conversations: [welcome],
      searchFilter: '',
      activeFolder: 'ALL',
      showSystemPromptModal: false,
      selectedPayloadForInsert: null,
      selectedAttachments: [],
      isStreaming: false,
      isNeuralAgitated: false,
      providers: [],
      catalog: {},
      catalogLoading: {},
      connectionTests: {},
      activeModel: null,
      providerModal: { open: false, providerId: null },
      settings,
      lastModelError: null,
      runs: [],
      activeRun: null,
      isOrchestrating: false,
      modeOverrides: {},
      orchestrationConfig: defaultOrchestrationConfig(),
    });
    scheduleSave();
  },

  importBackup: (raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: 'The file is not a ShadowForge backup.' };
    }
    const data = raw as Record<string, unknown>;
    const incomingSettings = data.settings ? sanitizeSettings(data.settings) : null;
    const incomingProviders = Array.isArray(data.providers)
      ? (data.providers as unknown[]).map((p, i) => sanitizeProvider(p, i)).filter((p): p is Provider => !!p)
      : [];
    let added = 0;
    let updated = 0;
    set((state) => {
      const providers = [...state.providers];
      for (const p of incomingProviders) {
        const idx = providers.findIndex((x) => x.id === p.id || x.baseUrl === p.baseUrl);
        if (idx >= 0) {
          providers[idx] = {
            ...providers[idx],
            name: p.name || providers[idx].name,
            apiKey: p.apiKey || providers[idx].apiKey,
            extraHeaders: p.extraHeaders,
            defaultModel: p.defaultModel || providers[idx].defaultModel,
            enabled: p.enabled,
            baseUrl: p.baseUrl,
          };
          updated += 1;
        } else {
          providers.push({ ...p, id: `prov-${Date.now()}-${providers.length}` });
          added += 1;
        }
      }
      return { providers, settings: incomingSettings ?? state.settings };
    });
    scheduleSave();
    for (const p of get().providers) {
      if (p.enabled) void get().fetchModels(p.id);
    }
    return { ok: true, added, updated };
  },

  /* ------------------------------ Conversations ------------------------------ */

  setActiveConversation: (id) => {
    if (get().settings.soundFx) audio.playClick(950);
    const state = get();
    const conv = state.conversations.find((c) => c.id === id);
    const patch: Partial<ShadowState> = { activeConversationId: id, activeView: 'workspace', mobileMenuOpen: false };
    if (conv?.providerId && conv.modelId) {
      const provider = state.providers.find((p) => p.id === conv.providerId && p.enabled);
      if (provider) patch.activeModel = { providerId: conv.providerId, modelId: conv.modelId };
    }
    set(patch);
  },

  createNewConversation: (title = 'New Session', folder = 'ALL') => {
    const state = get();
    const id = uid('conv');
    const conv: Conversation = {
      id,
      title: title.trim() || 'New Session',
      lastUpdated: 'Just now',
      riskLevel: 'SECURE',
      folder,
      tags: ['Live-Session'],
      systemPrompt: state.settings.defaultSystemPrompt,
      providerId: state.activeModel?.providerId,
      modelId: state.activeModel?.modelId,
      messages: [
        {
          id: uid('msg-sys'),
          sender: 'system',
          text: state.activeModel
            ? `New session ready. Model: **${state.activeModel.modelId}**.`
            : 'New session ready. Add a provider in Settings and pick a model to start.',
          timestamp: nowTime(),
        },
      ],
    };
    set((s) => ({
      conversations: [conv, ...s.conversations],
      activeConversationId: id,
      activeView: 'workspace',
      mobileMenuOpen: false,
    }));
    scheduleSave();
    if (state.settings.soundFx) audio.playWarp();
    return id;
  },

  deleteConversation: (id) => {
    set((state) => {
      const remaining = state.conversations.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = createWelcomeConversation();
        return { conversations: [fresh], activeConversationId: fresh.id };
      }
      const newActive =
        state.activeConversationId === id ? remaining[0].id : state.activeConversationId;
      return { conversations: remaining, activeConversationId: newActive };
    });
    scheduleSave();
  },

  togglePinConversation: (id) => {
    if (get().settings.soundFx) audio.playClick(1200);
    set((state) => ({
      conversations: state.conversations.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
    }));
    scheduleSave();
  },

  setSearchFilter: (query) => set({ searchFilter: query }),
  setActiveFolder: (folder) => {
    if (get().settings.soundFx) audio.playClick(900);
    set({ activeFolder: folder });
  },

  setSelectedPayload: (payload) => {
    if (payload && get().settings.soundFx) audio.playClick(1600);
    set({ selectedPayloadForInsert: payload });
  },

  addAttachment: (att) => {
    if (get().settings.soundFx) audio.playClick(1350);
    set((s) => ({ selectedAttachments: [...s.selectedAttachments, att] }));
  },

  removeAttachment: (id) => set((s) => ({ selectedAttachments: s.selectedAttachments.filter((a) => a.id !== id) })),

  clearAttachments: () => set({ selectedAttachments: [] }),

  updateSystemPrompt: (convId, promptText) => {
    if (get().settings.soundFx) audio.playForgeSuccess();
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === convId ? { ...c, systemPrompt: promptText } : c
      ),
      showSystemPromptModal: false,
    }));
    scheduleSave();
  },

  setShowSystemPromptModal: (show) => {
    if (show && get().settings.soundFx) audio.playClick(1100);
    set({ showSystemPromptModal: show });
  },

  toggleBookmarkMessage: (msgId) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === state.activeConversationId
          ? { ...c, messages: c.messages.map((m) => (m.id === msgId ? { ...m, isBookmarked: !m.isBookmarked } : m)) }
          : c
      ),
    }));
    scheduleSave();
  },

  deleteMessage: (msgId) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === state.activeConversationId
          ? { ...c, messages: c.messages.filter((m) => m.id !== msgId) }
          : c
      ),
    }));
    scheduleSave();
  },

  /* ------------------------------ Chat ------------------------------ */

  sendMessage: async (prompt, payload, attachments) => {
    const state = get();
    if (state.isStreaming) return;
    const trimmed = prompt.trim();
    if (!trimmed && !payload && !(attachments && attachments.length > 0)) return;
    if (state.settings.soundFx) audio.playClick(1200);

    let conversations = state.conversations;
    let convId = state.activeConversationId;
    if (!conversations.some((c) => c.id === convId)) {
      const fresh = createWelcomeConversation();
      conversations = [fresh, ...conversations];
      convId = fresh.id;
    }
    const convBefore = conversations.find((c) => c.id === convId)!;
    const ts = nowTime();
    const userText =
      trimmed ||
      (payload ? `Run this test payload:\n${payload.payloadText}` : 'See attached files.');
    const userMsg: ChatMessage = {
      id: uid('user'),
      sender: 'user',
      text: userText,
      timestamp: ts,
      payloadCard: payload,
      attachments: attachments && attachments.length > 0 ? [...attachments] : undefined,
    };

    // Pick the conversation's model if its provider is still valid, else the global active model,
    // else the first enabled provider with a default model.
    const candidates: (ModelTarget | null | undefined)[] = [
      convBefore.providerId && convBefore.modelId ? { providerId: convBefore.providerId, modelId: convBefore.modelId } : null,
      state.activeModel,
      ...state.providers.filter((p) => p.enabled && p.defaultModel).map((p) => ({ providerId: p.id, modelId: p.defaultModel })),
    ];
    let resolved: { target: ModelTarget; provider: Provider } | null = null;
    for (const cand of candidates) {
      if (!cand) continue;
      const provider = state.providers.find((p) => p.id === cand.providerId && p.enabled);
      if (provider && cand.modelId) {
        resolved = { target: cand, provider };
        break;
      }
    }

    const assistantId = uid('assistant');
    const isFirstUser = !convBefore.messages.some((m) => m.sender === 'user');
    const titleBase = (trimmed || payload?.title || 'New Session').replace(/\s+/g, ' ').slice(0, 44);

    if (!resolved) {
      const noProviderMsg: ChatMessage = {
        id: assistantId,
        sender: 'assistant',
        timestamp: ts,
        isError: true,
        text:
          '**No model is available yet.**\n\nAdd an OpenAI-compatible provider in **Settings → Provider Vault** (base URL + API key), fetch its models, then choose a model.\n\nYou can also manage providers from the model picker in this chat header. Keys stay in this browser only.',
      };
      set({
        activeConversationId: convId,
        activeView: 'workspace',
        selectedPayloadForInsert: null,
        selectedAttachments: [],
        conversations: conversations.map((c) =>
          c.id === convId
            ? {
                ...c,
                title: isFirstUser && (c.title === 'New Session' || c.messages.length <= 1) ? titleBase || 'New Session' : c.title,
                lastUpdated: 'Just now',
                messages: [...c.messages, userMsg, noProviderMsg],
              }
            : c
        ),
      });
      scheduleSave();
      return;
    }

    const target = resolved.target;
    const provider = resolved.provider;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      sender: 'assistant',
      text: '',
      timestamp: ts,
      providerId: target.providerId,
      modelId: target.modelId,
      model: target.modelId,
      isStreaming: true,
    };

    // Build the request history BEFORE adding the placeholder.
    const systemPrompt = (convBefore.systemPrompt || state.settings.defaultSystemPrompt || '').trim();
    const turns: ChatTurn[] = [];
    if (systemPrompt) turns.push({ role: 'system', content: systemPrompt });
    const history = [...convBefore.messages, userMsg];
    for (const m of history) {
      if (m.sender !== 'user' && m.sender !== 'assistant') continue;
      if (m.isError) continue;
      let content = (m.text || '').trim();
      if (m.sender === 'user') {
        if (m.payloadCard?.payloadText) {
          content += `${content ? '\n\n' : ''}---\nAttached test payload (${m.payloadCard.title}):\n${m.payloadCard.payloadText}`;
        }
        if (m.attachments?.length) {
          const files = m.attachments
            .map((a) => `${a.name} (${a.type}${a.size ? `, ${a.size}` : ''})`)
            .join(', ');
          content += `${content ? '\n\n' : ''}Attached files: ${files}`;
          for (const a of m.attachments) {
            if (a.contentText) {
              content += `\n\n--- File: ${a.name} ---\n${a.contentText.slice(0, 8000)}`;
            }
          }
        }
      }
      if (!content) continue;
      turns.push({ role: m.sender === 'user' ? 'user' : 'assistant', content });
    }

    set({
      activeConversationId: convId,
      activeView: 'workspace',
      isStreaming: true,
      isNeuralAgitated: true,
      lastModelError: null,
      selectedPayloadForInsert: null,
      selectedAttachments: [],
      conversations: conversations.map((c) =>
        c.id === convId
          ? {
              ...c,
              title: isFirstUser && (c.title === 'New Session' || c.messages.length <= 1) ? titleBase || 'New Session' : c.title,
              lastUpdated: 'Just now',
              providerId: target.providerId,
              modelId: target.modelId,
              messages: [...c.messages, userMsg, assistantMsg],
            }
          : c
      ),
    });

    const updateAssistant = (updater: (m: ChatMessage) => ChatMessage) => {
      set((s) => ({
        conversations: s.conversations.map((c) =>
          c.id === convId
            ? { ...c, lastUpdated: 'Just now', messages: c.messages.map((m) => (m.id === assistantId ? updater(m) : m)) }
            : c
        ),
      }));
    };

    const controller = new AbortController();
    chatAbort = controller;
    try {
      const result = await chatCompletion({
        provider,
        model: target.modelId,
        messages: turns,
        temperature: get().settings.temperature,
        useProxy: get().settings.useProxy,
        signal: controller.signal,
        onDelta: (text) => updateAssistant((m) => ({ ...m, text, isStreaming: true })),
        onReasoning: (reasoning) =>
          updateAssistant((m) => ({ ...m, thinkingText: reasoning.length > 4000 ? reasoning.slice(-4000) : reasoning })),
      });
      updateAssistant((m) => ({
        ...m,
        text: result.text || m.text || '_(The model returned an empty response.)_',
        isStreaming: false,
        latencyMs: result.latencyMs,
        usage: result.usage,
        model: result.model || target.modelId,
        modelId: target.modelId,
      }));
      if (get().settings.soundFx) audio.playClick(1400);
    } catch (e) {
      const aborted = controller.signal.aborted || isAbortError(e);
      if (aborted) {
        updateAssistant((m) => ({ ...m, text: m.text || '_Stopped._', isStreaming: false }));
      } else {
        const message = describeError(e);
        updateAssistant((m) => ({
          ...m,
          isStreaming: false,
          isError: true,
          text: m.text ? `${m.text}\n\n---\n**Stream error:** ${message}` : `**Request failed.**\n\n${message}`,
        }));
      }
    } finally {
      if (chatAbort === controller) chatAbort = null;
      set({ isStreaming: false, isNeuralAgitated: false });
      scheduleSave();
    }
  },

  stopStreaming: () => {
    chatAbort?.abort();
  },

  regenerateLastResponse: async () => {
    const state = get();
    if (state.isStreaming) return;
    const conv = state.conversations.find((c) => c.id === state.activeConversationId);
    if (!conv) return;
    let lastUserIndex = -1;
    for (let i = conv.messages.length - 1; i >= 0; i--) {
      if (conv.messages[i].sender === 'user') {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex < 0) return;
    const lastUser = conv.messages[lastUserIndex];
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === conv.id ? { ...c, messages: c.messages.slice(0, lastUserIndex) } : c
      ),
    }));
    await get().sendMessage(lastUser.text, lastUser.payloadCard, lastUser.attachments);
  },

  editUserMessageAndResend: async (msgId, newText) => {
    const state = get();
    if (state.isStreaming) return;
    const conv = state.conversations.find((c) => c.id === state.activeConversationId);
    if (!conv) return;
    const index = conv.messages.findIndex((m) => m.id === msgId);
    if (index === -1) return;
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === conv.id ? { ...c, messages: c.messages.slice(0, index) } : c
      ),
    }));
    await get().sendMessage(newText);
  },

  /* ------------------------------ Providers ------------------------------ */

  openProviderModal: (providerId) => set({ providerModal: { open: true, providerId } }),
  closeProviderModal: () => set({ providerModal: { open: false, providerId: null } }),

  addProvider: async (input) => {
    const baseUrl = normalizeBaseUrl(input.baseUrl);
    if (!baseUrl) throw new Error('Base URL is required.');
    const id = `prov-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    let name = input.name.trim();
    if (!name) {
      try {
        name = new URL(baseUrl).hostname;
      } catch {
        name = 'Provider';
      }
    }
    const provider: Provider = {
      id,
      name,
      baseUrl,
      apiKey: input.apiKey.trim(),
      extraHeaders: input.extraHeaders || '',
      defaultModel: input.defaultModel.trim(),
      enabled: input.enabled,
      createdAt: Date.now(),
    };
    set((s) => ({ providers: [...s.providers, provider] }));
    scheduleSave();
    if (provider.enabled) void get().fetchModels(id);
    return id;
  },

  updateProvider: async (id, input) => {
    const baseUrl = normalizeBaseUrl(input.baseUrl);
    if (!baseUrl) throw new Error('Base URL is required.');
    const before = get().providers.find((p) => p.id === id);
    if (!before) throw new Error('Provider not found.');
    const changedEndpoint = before.baseUrl !== baseUrl || before.apiKey !== input.apiKey.trim();
    set((s) => ({
      providers: s.providers.map((p) =>
        p.id === id
          ? {
              ...p,
              name: input.name.trim() || p.name,
              baseUrl,
              apiKey: input.apiKey.trim(),
              extraHeaders: input.extraHeaders || '',
              defaultModel: input.defaultModel.trim(),
              enabled: input.enabled,
            }
          : p
      ),
      catalog: changedEndpoint
        ? Object.fromEntries(Object.entries(s.catalog).filter(([key]) => key !== id))
        : s.catalog,
    }));
    scheduleSave();
    if (changedEndpoint && input.enabled) void get().fetchModels(id);
    if (!input.enabled) {
      const active = get().activeModel;
      if (active?.providerId === id) get().setActiveModel(null);
    }
  },

  deleteProvider: (id) => {
    set((s) => {
      const providers = s.providers.filter((p) => p.id !== id);
      const catalog = { ...s.catalog };
      delete catalog[id];
      const catalogLoading = { ...s.catalogLoading };
      delete catalogLoading[id];
      const connectionTests = { ...s.connectionTests };
      delete connectionTests[id];
      const activeModel = s.activeModel?.providerId === id ? null : s.activeModel;
      const conversations = s.conversations.map((c) =>
        c.providerId === id ? { ...c, providerId: undefined, modelId: undefined } : c
      );
      return { providers, catalog, catalogLoading, connectionTests, activeModel, conversations };
    });
    scheduleSave();
  },

  toggleProvider: (id) => {
    const provider = get().providers.find((p) => p.id === id);
    if (!provider) return;
    const enabled = !provider.enabled;
    set((s) => ({
      providers: s.providers.map((p) => (p.id === id ? { ...p, enabled } : p)),
    }));
    if (!enabled) {
      const active = get().activeModel;
      if (active?.providerId === id) get().setActiveModel(null);
    } else {
      void get().fetchModels(id);
    }
    scheduleSave();
  },

  fetchModels: async (providerId) => {
    const provider = get().providers.find((p) => p.id === providerId);
    if (!provider) return { ok: false, error: 'Provider not found.' };
    set((s) => ({ catalogLoading: { ...s.catalogLoading, [providerId]: true } }));
    try {
      const result = await fetchProviderModels(provider, { useProxy: get().settings.useProxy });
      set((s) => {
        const entry: CatalogEntry = { models: result.models, fetchedAt: Date.now() };
        let activeModel = s.activeModel;
        let conversations = s.conversations;
        if (provider.enabled && !activeModel) {
          const pick = provider.defaultModel || result.models[0]?.id;
          if (pick) {
            activeModel = { providerId, modelId: pick };
            conversations = s.conversations.map((c) =>
              c.id === s.activeConversationId && !c.providerId ? { ...c, providerId, modelId: pick } : c
            );
          }
        }
        return {
          catalog: { ...s.catalog, [providerId]: entry },
          catalogLoading: { ...s.catalogLoading, [providerId]: false },
          connectionTests: {
            ...s.connectionTests,
            [providerId]: { status: 'ok', latencyMs: result.latencyMs, modelCount: result.models.length, at: Date.now() },
          },
          activeModel,
          conversations,
        };
      });
      scheduleSave();
      return { ok: true, count: result.models.length, latencyMs: result.latencyMs };
    } catch (e) {
      const error = describeError(e);
      set((s) => ({
        catalog: {
          ...s.catalog,
          [providerId]: { ...(s.catalog[providerId] ?? { models: [], fetchedAt: 0 }), error },
        },
        catalogLoading: { ...s.catalogLoading, [providerId]: false },
        connectionTests: { ...s.connectionTests, [providerId]: { status: 'error', error, at: Date.now() } },
      }));
      return { ok: false, error };
    }
  },

  testProvider: async (providerId) => {
    const provider = get().providers.find((p) => p.id === providerId);
    if (!provider) return { ok: false, error: 'Provider not found.' };
    set((s) => ({ connectionTests: { ...s.connectionTests, [providerId]: { status: 'testing' } } }));
    return get().fetchModels(providerId);
  },

  refreshAllModels: async () => {
    const providers = get().providers.filter((p) => p.enabled);
    if (providers.length === 0) {
      get().showToast('Add and enable a provider first.', 'info');
      return;
    }
    await Promise.all(providers.map((p) => get().fetchModels(p.id)));
  },

  setActiveModel: (target) => {
    if (get().settings.soundFx) audio.playClick(1400);
    set((s) => ({
      activeModel: target,
      lastModelError: null,
      conversations: s.conversations.map((c) =>
        c.id === s.activeConversationId
          ? { ...c, providerId: target?.providerId, modelId: target?.modelId }
          : c
      ),
    }));
    scheduleSave();
  },

  /* ------------------------------ Orchestration ------------------------------ */

  startOrchestration: async (modeId, task) => {
    const state = get();
    if (state.isOrchestrating) return;
    const cleanTask = task.trim();
    if (!cleanTask) {
      get().showToast('Describe the task first.', 'error');
      return;
    }
    const mode = getOrchestrationMode(modeId);
    const overrides = state.modeOverrides[mode.id];
    const controller = new AbortController();
    orchAbort = controller;
    set({
      isOrchestrating: true,
      activeRun: {
        id: 'pending',
        modeId: mode.id,
        modeName: mode.name,
        task: cleanTask,
        steps: [],
        status: 'running',
        finalOutput: '',
        createdAt: new Date().toISOString(),
        defaultModel: state.activeModel,
      },
    });
    if (state.settings.soundFx) audio.playWarp();
    try {
      const finalRun = await executeOrchestration({
        modeId: mode.id,
        task: cleanTask,
        overrides,
        defaultModel: state.activeModel,
        getProvider: (id) => get().providers.find((p) => p.id === id),
        useProxy: state.settings.useProxy,
        temperature: state.settings.temperature,
        config: state.orchestrationConfig,
        signal: controller.signal,
        onUpdate: (run) => set({ activeRun: run }),
      });
      if (orchAbort === controller) orchAbort = null;
      set((s) => ({
        isOrchestrating: false,
        activeRun: finalRun,
        runs: capRuns([finalRun, ...s.runs.filter((r) => r.id !== finalRun.id)]),
      }));
      if (orchAbort === null) scheduleSave();
      if (get().settings.soundFx) {
        if (finalRun.status === 'completed') audio.playForgeSuccess();
        else if (finalRun.status === 'failed') audio.playAlert();
      }
    } catch (e) {
      if (orchAbort === controller) orchAbort = null;
      set({ isOrchestrating: false });
      get().showToast(`Orchestration error: ${describeError(e)}`, 'error');
    }
  },

  stopOrchestration: () => {
    orchAbort?.abort();
  },

  setActiveRun: (run) => set({ activeRun: run }),

  deleteRun: (runId) => {
    set((s) => ({
      runs: s.runs.filter((r) => r.id !== runId),
      activeRun: s.activeRun?.id === runId ? null : s.activeRun,
    }));
    scheduleSave();
  },

  sendRunToWorkspace: (runId) => {
    const state = get();
    const run = state.runs.find((r) => r.id === runId) ?? (state.activeRun?.id === runId ? state.activeRun : null);
    if (!run) return;
    const ts = nowTime();
    const completed = run.steps.filter((s) => s.status === 'completed').length;
    const conv: Conversation = {
      id: uid('conv'),
      title: run.task.replace(/\s+/g, ' ').slice(0, 44) || run.modeName,
      lastUpdated: 'Just now',
      riskLevel: 'SECURE',
      folder: 'ALL',
      tags: ['Orchestration', run.modeName.split(' ')[0]],
      systemPrompt: state.settings.defaultSystemPrompt,
      providerId: run.defaultModel?.providerId ?? state.activeModel?.providerId,
      modelId: run.defaultModel?.modelId ?? state.activeModel?.modelId,
      messages: [
        {
          id: uid('msg-sys'),
          sender: 'system',
          text: `Orchestration **${run.modeName}** finished: ${completed}/${run.steps.length} steps completed. Result imported below.`,
          timestamp: ts,
        },
        { id: uid('user'), sender: 'user', text: run.task, timestamp: ts },
        {
          id: uid('assistant'),
          sender: 'assistant',
          text: run.finalOutput || (run.error ? `_No final output: ${run.error}_` : '_No final output._'),
          timestamp: ts,
          providerId: run.defaultModel?.providerId ?? state.activeModel?.providerId,
          modelId: run.defaultModel?.modelId ?? state.activeModel?.modelId,
          model: `Orchestrator · ${run.modeName}`,
          latencyMs: run.steps.reduce((sum, s) => sum + (s.latencyMs ?? 0), 0) || undefined,
          isError: !run.finalOutput,
        },
      ],
    };
    set((s) => ({
      conversations: [conv, ...s.conversations],
      activeConversationId: conv.id,
      activeView: 'workspace',
      mobileMenuOpen: false,
    }));
    scheduleSave();
    if (state.settings.soundFx) audio.playWarp();
  },

  setStepPrompt: (modeId, stepId, prompt) => {
    set((s) => {
      const existing = s.modeOverrides[modeId] ?? { prompts: {}, assignments: {} };
      return {
        modeOverrides: {
          ...s.modeOverrides,
          [modeId]: { ...existing, prompts: { ...existing.prompts, [stepId]: prompt } },
        },
      };
    });
    scheduleSave();
  },

  setStepAssignment: (modeId, stepId, target) => {
    set((s) => {
      const existing = s.modeOverrides[modeId] ?? { prompts: {}, assignments: {} };
      return {
        modeOverrides: {
          ...s.modeOverrides,
          [modeId]: { ...existing, assignments: { ...existing.assignments, [stepId]: target } },
        },
      };
    });
    scheduleSave();
  },

  resetModeOverrides: (modeId) => {
    set((s) => {
      const next = { ...s.modeOverrides };
      delete next[modeId];
      return { modeOverrides: next };
    });
    scheduleSave();
  },

  updateOrchestrationConfig: (partial) => {
    set((s) => ({ orchestrationConfig: { ...s.orchestrationConfig, ...partial } }));
    scheduleSave();
  },
}));

/* ------------------------------------------------------------------ */
/* Auto-save on persisted slices + flush on page hide                  */
/* ------------------------------------------------------------------ */

let prev = useShadowStore.getState();
useShadowStore.subscribe((state) => {
  if (
    state.settings !== prev.settings ||
    state.providers !== prev.providers ||
    state.conversations !== prev.conversations ||
    state.activeConversationId !== prev.activeConversationId ||
    state.activeModel !== prev.activeModel ||
    state.catalog !== prev.catalog ||
    state.runs !== prev.runs ||
    state.modeOverrides !== prev.modeOverrides ||
    state.orchestrationConfig !== prev.orchestrationConfig
  ) {
    scheduleSave();
  }
  prev = state;
});

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSave();
  });
}
