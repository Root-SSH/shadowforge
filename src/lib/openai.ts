import { CachedModel, ChatTurn, Provider, UsageInfo } from '../types';

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function isLocalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '[::1]' ||
    h.endsWith('.local') ||
    h.startsWith('192.168.') ||
    h.startsWith('10.')
  );
}

/** Proxy is on by default when the app is not served from localhost. */
export function defaultUseProxy(): boolean {
  try {
    return !isLocalHostname(window.location.hostname);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* URL + header helpers                                                */
/* ------------------------------------------------------------------ */

/**
 * Normalize a user supplied base URL:
 * - add a scheme when missing (http for localhost, https otherwise)
 * - strip trailing slashes and a trailing /chat/completions
 * - add /v1 when the URL has no API version path (e.g. https://api.openai.com)
 */
export function normalizeBaseUrl(raw: string): string {
  let value = (raw || '').trim();
  if (!value) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    const local = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:|\/|$)/i.test(value);
    value = `${local ? 'http' : 'https'}://${value}`;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError('Invalid base URL. Example: https://api.openai.com/v1');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ApiError('Base URL must start with http:// or https://');
  }
  let pathname = url.pathname.replace(/\/+$/, '');
  pathname = pathname.replace(/\/chat\/completions$/i, '');
  if (!pathname) {
    pathname = '/v1';
  } else if (/\/v\d+[a-z0-9.]*$/i.test(pathname) || /\/openai$/i.test(pathname)) {
    // Already versioned (e.g. /v1, /v1beta, /api/v1, /v1beta/openai): keep as-is.
  } else {
    pathname = `${pathname}/v1`;
  }
  url.pathname = pathname;
  url.search = '';
  url.hash = '';
  return url.toString().replace(/\/+$/, '');
}

export function parseExtraHeaders(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of (text || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (!key || !value) continue;
    if (/[\r\n]/.test(key) || /[\r\n]/.test(value)) continue;
    out[key] = value;
  }
  return out;
}

function isOpenRouter(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname.toLowerCase().endsWith('openrouter.ai');
  } catch {
    return false;
  }
}

export function buildProviderHeaders(provider: Provider, opts: { stream?: boolean } = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: opts.stream ? 'text/event-stream, application/json' : 'application/json',
  };
  const extra = parseExtraHeaders(provider.extraHeaders || '');
  for (const [k, v] of Object.entries(extra)) headers[k] = v;
  const hasAuth = Object.keys(headers).some((k) => k.toLowerCase() === 'authorization');
  if (provider.apiKey && provider.apiKey.trim() && !hasAuth) {
    headers.Authorization = `Bearer ${provider.apiKey.trim()}`;
  }
  if (isOpenRouter(provider.baseUrl)) {
    const has = (name: string) => Object.keys(headers).some((k) => k.toLowerCase() === name);
    if (!has('http-referer') && typeof window !== 'undefined') headers['HTTP-Referer'] = window.location.origin;
    if (!has('x-title')) headers['X-Title'] = 'ShadowForge';
  }
  return headers;
}

export function buildProxyUrl(targetUrl: string): string {
  return `/api/proxy?url=${encodeURIComponent(targetUrl)}`;
}

/* ------------------------------------------------------------------ */
/* Request with CORS / network fallback                                */
/* ------------------------------------------------------------------ */

function abortError(): DOMException {
  return new DOMException('The request was stopped.', 'AbortError');
}

export function isAbortError(e: unknown): boolean {
  return (
    (e instanceof DOMException && e.name === 'AbortError') ||
    (typeof e === 'object' && e !== null && (e as { name?: string }).name === 'AbortError')
  );
}

function networkHint(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(msg)) {
    return 'The request was blocked or the host is unreachable. A common cause is CORS. Turn on "Route through proxy" in Settings, or check the base URL.';
  }
  return msg || 'Unknown network error.';
}

interface FetchInit {
  method?: string;
  body?: string;
  useProxy: boolean;
  stream?: boolean;
  signal?: AbortSignal;
}

