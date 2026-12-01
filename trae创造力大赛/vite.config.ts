import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const srcDir = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // 只有本地构建才把密钥写进产物；公开构建必须保持为空。
  const embedKey = mode === "embed";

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
      strictPort: true
    },
    define: {
      __LLM_API_KEY__: JSON.stringify(embedKey ? (env.LLM_API_KEY ?? "") : ""),
      __LLM_BASE_URL__: JSON.stringify(env.LLM_BASE_URL ?? ""),
      __LLM_MODEL__: JSON.stringify(env.LLM_MODEL ?? ""),
      __LLM_TIMEOUT_MS__: JSON.stringify(Number(env.LLM_TIMEOUT_MS ?? "30000"))
    },
    build: {
      outDir: mode === "embed" ? "dist-local" : "dist",
      target: "es2022",
      cssCodeSplit: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER
    }
  };
});
