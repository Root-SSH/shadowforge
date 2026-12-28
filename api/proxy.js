/**
 * Same-origin pass-through proxy for OpenAI-compatible providers.
 *
 * The browser sends:  GET|POST /api/proxy?url=<encoded provider url>
 * This function forwards the request and streams the response back.
 * Credentials (Authorization header, API keys) are passed through from the
 * client only. Nothing is stored on the server.
 *
 * Runs on the Vercel Edge runtime. The Vite dev server has an equivalent
 * middleware in vite.config.ts so local development works the same way.
 */
export const config = { runtime: 'edge' };

const DROP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'cookie',
  'cookie2',
  'origin',
  'referer',
  'accept-encoding',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-real-ip',
  'x-vercel-forwarded-for',
  'x-vercel-id',
  'x-vercel-ip-city',
  'x-vercel-ip-country',
  'x-vercel-ip-latitude',
  'x-vercel-ip-longitude',
  'x-vercel-ip-timezone',
  'x-vercel-proxied-for',
  'forwarded',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'true-client-ip',
]);

const DROP_RESPONSE_HEADERS = new Set([
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'connection',
  'keep-alive',
  'set-cookie',
]);

function jsonError(message, status) {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export default async function handler(request) {
  const incoming = new URL(request.url);
  const target = incoming.searchParams.get('url');
  if (!target) return jsonError('Missing required "url" query parameter.', 400);

  let targetUrl;
  try {
    targetUrl = new URL(target);
  } catch {
    return jsonError('Invalid target URL.', 400);
  }
  if (targetUrl.protocol !== 'https:' && targetUrl.protocol !== 'http:') {
    return jsonError('Only http and https target URLs are allowed.', 400);
  }
  if (targetUrl.username || targetUrl.password) {
    return jsonError('Credentials in the target URL are not allowed. Use the API key field.', 400);
  }

  const method = (request.method || 'GET').toUpperCase();
  const headers = new Headers();
  for (const [key, value] of request.headers) {
    const lower = key.toLowerCase();
    if (DROP_REQUEST_HEADERS.has(lower)) continue;
    // Drop Vercel and function-specific marker headers.
    if (lower.startsWith('x-vercel-') || lower.startsWith('x-real-') || lower.startsWith('x-nf-')) continue;
    headers.set(key, value);
  }
  // Ask upstream for an uncompressed body so we can stream it through unchanged.
  headers.set('accept-encoding', 'identity');

  const init = {
    method,
    headers,
    redirect: 'manual',
    body: method === 'GET' || method === 'HEAD' ? undefined : request.body,
  };

  let upstream;
  try {
    upstream = await fetch(targetUrl.toString(), init);
  } catch (err) {
    const msg = err && err.message ? err.message : 'unknown error';
    return jsonError(`Proxy could not reach the provider: ${msg}`, 502);
  }

  const outHeaders = new Headers();
  for (const [key, value] of upstream.headers) {
    const lower = key.toLowerCase();
    if (DROP_RESPONSE_HEADERS.has(lower)) continue;
    outHeaders.set(key, value);
  }
  outHeaders.set('cache-control', 'no-store');
  // Make sure the response is readable by fetch() in the browser.
  if (!outHeaders.has('content-type')) outHeaders.set('content-type', 'application/json; charset=utf-8');

  return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
}
