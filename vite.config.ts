import path from "path";
import { Readable } from "stream";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Local development equivalent of api/proxy.js.
 * The deployed app uses the Vercel Edge function; `vite` and `vite preview`
 * use this middleware so /api/proxy?url=... works the same way on localhost.
 */
function devProxyPlugin(): Plugin {
  return {
    name: "shadowforge-dev-proxy",
    configureServer(server) {
      server.middlewares.use("/api/proxy", (req, res, next) => {
        void handleProxy(req, res, next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/proxy", (req, res, next) => {
        void handleProxy(req, res, next);
      });
    },
  };
}

async function handleProxy(
  req: import("http").IncomingMessage,
  res: import("http").ServerResponse,
  next: (err?: unknown) => void
) {
  try {
    const incoming = new URL(req.url || "/", "http://localhost");
    const target = incoming.searchParams.get("url");
    if (!target) {
      res.statusCode = 400;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: { message: 'Missing required "url" query parameter.' } }));
      return;
    }
    let targetUrl: URL;
    try {
      targetUrl = new URL(target);
    } catch {
      res.statusCode = 400;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: { message: "Invalid target URL." } }));
      return;
    }
    if (targetUrl.protocol !== "https:" && targetUrl.protocol !== "http:") {
      res.statusCode = 400;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: { message: "Only http and https target URLs are allowed." } }));
      return;
    }

    const method = (req.method || "GET").toUpperCase();
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      const lower = key.toLowerCase();
      if (["host", "connection", "content-length", "cookie", "origin", "referer", "accept-encoding", "transfer-encoding"].includes(lower)) continue;
      if (value === undefined) continue;
      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
    headers.set("accept-encoding", "identity");

    let body: BodyInit | undefined;
    if (method !== "GET" && method !== "HEAD") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
      }
      body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
    }

    let upstream: Response;
    try {
      upstream = await fetch(targetUrl.toString(), { method, headers, body, redirect: "manual" });
    } catch (err) {
      res.statusCode = 502;
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          error: { message: `Proxy could not reach the provider: ${err instanceof Error ? err.message : "unknown error"}` },
        })
      );
      return;
    }

    res.statusCode = upstream.status;
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (["content-encoding", "content-length", "transfer-encoding", "connection", "keep-alive", "set-cookie"].includes(lower)) return;
      res.setHeader(key, value);
    });
    res.setHeader("cache-control", "no-store");

    if (!upstream.body) {
      res.end();
      return;
    }
    const nodeStream = Readable.fromWeb(upstream.body as import("stream/web").ReadableStream);
    nodeStream.on("error", () => {
      if (!res.writableEnded) res.end();
    });
    nodeStream.pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: { message: err instanceof Error ? err.message : "Proxy error" } }));
    } else if (!res.writableEnded) {
      res.end();
    } else {
      next(err);
    }
  }
}

// https://vite.dev/config/
const allowedHosts = (process.env.VITE_ALLOWED_HOSTS || '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), devProxyPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: allowedHosts.length ? { allowedHosts } : undefined,
  preview: allowedHosts.length ? { allowedHosts } : undefined,
  build: {
    // Keep one self-contained index.html (vite-plugin-singlefile).
    target: "es2020",
  },
});
