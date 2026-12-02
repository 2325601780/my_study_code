import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const srcDir = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // 只有本地构建才把密钥写进产物；公开构建必须保持为空。
  const embedKey = mode === "embed";
  // 本机开发时由 Vite 代理转发到模型服务，密钥只留在 dev server，不进浏览器。
  const devProxy = mode === "development" && Boolean(env.LLM_BASE_URL && env.LLM_API_KEY);

  return {
    base: "./",
    plugins: [react(), viteSingleFile()],
    resolve: {
      alias: {
        "@": srcDir
      }
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: devProxy
        ? {
            "/api/ai": {
              target: env.LLM_BASE_URL,
              changeOrigin: true,
              rewrite: (path: string) => path.replace(/^\/api\/ai/, ""),
              headers: { Authorization: `Bearer ${env.LLM_API_KEY}` }
            }
          }
        : undefined
    },
    define: {
      __LLM_API_KEY__: JSON.stringify(embedKey ? (env.LLM_API_KEY ?? "") : ""),
      __LLM_BASE_URL__: JSON.stringify(env.LLM_BASE_URL ?? ""),
      __LLM_MODEL__: JSON.stringify(env.LLM_MODEL ?? ""),
      __LLM_TIMEOUT_MS__: JSON.stringify(Number(env.LLM_TIMEOUT_MS ?? "30000")),
      // 同源代理地址不是密钥，可进入公开产物；代理在服务端持有模型密钥。
      // 优先 process.env，便于部署流水线在不改文件的情况下注入。
      __LLM_PROXY_URL__: JSON.stringify(
        process.env.LLM_PROXY_URL ?? env.LLM_PROXY_URL ?? (devProxy ? "/api/ai" : "")
      )
    },
    build: {
      outDir: mode === "embed" ? "dist-local" : "dist",
      target: "es2022",
      cssCodeSplit: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER
    }
  };
});
