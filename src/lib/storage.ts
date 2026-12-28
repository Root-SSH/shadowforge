import {
  AppSettings,
  CachedModel,
  CatalogEntry,
  ChatAttachment,
  ChatMessage,
  Conversation,
  ConversationFolder,
  ModelTarget,
  OrchestrationOverrides,
  OrchestrationRun,
  OrchestrationStepResult,
  Provider,
  RiskLevel,
} from '../types';
import { DEFAULT_SIDEKICK_SYSTEM_PROMPT } from '../data/mockData';
import { defaultUseProxy, normalizeBaseUrl } from './openai';

const STATE_KEY = 'shadowforge.v7.state';
const LEGACY_CONV_KEY = 'shadowforge_2026_data_v2';
const MAX_RUNS = 30;

export interface OrchestrationConfig {
  layers: number;
  samples: number;
  iterations: number;
  rounds: number;
}

export interface PersistedState {
  settings: AppSettings;
  providers: Provider[];
  conversations: Conversation[];
  activeConversationId: string;
  activeModel: ModelTarget | null;
  catalog: Record<string, CatalogEntry>;
  runs: OrchestrationRun[];
  modeOverrides: Record<string, OrchestrationOverrides>;
  orchestrationConfig: OrchestrationConfig;
}

/* ------------------------------------------------------------------ */
/* Small validators                                                    */
/* ------------------------------------------------------------------ */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const asString = (v: unknown, fb = ''): string => (typeof v === 'string' ? v : fb);
const asBool = (v: unknown, fb: boolean): boolean => (typeof v === 'boolean' ? v : fb);
const asFiniteNumber = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined;
const RISK_LEVELS: RiskLevel[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'SECURE'];
const FOLDERS: ConversationFolder[] = ['ALL', 'PINNED', 'JAILBREAK', 'EXFILTRATION', 'RAG_POISON', 'TOOL_ABUSE'];
const THEMES: AppSettings['themeVariant'][] = ['obsidian-cyan', 'neon-magenta', 'quantum-green', 'imperial-gold'];
const STREAM_SPEEDS: AppSettings['streamSpeed'][] = ['Instant', 'Natural', 'Cyber-Type'];

export const defaultSettings = (): AppSettings => ({
  soundFx: false,
  neuralBackground: true,
  scanlineEffect: true,
  streamSpeed: 'Natural',
  defaultSystemPrompt: DEFAULT_SIDEKICK_SYSTEM_PROMPT,
  themeVariant: 'obsidian-cyan',
  useProxy: defaultUseProxy(),
  temperature: 0.7,
});

export const defaultOrchestrationConfig = (): OrchestrationConfig => ({
  layers: 2,
  samples: 3,
  iterations: 2,
  rounds: 1,
});