async function doFetch(provider: Provider, path: string, init: FetchInit, viaProxy: boolean): Promise<Response> {
  const target = `${provider.baseUrl}${path}`;
  const url = viaProxy ? buildProxyUrl(target) : target;
  return fetch(url, {
    method: init.method ?? 'GET',
    headers: buildProviderHeaders(provider, { stream: init.stream }),
    body: init.body,
    signal: init.signal,
  });
}

async function requestWithFallback(
  provider: Provider,
  path: string,
  init: FetchInit
): Promise<{ res: Response; viaProxy: boolean }> {
  if (!provider.baseUrl) throw new ApiError('Provider has no base URL.');
  const order = init.useProxy ? [true, false] : [false, true];
  let lastErr: unknown;
  for (const viaProxy of order) {
    if (init.signal?.aborted) throw abortError();
    try {
      const res = await doFetch(provider, path, init, viaProxy);
      return { res, viaProxy };
    } catch (e) {
      if (init.signal?.aborted || isAbortError(e)) throw e;
      lastErr = e;
    }
  }
  throw new ApiError(`Network error: could not reach ${provider.baseUrl}. ${networkHint(lastErr)}`);
}

function extractErrorMessage(raw: string, status: number): string {
  let detail = '';
  try {
    const json = JSON.parse(raw);
    detail =
      json?.error?.message ||
      json?.error?.error?.message ||
      (typeof json?.error === 'string' ? json.error : '') ||
      json?.message ||
      json?.detail ||
      '';
  } catch {
    detail = (raw || '').trim().slice(0, 400);
  }
  if (detail && typeof detail === 'object') detail = JSON.stringify(detail);
  const base = `HTTP ${status}${statusText(status)}`;
  let hint = '';
  if (status === 401 || status === 403) hint = ' Check the API key for this provider.';
  else if (status === 404) hint = ' Check the base URL and the model id.';
  else if (status === 429) hint = ' Rate limit or quota reached. Wait and try again.';
  else if (status >= 500) hint = ' The provider had a server error. Try again later.';
  return `${base}${detail ? `: ${detail}` : ''}.${hint}`.trim();
}

function statusText(status: number): string {
  if (status === 400) return ' Bad Request';
  if (status === 401) return ' Unauthorized';
  if (status === 403) return ' Forbidden';
  if (status === 404) return ' Not Found';
  if (status === 429) return ' Too Many Requests';
  if (status === 502) return ' Bad Gateway';
  return '';
}

/* ------------------------------------------------------------------ */
/* Models catalog                                                      */
/* ------------------------------------------------------------------ */

function toNumber(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return undefined;
}

function formatPrice(v: unknown): string | undefined {
  const n = toNumber(v);
  if (n === undefined) return undefined;
  if (n === 0) return 'Free';
  // OpenRouter reports USD per token; convert very small numbers to price per million tokens.
  if (n < 0.01) {
    const perM = n * 1_000_000;
    return `$${perM >= 1 ? perM.toFixed(2) : perM.toFixed(3)}/M`;
  }
  return `$${n.toFixed(2)}/M`;
}

function normalizeModel(raw: unknown): CachedModel | null {
  if (typeof raw === 'string') return { id: raw };
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, any>;
  const id = m.id ?? m.name ?? m.model ?? m.slug ?? m.model_name;
  if (typeof id !== 'string' || !id.trim() || id === 'undefined') return null;
  const contextLength = toNumber(
    m.context_length ?? m.contextLength ?? m.max_context_length ?? m.max_model_len ?? m.context_window ?? m.top_provider?.context_length
  );
  const pricing = m.pricing ?? m.price ?? {};
  const promptPrice = formatPrice(
    pricing?.prompt ?? pricing?.input ?? m.prompt_price ?? m.input_price ?? m.promptPrice
  );
  const completionPrice = formatPrice(
    pricing?.completion ?? pricing?.output ?? m.completion_price ?? m.output_price ?? m.completionPrice
  );
  const ownedBy = m.owned_by ?? m.ownedBy ?? m.organization ?? m.owned;
  return {
    id: id.trim(),
    ownedBy: typeof ownedBy === 'string' && ownedBy.trim() ? ownedBy.trim() : undefined,
    contextLength: contextLength && contextLength > 0 ? Math.round(contextLength) : undefined,
    promptPrice,
    completionPrice,
  };
}

