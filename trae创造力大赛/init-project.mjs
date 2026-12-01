#!/usr/bin/env node
/**
 * 基于 AGENTS.md 的益迹 ImpactTrace 项目初始化脚本。
 *
 * 用法：
 *   node init-project.mjs                 仅生成目录与配置骨架（不覆盖已有文件）
 *   node init-project.mjs --install       生成后安装依赖，并把 ESLint/类型/测试环境依赖锁定为精确版本
 *   node init-project.mjs --force         覆盖已存在的配置文件
 *   node init-project.mjs --dry-run       只打印将执行的操作，不写盘
 *
 * 依据：AGENTS.md 第 4 节技术栈、第 5 节目录；docs/DEVELOPMENT_DESIGN.md 2.2–2.4。
 * 脚本不修改 AGENTS.md、docs/ 与任何既有业务代码。
 */
import { mkdir, writeFile, access } from "node:fs/promises";
import { constants } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const flags = new Set(process.argv.slice(2));
const dryRun = flags.has("--dry-run");
const force = flags.has("--force");
const withInstall = flags.has("--install");

if (flags.has("--help")) {
  console.log(
    [
      "用法: node init-project.mjs [--install] [--force] [--dry-run]",
      "  --install  生成后执行 npm install，并锁定 ESLint/类型/测试环境依赖版本",
      "  --force    覆盖已存在的配置文件",
      "  --dry-run  只打印操作，不写盘"
    ].join("\n")
  );
  process.exit(0);
}

/** 需要创建的空目录（叶子目录写入 .gitkeep） */
const emptyDirs = [
  "src/app/demo",
  "src/app/workspace/projects/[projectId]/activities/new",
  "src/app/workspace/projects/[projectId]/evidence",
  "src/app/workspace/reports/[reportId]",
  "src/app/api/ai/extract",
  "src/components/layout",
  "src/components/project",
  "src/components/activity",
  "src/components/evidence",
  "src/components/report",
  "src/components/ui",
  "src/domain",
  "src/data/repositories",
  "src/data/migrations",
  "src/data/demo",
  "src/ai",
  "src/lib",
  "src/hooks",
  "tests/unit",
  "tests/integration",
  "tests/e2e",
  "tests/fixtures"
];

