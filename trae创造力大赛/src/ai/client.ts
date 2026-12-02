/**
 * AI 客户端。直接 fetch，不引入 SDK。
 * - 30 秒超时（AbortController）
 * - 5xx / 网络错误 重试一次
 * - 密钥缺失（isAiConfigured = false）时立即返回 AI_NOT_CONFIGURED，不发起请求
 *
 * 错误码 → 用户提示（AGENTS §9）：
 *   AI_NOT_CONFIGURED  AI 暂不可用，请使用手动整理
 *   AI_TIMEOUT         AI 响应超时，记录已保留
 *   AI_RATE_LIMITED    请求过于频繁，请稍后重试
 *   INVALID_REQUEST    请求内容不完整
 *   INVALID_MODEL_OUTPUT  AI 结果未通过证据校验
 *   UPSTREAM_ERROR     AI 服务暂时不可用
 */

import { llmConfig, isAiConfigured, useAiProxy } from "./config";

export type AiErrorCode =
  | "AI_NOT_CONFIGURED"
  | "AI_TIMEOUT"
  | "AI_RATE_LIMITED"
  | "INVALID_REQUEST"
  | "INVALID_MODEL_OUTPUT"
  | "UPSTREAM_ERROR";

export class AiError extends Error {
  readonly code: AiErrorCode;
  constructor(code: AiErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
    this.name = "AiError";
  }
}

export interface ChatRequest {
  system: string;
  user: string;
}

export interface ChatResponse {
  content: string; // 模型返回的原始文本
  durationMs: number;
}

const USER_FACING_HINT: Record<AiErrorCode, string> = {
  AI_NOT_CONFIGURED: "AI 暂不可用，请使用手动整理。",
  AI_TIMEOUT: "AI 响应超时，记录已保留。",
  AI_RATE_LIMITED: "请求过于频繁，请稍后重试。",
  INVALID_REQUEST: "请求内容不完整。",
  INVALID_MODEL_OUTPUT: "AI 结果未通过证据校验。",
  UPSTREAM_ERROR: "AI 服务暂时不可用。"
};

export function hintFor(code: AiErrorCode): string {
  return USER_FACING_HINT[code];
}

/** 代理模式走同源代理（服务端持有密钥）；否则直连模型服务并带 Bearer。 */
function resolveEndpoint(): { url: string; headers: Record<string, string> } {
  if (useAiProxy) {
    const base = llmConfig.proxyUrl.replace(/\/+$/, "");
    return {
      url: base.endsWith("/chat/completions") ? base : `${base}/chat/completions`,
      headers: { "Content-Type": "application/json" }
    };
  }
  return {
    url: `${llmConfig.baseUrl}/chat/completions`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${llmConfig.apiKey}`
    }
  };
}

function buildBody(request: ChatRequest): string {
  const body: Record<string, unknown> = {
    messages: [
      { role: "system", content: request.system },
      { role: "user", content: request.user }
    ],
    temperature: 0.3
  };
  // 代理可自行决定模型；未配置时不传 model
  if (llmConfig.model) {
    body.model = llmConfig.model;
  }
  return JSON.stringify(body);
}

async function sendOnce(
  endpoint: { url: string; headers: Record<string, string> },
  body: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), llmConfig.timeoutMs);
  try {
    return await fetch(endpoint.url, {
      method: "POST",
      headers: endpoint.headers,
      body,
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function callAi(request: ChatRequest): Promise<ChatResponse> {
  if (!isAiConfigured) {
    throw new AiError("AI_NOT_CONFIGURED");
  }

  const endpoint = resolveEndpoint();
  const body = buildBody(request);
  const started = Date.now();

  try {
    let resp: Response;
    try {
      resp = await sendOnce(endpoint, body);
    } catch (err) {
      if ((err as Error).name === "AbortError") throw new AiError("AI_TIMEOUT");
      throw new AiError("UPSTREAM_ERROR", (err as Error).message);
    }

    if (resp.status === 429) {
      throw new AiError("AI_RATE_LIMITED");
    }
    if (resp.status >= 400 && resp.status < 500) {
      throw new AiError("INVALID_REQUEST", `HTTP ${resp.status}`);
    }

    if (resp.status >= 500) {
      // 5xx → 重试一次
      let retry: Response;
      try {
        retry = await sendOnce(endpoint, body);
      } catch (err) {
        if ((err as Error).name === "AbortError") throw new AiError("AI_TIMEOUT");
        throw new AiError("UPSTREAM_ERROR", (err as Error).message);
      }
      if (!retry.ok) {
        throw new AiError("UPSTREAM_ERROR", `HTTP ${retry.status}`);
      }
      return await parseResponse(retry, started);
    }

    if (!resp.ok) {
      throw new AiError("UPSTREAM_ERROR", `HTTP ${resp.status}`);
    }
    return await parseResponse(resp, started);
  } catch (err) {
    if (err instanceof AiError) throw err;
    if ((err as Error).name === "AbortError") {
      throw new AiError("AI_TIMEOUT");
    }
    throw new AiError("UPSTREAM_ERROR", (err as Error).message);
  }
}

async function parseResponse(resp: Response, started: number): Promise<ChatResponse> {
  let data: { choices?: Array<{ message?: { content?: string } }> };
  try {
    data = await resp.json();
  } catch {
    throw new AiError("UPSTREAM_ERROR", "响应不是合法 JSON");
  }
  const content = data?.choices?.[0]?.message?.content ?? "";
  return {
    content,
    durationMs: Date.now() - started
  };
}