export interface ModelsResult {
  models: CachedModel[];
  latencyMs: number;
  viaProxy: boolean;
}

export async function fetchProviderModels(
  provider: Provider,
  opts: { useProxy: boolean; signal?: AbortSignal }
): Promise<ModelsResult> {
  const started = performance.now();
  const { res, viaProxy } = await requestWithFallback(provider, '/models', {
    method: 'GET',
    useProxy: opts.useProxy,
    signal: opts.signal,
  });
  const latencyMs = Math.round(performance.now() - started);
  const raw = await res.text();
  if (!res.ok) throw new ApiError(extractErrorMessage(raw, res.status), res.status);
  let json: any;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new ApiError('The provider did not return a JSON model list. Check the base URL.');
  }
  const list = Array.isArray(json)
    ? json
    : Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.models)
    ? json.models
    : null;
  if (!list) throw new ApiError('Unexpected /models response shape. Expected { data: [ ... ] }.');
  const seen = new Set<string>();
  const models: CachedModel[] = [];
  for (const item of list) {
    const model = normalizeModel(item);
    if (model && !seen.has(model.id)) {
      seen.add(model.id);
      models.push(model);
    }
  }
  models.sort((a, b) => a.id.localeCompare(b.id));
  return { models, latencyMs, viaProxy };
}

/* ------------------------------------------------------------------ */
/* Chat completions with SSE streaming + non-streaming fallback        */
/* ------------------------------------------------------------------ */

function linkAbort(external: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener('abort', onAbort, { once: true });
  }
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    cleanup() {
      if (timer) clearTimeout(timer);
      external?.removeEventListener('abort', onAbort);
    },
  };
}

export interface ChatCallOptions {
  provider: Provider;
  model: string;
  messages: ChatTurn[];
  temperature?: number;
  maxTokens?: number;
  useProxy: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
  onDelta?: (fullText: string) => void;
  onReasoning?: (fullReasoning: string) => void;
}

export interface ChatCallResult {
  text: string;
  reasoning: string;
  usage?: UsageInfo;
  latencyMs: number;
  firstTokenMs?: number;
  finishReason?: string;
  viaProxy: boolean;
  model?: string;
}

function contentToText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          const p = part as Record<string, unknown>;
          return typeof p.text === 'string' ? p.text : '';
        }
        return '';
      })
      .join('');
  }
  return '';
}

function readUsage(json: any): UsageInfo | undefined {
  const u = json?.usage;
  if (!u || typeof u !== 'object') return undefined;
  const promptTokens = toNumber(u.prompt_tokens ?? u.input_tokens);
  const completionTokens = toNumber(u.completion_tokens ?? u.output_tokens);
  const totalTokens = toNumber(u.total_tokens);
  if (promptTokens === undefined && completionTokens === undefined && totalTokens === undefined) return undefined;
  return { promptTokens, completionTokens, totalTokens };
}

