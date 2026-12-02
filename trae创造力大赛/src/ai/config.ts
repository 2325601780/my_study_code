/**
 * 构建期注入的 AI 配置。两种可用形态：
 *
 * 1) 本地构建内嵌密钥（npm run build:local）：`dist-local/index.html` 直连模型服务，
 *    密钥只存在于该本地产物，不得提交或分享。
 * 2) 部署到自有服务器 / Trae 静态托管 + 同源代理：客户端请求 `LLM_PROXY_URL`，
 *    由服务端持有密钥并转发到模型。代理地址不是密钥，可以进入公开产物。
 *
 * 公开构建（npm run build）恒不注入密钥；两种形态都不可用时直接降级手动模式。
 */
export const llmConfig = {
  apiKey: __LLM_API_KEY__,
  baseUrl: __LLM_BASE_URL__,
  model: __LLM_MODEL__,
  proxyUrl: __LLM_PROXY_URL__,
  timeoutMs: __LLM_TIMEOUT_MS__
} as const;

export const useAiProxy = Boolean(llmConfig.proxyUrl);

export const isAiConfigured = Boolean(
  useAiProxy || (llmConfig.apiKey && llmConfig.baseUrl && llmConfig.model)
);