/** 需要写入的文件；内容与 AGENTS.md、DEVELOPMENT_DESIGN 保持一致 */
const files = {
  "package.json": `{
  "name": "impacttrace",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
  },
  "dependencies": {
    "next": "16.4.6",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "dexie": "4.4.7",
    "dexie-react-hooks": "4.4.0",
    "zod": "4.6.7",
    "fflate": "0.8.3",
    "date-fns": "4.4.0"
  },
  "devDependencies": {
    "typescript": "6.0.3",
    "vitest": "5.1.2",
    "@testing-library/react": "16.3.3",
    "@playwright/test": "1.65.1",
    "@axe-core/playwright": "4.14.1",
    "eslint": "9.x",
    "eslint-config-next": "16.4.6",
    "@types/node": "24.x",
    "@types/react": "19.x",
    "@types/react-dom": "19.x",
    "jsdom": "latest",
    "fake-indexeddb": "latest"
  }
}
`,

  "tsconfig.json": `{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "es2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts"
  ],
  "exclude": ["node_modules", ".next"]
}
`,

  "next.config.ts": `import type { NextConfig } from "next";

// 安全响应头见 AGENTS.md 第 10 节；CSP 首版允许 Next 内联引导脚本，后续可改为 nonce/hash。
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'"
    ].join("; ")
  }
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  }
};

export default nextConfig;
`,

  "eslint.config.mjs": `import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// eslint-config-next 16 直接导出 flat config 数组，无需 FlatCompat。
const config = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**"
    ]
  }
];

export default config;
`,

  "vitest.config.mts": `import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    exclude: ["tests/e2e/**", "node_modules/**"],
    passWithNoTests: true
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url))
    }
  }
});
`,

  "tests/setup.ts": `// Dexie 集成测试在 Node 环境使用 fake-indexeddb；组件测试使用 jsdom（见 vitest.config.ts）。
import "fake-indexeddb/auto";
`,

  "playwright.config.ts": `import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry"
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }
    },
    {
      name: "mobile-360",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 360, height: 800 },
        isMobile: true,
        hasTouch: true
      }
    }
  ]
});
`,

  ".gitignore": `node_modules/
.next/
out/
coverage/
playwright-report/
test-results/
*.log
.env
.env.local
.env.*.local
!.env.example
.DS_Store
`,

  ".env.example": `# 仅服务端使用；不得提交真实值（见 AGENTS.md 第 9、10 节）
LLM_BASE_URL=
LLM_API_KEY=
LLM_MODEL=
LLM_TIMEOUT_MS=30000
LLM_JSON_MODE=true
AI_MAX_INPUT_CHARS=6000
AI_MAX_CLAIMS=6
AI_MAX_REQUESTS_PER_HOUR_PER_IP=20
`,

  "src/app/globals.css": `:root {
  --canvas: #E4EAE4;
  --surface: #F8F7F1;
  --ink: #17251F;
  --ink-secondary: #52645B;
  --primary: #156B5B;
  --warning: #8C661A;
  --risk: #A53C32;
  --ai: #3D5F78;
  --focus: #E3A73F;
  --font-sans: "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  --font-serif: "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif;
}

* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  padding: 0;
}

body {
  background: var(--canvas);
  color: var(--ink);
  font-family: var(--font-sans);
  line-height: 1.75;
}

main {
  max-width: 1240px;
  margin: 0 auto;
  padding: 72px 32px;
}

h1 {
  font-family: var(--font-serif);
  font-size: clamp(28px, 3vw, 38px);
  line-height: 1.2;
}

@media (max-width: 640px) {
  main {
    padding: 40px 20px;
  }
}
`,

  "src/app/layout.tsx": `import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "益迹 ImpactTrace",
  description: "不让 AI 编造公益成果——每条结论都有出处，每个数字都能复算。"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
`,

  "src/app/page.tsx": `export default function HomePage() {
  return (
    <main>
      <h1>益迹 ImpactTrace</h1>
      <p>
        面向高校志愿团队和小型公益机构的本地优先证据工作台。项目骨架已初始化，
        下一步按 docs/PRD.md 与 docs/DEVELOPMENT_DESIGN.md 实现 S01 首页。
      </p>
    </main>
  );
}
`,

  "src/app/api/health/route.ts": `export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({
    status: "ok",
    version: process.env.VERCEL_GIT_COMMIT_SHA ?? "local"
  });
}
`
};

async function exists(target) {
  try {
    await access(target, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function run(command, args) {
  console.log("> " + command + " " + args.join(" "));
  execFileSync(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32"
  });
}

async function main() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 24) {
    console.error("需要 Node.js 24 LTS 或更高版本，当前为 " + process.version);
    process.exit(1);
  }

  let created = 0;
  let skipped = 0;

  for (const dir of emptyDirs) {
    if (dryRun) {
      console.log("[dry-run] mkdir " + dir);
      continue;
    }
    await mkdir(path.join(root, dir), { recursive: true });
    const keep = path.join(root, dir, ".gitkeep");
    if (!(await exists(keep))) {
      await writeFile(keep, "", "utf8");
    }
  }

  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(root, relative);
    const had = await exists(target);

    if (had && !force) {
      console.log("skip    " + relative + "（已存在，使用 --force 覆盖）");
      skipped += 1;
      continue;
    }
    if (dryRun) {
      console.log("[dry-run] " + (had ? "overwrite " : "create    ") + relative);
      created += 1;
      continue;
    }

    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, "utf8");
    console.log((had ? "update  " : "create  ") + relative);
    created += 1;
  }

  if (withInstall) {
    if (dryRun) {
      console.log("[dry-run] npm install");
      console.log("[dry-run] npm install --save-exact eslint@9 @eslint/eslintrc jsdom fake-indexeddb @types/node@24 @types/react@19 @types/react-dom@19");
    } else {
      run("npm", ["install"]);
      run("npm", [
        "install",
        "--save-exact",
        "eslint@9",
        "jsdom",
        "fake-indexeddb",
        "@types/node@24",
        "@types/react@19",
        "@types/react-dom@19"
      ]);
    }
  }

  console.log("初始化完成：写入 " + created + " 个文件，跳过 " + skipped + " 个已有文件。");
  console.log("下一步：");
  if (!withInstall) {
    console.log("  node init-project.mjs --install");
  }
  console.log("  npm run dev");
  console.log("  npx playwright install        # 首次运行 E2E 前");
  console.log("  npm run lint && npm run typecheck && npm run test && npm run test:e2e && npm run build");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
