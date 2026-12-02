/**
 * 部署用单进程服务（Node.js 20，零依赖）。
 *
 * 职责：
 * 1. 托管 public/ 下的静态单文件应用；
 * 2. 提供同源 AI 代理 POST /api/ai/chat/completions，模型密钥只存在于服务端环境变量，
 *    客户端产物（dist/index.html）不内嵌任何密钥。
 *
 * 环境变量：
 *   PORT            监听端口（默认 8000，平台注入）
 *   LLM_BASE_URL    上游模型服务地址，如 https://api.example.com/v1
 *   LLM_API_KEY     上游密钥（服务端持有，绝不下发客户端）
 *   LLM_MODEL       模型名（可选，代理可自行决定）
 *   LLM_TIMEOUT_MS  上游超时（默认 30000）
 *
 * 安全约束：
 * - 只接受 POST 到代理路径；请求体上限 128KB；
 * - 日志不记录请求正文、密钥或上游响应内容；
 * - 静态文件读取限制在 public/ 内，防目录穿越。
 */

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("./public", import.meta.url)));
const PORT = Number(process.env.PORT ?? 8000);
const HOST = "0.0.0.0";
const PROXY_PATH = "/api/ai/chat/completions";
const HEALTH_PATH = "/api/ai/health";
const MAX_BODY_BYTES = 128 * 1024;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolvePromise, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("BODY_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolvePromise(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function handleProxy(req, res) {
  const baseUrl = (process.env.LLM_BASE_URL ?? "").replace(/\/+$/, "");
  const apiKey = process.env.LLM_API_KEY ?? "";
  if (!baseUrl || !apiKey) {
    sendJson(res, 503, { error: "AI_NOT_CONFIGURED" });
    return;
  }

  let payload;
  try {
    payload = await readBody(req);
  } catch (err) {
    const tooLarge = err instanceof Error && err.message === "BODY_TOO_LARGE";
    sendJson(res, tooLarge ? 413 : 400, { error: tooLarge ? "INVALID_REQUEST" : "BAD_BODY" });
    return;
  }

  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS ?? 30000);
  let upstream;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: payload,
      signal: AbortSignal.timeout(Number.isFinite(timeoutMs) ? timeoutMs : 30000)
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    // 只记录错误类型，不记录正文与密钥
    console.error(`[ai-proxy] upstream ${timedOut ? "timeout" : "failure"}`);
    sendJson(res, timedOut ? 504 : 502, {
      error: timedOut ? "AI_TIMEOUT" : "UPSTREAM_ERROR"
    });
    return;
  }

  const text = await upstream.text();
  res.writeHead(upstream.status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(text);
}

async function serveStatic(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end("Method Not Allowed");
    return;
  }

  const url = new URL(req.url ?? "/", "http://localhost");
  const pathname = decodeURIComponent(url.pathname);
  const relative = normalize(pathname === "/" ? "index.html" : pathname.replace(/^\/+/, ""));
  const target = join(ROOT, relative);

  // 防目录穿越
  if (!target.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const info = await stat(target);
    if (!info.isFile()) throw new Error("NOT_FILE");
    const content = await readFile(target);
    res.writeHead(200, {
      "Content-Type": MIME[extname(target).toLowerCase()] ?? "application/octet-stream",
      "Content-Length": content.length,
      "Cache-Control": target.endsWith("index.html") ? "no-cache" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin"
    });
    res.end(req.method === "HEAD" ? undefined : content);
  } catch {
    // 单页应用回退到 index.html
    try {
      const html = await readFile(join(ROOT, "index.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
      res.end(req.method === "HEAD" ? undefined : html);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
    }
  }
}

const server = createServer((req, res) => {
  const pathname = new URL(req.url ?? "/", "http://localhost").pathname;

  if (pathname === HEALTH_PATH) {
    sendJson(res, 200, {
      ok: true,
      configured: Boolean(process.env.LLM_BASE_URL && process.env.LLM_API_KEY)
    });
    return;
  }
  if (pathname === PROXY_PATH) {
    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST" });
      res.end("Method Not Allowed");
      return;
    }
    void handleProxy(req, res);
    return;
  }
  void serveStatic(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`[impacttrace] listening on ${HOST}:${PORT}`);
});