export async function chatCompletion(opts: ChatCallOptions): Promise<ChatCallResult> {
  const started = performance.now();
  const timeoutMs = opts.timeoutMs ?? 120000;
  const linked = linkAbort(opts.signal, timeoutMs);
  let firstTokenMs: number | undefined;
  let text = '';
  let reasoning = '';
  let usage: UsageInfo | undefined;
  let finishReason: string | undefined;
  let responseModel: string | undefined;
  let viaProxy = false;

  const body: Record<string, unknown> = {
    model: opts.model,
    messages: opts.messages,
    stream: true,
  };
  if (typeof opts.temperature === 'number' && Number.isFinite(opts.temperature)) {
    body.temperature = opts.temperature;
  }
  if (typeof opts.maxTokens === 'number' && opts.maxTokens > 0) {
    body.max_tokens = opts.maxTokens;
  }

  const handleJson = (json: any) => {
    if (json?.error) {
      const msg = typeof json.error === 'string' ? json.error : json.error?.message || JSON.stringify(json.error);
      throw new ApiError(`Provider error: ${msg}`);
    }
    if (json?.model) responseModel = String(json.model);
    const u = readUsage(json);
    if (u) usage = u;
    const choice = json?.choices?.[0];
    if (!choice) return;
    if (choice.finish_reason) finishReason = String(choice.finish_reason);
    const delta = choice.delta ?? choice.message;
    if (delta) {
      const c = contentToText(delta.content) || (typeof choice.text === 'string' ? choice.text : '');
      const r = contentToText(delta.reasoning ?? delta.reasoning_content ?? delta.thinking);
      if (c) {
        if (firstTokenMs === undefined) firstTokenMs = Math.round(performance.now() - started);
        text += c;
        opts.onDelta?.(text);
      }
      if (r) {
        if (firstTokenMs === undefined) firstTokenMs = Math.round(performance.now() - started);
        reasoning += r;
        opts.onReasoning?.(reasoning);
      }
    }
  };

  try {
    const { res, viaProxy: usedProxy } = await requestWithFallback(opts.provider, '/chat/completions', {
      method: 'POST',
      body: JSON.stringify(body),
      useProxy: opts.useProxy,
      stream: true,
      signal: linked.signal,
    });
    viaProxy = usedProxy;

    if (!res.ok) {
      const raw = await res.text().catch(() => '');
      throw new ApiError(extractErrorMessage(raw, res.status), res.status);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const isEventStream = contentType.includes('text/event-stream') || contentType.includes('ndjson');

    if (isEventStream && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let done = false;
      while (!done) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        let newlineIdx: number;
        while ((newlineIdx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, newlineIdx).trim();
          buffer = buffer.slice(newlineIdx + 1);
          if (!line || line.startsWith(':')) continue;
          let payload: string | null = null;
          if (line.startsWith('data:')) payload = line.slice(5).trim();
          else if (line.startsWith('{')) payload = line;
          if (!payload) continue;
          if (payload === '[DONE]') {
            done = true;
            break;
          }
          let json: any;
          try {
            json = JSON.parse(payload);
          } catch {
            continue;
          }
          handleJson(json);
        }
      }
      // Flush any trailing JSON line without newline (rare).
      const tail = buffer.trim();
      if (tail.startsWith('data:')) {
        const payload = tail.slice(5).trim();
        if (payload && payload !== '[DONE]') {
          try {
            handleJson(JSON.parse(payload));
          } catch {
            /* ignore */
          }
        }
      }
      try {
        reader.releaseLock();
      } catch {
        /* ignore */
      }
    } else {
      // Non-streaming fallback: provider ignored stream:true or returned plain JSON.
      const raw = await res.text();
      let json: any;
      try {
        json = JSON.parse(raw);
      } catch {
        throw new ApiError('The provider returned an unreadable response.');
      }
      handleJson(json);
    }

    return {
      text,
      reasoning,
      usage,
      latencyMs: Math.round(performance.now() - started),
      firstTokenMs,
      finishReason,
      viaProxy,
      model: responseModel,
    };
  } catch (e) {
    if (linked.timedOut()) {
      throw new ApiError(`Request timed out after ${Math.round(timeoutMs / 1000)}s.`, 408);
    }
    if (opts.signal?.aborted) throw abortError();
    if (e instanceof ApiError) throw e;
    if (isAbortError(e)) throw abortError();
    throw new ApiError(`Network error while calling ${opts.provider.name}: ${networkHint(e)}`);
  } finally {
    linked.cleanup();
  }
}

export function describeError(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return String(e ?? 'Unknown error');
}