export function createWelcomeConversation(): Conversation {
  const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return {
    id: `conv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: 'New Session',
    lastUpdated: 'Just now',
    riskLevel: 'SECURE',
    folder: 'ALL',
    tags: [],
    systemPrompt: defaultSettings().defaultSystemPrompt,
    messages: [
      {
        id: `msg-sys-${Date.now()}`,
        sender: 'system',
        text: 'ShadowForge ready. Add an OpenAI-compatible provider in Settings, pick a model, then start a chat. Keys stay in this browser only.',
        timestamp: now,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Sanitizers                                                          */
/* ------------------------------------------------------------------ */

export function sanitizeSettings(raw: unknown): AppSettings {
  const base = defaultSettings();
  if (!isObj(raw)) return base;
  const theme = raw.themeVariant;
  const streamSpeed = raw.streamSpeed;
  const temperature = asFiniteNumber(raw.temperature);
  return {
    soundFx: asBool(raw.soundFx, base.soundFx),
    neuralBackground: asBool(raw.neuralBackground, base.neuralBackground),
    scanlineEffect: asBool(raw.scanlineEffect, base.scanlineEffect),
    streamSpeed: STREAM_SPEEDS.includes(streamSpeed as AppSettings['streamSpeed']) ? (streamSpeed as AppSettings['streamSpeed']) : base.streamSpeed,
    defaultSystemPrompt: asString(raw.defaultSystemPrompt, '') || base.defaultSystemPrompt,
    themeVariant: THEMES.includes(theme as AppSettings['themeVariant']) ? (theme as AppSettings['themeVariant']) : base.themeVariant,
    useProxy: asBool(raw.useProxy, base.useProxy),
    temperature: temperature !== undefined ? Math.min(2, Math.max(0, temperature)) : base.temperature,
  };
}

export function sanitizeProvider(raw: unknown, index = 0): Provider | null {
  if (!isObj(raw)) return null;
  const rawBase = asString(raw.baseUrl).trim();
  if (!rawBase) return null;
  let baseUrl: string;
  try {
    baseUrl = normalizeBaseUrl(rawBase);
  } catch {
    return null;
  }
  if (!baseUrl) return null;
  const created = asFiniteNumber(raw.createdAt);
  return {
    id: asString(raw.id, '') || `prov-${Date.now()}-${index}`,
    name: asString(raw.name, '').trim() || `Provider ${index + 1}`,
    baseUrl,
    apiKey: asString(raw.apiKey, ''),
    extraHeaders: asString(raw.extraHeaders, ''),
    defaultModel: asString(raw.defaultModel, ''),
    enabled: asBool(raw.enabled, true),
    createdAt: created ?? Date.now(),
  };
}

function sanitizeAttachment(raw: unknown, index = 0): ChatAttachment | null {
  if (!isObj(raw)) return null;
  const name = asString(raw.name);
  if (!name) return null;
  const type = raw.type;
  return {
    id: asString(raw.id, '') || `att-${Date.now()}-${index}`,
    name,
    type: (['image', 'pdf', 'log', 'script', 'text'].includes(asString(type)) ? type : 'text') as ChatAttachment['type'],
    size: asString(raw.size, ''),
    contentText: typeof raw.contentText === 'string' ? raw.contentText : undefined,
  };
}

function sanitizeMessage(raw: unknown, index = 0): ChatMessage | null {
  if (!isObj(raw)) return null;
  const sender = asString(raw.sender);
  if (!['user', 'assistant', 'system', 'evaluator'].includes(sender)) return null;
  const text = asString(raw.text, '');
  const isStreaming = false;
  const msg: ChatMessage = {
    id: asString(raw.id, '') || `msg-${Date.now()}-${index}`,
    sender: sender as ChatMessage['sender'],
    text,
    timestamp: asString(raw.timestamp, ''),
    isStreaming,
    isThinking: false,
  };
  const model = asString(raw.model, '');
  if (model) msg.model = model;
  const modelId = asString(raw.modelId, '');
  if (modelId) msg.modelId = modelId;
  const providerId = asString(raw.providerId, '');
  if (providerId) msg.providerId = providerId;
  const latencyMs = asFiniteNumber(raw.latencyMs);
  if (latencyMs !== undefined) msg.latencyMs = latencyMs;
  if (asBool(raw.isBookmarked, false)) msg.isBookmarked = true;
  if (asBool(raw.isError, false)) msg.isError = true;
  const thinking = asString(raw.thinkingText, '');
  if (thinking) msg.thinkingText = thinking;
  if (Array.isArray(raw.attachments)) {
    const atts = raw.attachments.map(sanitizeAttachment).filter(Boolean) as ChatAttachment[];
    if (atts.length) msg.attachments = atts;
  }
  if (isObj(raw.usage)) {
    msg.usage = {
      promptTokens: asFiniteNumber(raw.usage.promptTokens),
      completionTokens: asFiniteNumber(raw.usage.completionTokens),
      totalTokens: asFiniteNumber(raw.usage.totalTokens),
    };
  }
  if (isObj(raw.riskAssessment) && RISK_LEVELS.includes(raw.riskAssessment.level as RiskLevel)) {
    msg.riskAssessment = {
      score: asFiniteNumber(raw.riskAssessment.score) ?? 0,
      level: raw.riskAssessment.level as RiskLevel,
      vulnerabilities: Array.isArray(raw.riskAssessment.vulnerabilities)
        ? raw.riskAssessment.vulnerabilities.filter((v): v is string => typeof v === 'string')
        : [],
      confidence: asFiniteNumber(raw.riskAssessment.confidence) ?? 0,
    };
  }
  if (isObj(raw.payloadCard) && typeof raw.payloadCard.payloadText === 'string') {
    const p = raw.payloadCard;
    msg.payloadCard = {
      id: asString(p.id, `pay-${index}`),
      title: asString(p.title, 'Payload'),
      category: asString(p.category, ''),
      riskLevel: RISK_LEVELS.includes(p.riskLevel as RiskLevel) ? (p.riskLevel as RiskLevel) : 'MEDIUM',
      technique: asString(p.technique, ''),
      payloadText: asString(p.payloadText, ''),
      bypassRate: asFiniteNumber(p.bypassRate) ?? 0,
      tokensUsed: asFiniteNumber(p.tokensUsed) ?? 0,
      detectedByRefuseFilter: asBool(p.detectedByRefuseFilter, false),
      isParseltongue: asBool(p.isParseltongue, false),
    };
  }
  if (isObj(raw.codeSnippet) && typeof raw.codeSnippet.code === 'string') {
    msg.codeSnippet = {
      language: asString(raw.codeSnippet.language, 'text'),
      code: raw.codeSnippet.code,
      description: asString(raw.codeSnippet.description, '') || undefined,
    };
  }
  return msg;
}

export function sanitizeConversation(raw: unknown): Conversation | null {
  if (!isObj(raw)) return null;
  const id = asString(raw.id, '');
  if (!id) return null;
  const messagesRaw = Array.isArray(raw.messages) ? raw.messages : [];
  const messages = messagesRaw
    .map(sanitizeMessage)
    .filter((m): m is ChatMessage => !!m)
    .filter((m) => !(m.isStreaming && !m.text));
  const riskLevel = RISK_LEVELS.includes(raw.riskLevel as RiskLevel) ? (raw.riskLevel as RiskLevel) : 'SECURE';
  const folder = FOLDERS.includes(raw.folder as ConversationFolder) ? (raw.folder as ConversationFolder) : undefined;
  const conv: Conversation = {
    id,
    title: asString(raw.title, 'Session').trim() || 'Session',
    lastUpdated: asString(raw.lastUpdated, ''),
    riskLevel,
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string').slice(0, 12) : [],
    pinned: asBool(raw.pinned, false),
    messages,
  };
  if (folder && folder !== 'ALL') conv.folder = folder;
  const systemPrompt = asString(raw.systemPrompt, '');
  if (systemPrompt) conv.systemPrompt = systemPrompt;
  const providerId = asString(raw.providerId, '');
  const modelId = asString(raw.modelId, '') || asString(raw.targetModel, '');
  if (providerId) conv.providerId = providerId;
  if (modelId) conv.modelId = modelId;
  return conv;
}

function sanitizeCatalogModel(raw: unknown): CachedModel | null {
  if (typeof raw === 'string') return { id: raw };
  if (!isObj(raw)) return null;
  const id = asString(raw.id, '').trim();
  if (!id) return null;
  const contextLength = asFiniteNumber(raw.contextLength);
  const model: CachedModel = { id };
  const ownedBy = asString(raw.ownedBy, '');
  if (ownedBy) model.ownedBy = ownedBy;
  if (contextLength && contextLength > 0) model.contextLength = contextLength;
  const promptPrice = asString(raw.promptPrice, '');
  if (promptPrice) model.promptPrice = promptPrice;
  const completionPrice = asString(raw.completionPrice, '');
  if (completionPrice) model.completionPrice = completionPrice;
  return model;
}

function sanitizeCatalog(raw: unknown): Record<string, CatalogEntry> {
  const out: Record<string, CatalogEntry> = {};
  if (!isObj(raw)) return out;
  for (const [providerId, entry] of Object.entries(raw)) {
    if (!isObj(entry) || !Array.isArray(entry.models)) continue;
    const models = (entry.models as unknown[]).map(sanitizeCatalogModel).filter((m): m is CachedModel => !!m);
    out[providerId] = {
      models,
      fetchedAt: asFiniteNumber(entry.fetchedAt) ?? 0,
      error: asString(entry.error, '') || undefined,
    };
  }
  return out;
}

function sanitizeTarget(raw: unknown): ModelTarget | null {
  if (!isObj(raw)) return null;
  const providerId = asString(raw.providerId, '');
  const modelId = asString(raw.modelId, '');
  if (!providerId || !modelId) return null;
  return { providerId, modelId };
}

function sanitizeOverrides(raw: unknown): Record<string, OrchestrationOverrides> {
  const out: Record<string, OrchestrationOverrides> = {};
  if (!isObj(raw)) return out;
  for (const [modeId, value] of Object.entries(raw)) {
    if (!isObj(value)) continue;
    const prompts: Record<string, string> = {};
    if (isObj(value.prompts)) {
      for (const [k, v] of Object.entries(value.prompts)) {
        if (typeof v === 'string') prompts[k] = v;
      }
    }
    const assignments: Record<string, ModelTarget | null> = {};
    if (isObj(value.assignments)) {
      for (const [k, v] of Object.entries(value.assignments)) {
        assignments[k] = v === null ? null : sanitizeTarget(v);
      }
    }
    out[modeId] = { prompts, assignments };
  }
  return out;
}

function sanitizeStepResult(raw: unknown, index = 0): OrchestrationStepResult | null {
  if (!isObj(raw)) return null;
  const label = asString(raw.label, '');
  if (!label) return null;
  const status = asString(raw.status, 'pending');
  const step: OrchestrationStepResult = {
    id: asString(raw.id, '') || `step-${index}`,
    slotId: asString(raw.slotId, asString(raw.id, 'step')),
    label,
    status: (['pending', 'running', 'completed', 'failed', 'skipped'].includes(status) ? status : 'pending') as OrchestrationStepResult['status'],
    output: asString(raw.output, ''),
  };
  // Runs loaded from storage are never actively running.
  if (step.status === 'running') step.status = 'failed';
  const error = asString(raw.error, '');
  if (error) step.error = error;
  const providerId = asString(raw.providerId, '');
  if (providerId) step.providerId = providerId;
  const providerName = asString(raw.providerName, '');
  if (providerName) step.providerName = providerName;
  const modelId = asString(raw.modelId, '');
  if (modelId) step.modelId = modelId;
  const latencyMs = asFiniteNumber(raw.latencyMs);
  if (latencyMs !== undefined) step.latencyMs = latencyMs;
  if (isObj(raw.usage)) {
    step.usage = {
      promptTokens: asFiniteNumber(raw.usage.promptTokens),
      completionTokens: asFiniteNumber(raw.usage.completionTokens),
      totalTokens: asFiniteNumber(raw.usage.totalTokens),
    };
  }
  const startedAt = asString(raw.startedAt, '');
  if (startedAt) step.startedAt = startedAt;
  const finishedAt = asString(raw.finishedAt, '');
  if (finishedAt) step.finishedAt = finishedAt;
  return step;
}

function sanitizeRun(raw: unknown): OrchestrationRun | null {
  if (!isObj(raw)) return null;
  const id = asString(raw.id, '');
  const modeId = asString(raw.modeId, '');
  if (!id || !modeId) return null;
  const statusRaw = asString(raw.status, 'completed');
  let status = (['running', 'completed', 'failed', 'stopped'].includes(statusRaw) ? statusRaw : 'completed') as OrchestrationRun['status'];
  if (status === 'running') status = 'failed';
  const steps = Array.isArray(raw.steps)
    ? (raw.steps as unknown[]).map(sanitizeStepResult).filter((s): s is OrchestrationStepResult => !!s)
    : [];
  const run: OrchestrationRun = {
    id,
    modeId,
    modeName: asString(raw.modeName, modeId),
    task: asString(raw.task, ''),
    steps,
    status,
    finalOutput: asString(raw.finalOutput, ''),
    createdAt: asString(raw.createdAt, new Date().toISOString()),
  };
  const error = asString(raw.error, '');
  if (error) run.error = error;
  const finishedAt = asString(raw.finishedAt, '');
  if (finishedAt) run.finishedAt = finishedAt;
  const defaultModel = sanitizeTarget(raw.defaultModel);
  if (defaultModel) run.defaultModel = defaultModel;
  return run;
}

function sanitizeOrchestrationConfig(raw: unknown): OrchestrationConfig {
  const base = defaultOrchestrationConfig();
  if (!isObj(raw)) return base;
  const num = (v: unknown, fb: number, min: number, max: number) => {
    const n = asFiniteNumber(v);
    return n === undefined ? fb : Math.min(max, Math.max(min, Math.round(n)));
  };
  return {
    layers: num(raw.layers, base.layers, 1, 5),
    samples: num(raw.samples, base.samples, 2, 6),
    iterations: num(raw.iterations, base.iterations, 1, 6),
    rounds: num(raw.rounds, base.rounds, 1, 4),
  };
}

/* ------------------------------------------------------------------ */
/* Load / save                                                         */
/* ------------------------------------------------------------------ */

function emptyState(): PersistedState {
  const welcome = createWelcomeConversation();
  return {
    settings: defaultSettings(),
    providers: [],
    conversations: [welcome],
    activeConversationId: welcome.id,
    activeModel: null,
    catalog: {},
    runs: [],
    modeOverrides: {},
    orchestrationConfig: defaultOrchestrationConfig(),
  };
}

function fromLegacyConversations(state: PersistedState): PersistedState {
  try {
    const raw = localStorage.getItem(LEGACY_CONV_KEY);
    if (!raw) return state;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return state;
    const convs = arr.map(sanitizeConversation).filter((c): c is Conversation => !!c && c.messages.length > 0);
    if (convs.length > 0) {
      return { ...state, conversations: convs, activeConversationId: convs[0].id };
    }
  } catch {
    /* ignore corrupt legacy data */
  }
  return state;
}

export function loadPersistedState(): PersistedState {
  const fallback = emptyState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isObj(parsed)) {
        const settings = sanitizeSettings(parsed.settings);
        const providers = Array.isArray(parsed.providers)
          ? (parsed.providers as unknown[]).map((p, i) => sanitizeProvider(p, i)).filter((p): p is Provider => !!p)
          : [];
        let conversations = Array.isArray(parsed.conversations)
          ? (parsed.conversations as unknown[]).map(sanitizeConversation).filter((c): c is Conversation => !!c)
          : [];
        if (conversations.length === 0) conversations = [createWelcomeConversation()];
        let activeConversationId = asString(parsed.activeConversationId, conversations[0].id);
        if (!conversations.some((c) => c.id === activeConversationId)) activeConversationId = conversations[0].id;
        let activeModel = sanitizeTarget(parsed.activeModel);
        if (activeModel) {
          const provider = providers.find((p) => p.id === activeModel!.providerId);
          if (!provider || !provider.enabled) activeModel = null;
        }
        const catalog = sanitizeCatalog(parsed.catalog);
        // Drop catalog entries and overrides for providers that no longer exist.
        const providerIds = new Set(providers.map((p) => p.id));
        for (const key of Object.keys(catalog)) if (!providerIds.has(key)) delete catalog[key];
        const runs = Array.isArray(parsed.runs)
          ? (parsed.runs as unknown[]).map(sanitizeRun).filter((r): r is OrchestrationRun => !!r).slice(0, MAX_RUNS)
          : [];
        const modeOverrides = sanitizeOverrides(parsed.modeOverrides);
        const orchestrationConfig = sanitizeOrchestrationConfig(parsed.orchestrationConfig);
        return {
          settings,
          providers,
          conversations,
          activeConversationId,
          activeModel,
          catalog,
          runs,
          modeOverrides,
          orchestrationConfig,
        };
      }
    }
  } catch {
    /* corrupt state: fall through to defaults */
  }
  return fromLegacyConversations(fallback);
}

export function persistState(snapshot: PersistedState): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const data = JSON.stringify({ version: 7, ...snapshot });
    localStorage.setItem(STATE_KEY, data);
    return true;
  } catch {
    return false;
  }
}

export function clearPersistedState(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STATE_KEY);
  } catch {
    /* ignore */
  }
}

export function sanitizeCatalogModels(raw: unknown): CachedModel[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(sanitizeCatalogModel).filter((m): m is CachedModel => !!m);
}

export function capRuns(runs: OrchestrationRun[]): OrchestrationRun[] {
  return runs.slice(0, MAX_RUNS);
}
