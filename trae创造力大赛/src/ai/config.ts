/**
 * 构建期注入的 AI 配置。
 * 公开构建（npm run build）不含密钥；本地构建（npm run build:local）才会内嵌 .env.local 中的 key。
 */
export const llmConfig = {
  apiKey: __LLM_API_KEY__,
  baseUrl: __LLM_BASE_URL__,
  model: __LLM_MODEL__,
  timeoutMs: __LLM_TIMEOUT_MS__
} as const;

export const isAiConfigured = Boolean(
  llmConfig.apiKey && llmConfig.baseUrl && llmConfig.model
);
