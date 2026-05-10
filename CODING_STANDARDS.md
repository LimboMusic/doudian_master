# 抖店项目代码规范

> 本规范适用于 `src/`（脚本/后端）、`web/`（前端）、`tests/`（测试）所有代码。与项目技术栈（Node.js + TypeScript + Playwright + Express + React + Tailwind）保持一致。

---

## 📚 规范文档索引

本文件为合订版，各模块规范已拆分至 `docs/` 目录：

| 模块 | 拆分文件 | 本章对应 |
|------|----------|----------|
| 通用规范 | [`docs/STANDARDS_GENERAL.md`](docs/STANDARDS_GENERAL.md) | 第一节 |
| 脚本/功能 | [`docs/STANDARDS_SCRIPT.md`](docs/STANDARDS_SCRIPT.md) | 第二节 |
| 后端 API | [`docs/STANDARDS_BACKEND.md`](docs/STANDARDS_BACKEND.md) | 第三节 |
| 前端 | [`docs/STANDARDS_FRONTEND.md`](docs/STANDARDS_FRONTEND.md) | 第四节 |
| 测试 | [`docs/STANDARDS_TEST.md`](docs/STANDARDS_TEST.md) | 第五节 |
| **入口指南** | [`docs/CODING_GUIDE.md`](docs/CODING_GUIDE.md) | - |

AI 修改代码时将自动读取对应模块的规范文件。

---

## 一、通用规范（所有代码）

### 1.1 TypeScript 配置

| 项目 | 配置 |
|------|------|
| 目标版本 | ES2022 |
| 模块系统 | NodeNext（脚本/后端）/ ESNext（前端） |
| 严格模式 | 启用（`strict: true`） |
| 跳过库检查 | 启用（`skipLibCheck: true`） |

### 1.2 命名规范

| 类型 | 规范 | 示例 |
|------|------|------|
| 文件/目录 | 小写 + 连字符 | `feature-run-history.ts`, `doudian-session.ts` |
| 组件文件（前端） | PascalCase | `HookUsageCharts.tsx`, `AdminShell.tsx` |
| 类型/接口 | PascalCase | `FeatureModule`, `FeatureRunContext` |
| 函数/变量 | camelCase | `launchContext()`, `storageStatePath` |
| 常量 | 大写下划线分隔 | `DEFAULT_DOUDIAN_BASE_URL`, `RECENT_RUNS_LIMIT` |
| React 组件 | PascalCase + 函数式 | `export function HooksPage()` |
| 私有方法 | 下划线前缀（可选） | `_privateMethod()` |

### 1.3 导入规范

```typescript
// 1. 标准库（按字母顺序）
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

// 2. 第三方库
import express from "express";
import { chromium, type Browser, type Page } from "playwright";

// 3. 类型导入使用 type 关键字
import type { FeatureModule } from "../types.js";
import type { Response } from "express";

// 4. 项目内部模块（按层级，由远及近）
import { listFeatures } from "../features/index.js";
import { log } from "../../utils/logger.js";
```

**关键规则：**
- 第三方库类型导入显式使用 `type` 关键字
- 项目内部导入使用 `.js` 扩展名（ESM 规范）
- 禁止使用 `*` 通配导入（除非必要）

### 1.4 注释规范

```typescript
/** JSDoc 风格用于公共 API */
export type FeatureRunContext = {
  page: Page;
  /** 抖店后台 origin，便于拼 URL */
  baseUrl: string;
  /** 可选：用于登录成功后写入 storageState 等 */
  browserContext?: BrowserContext;
};

// 行内注释用于实现细节说明
await page.goto(landing, { waitUntil: "load", timeout: 120_000 });
try {
  await page.waitForLoadState("networkidle", { timeout: 25_000 });
} catch {
  /* 站点若有长连接，networkidle 可能超时；仍以 load 结果为准 */
}
```

---

## 二、脚本代码规范（`src/features/`, `src/utils/`）

### 2.1 模块结构

每个 feature 模块必须导出 `FeatureModule` 对象：

```typescript
// src/features/<slug>/index.ts
import type { FeatureModule } from "../types.js";

export const xxxFeature: FeatureModule = {
  id: "slug",           // 目录名 slug
  displayName: "中文说明", // 对应后台哪一页
  async run({ page, baseUrl, browserContext }) {
    // 实现逻辑
  },
};
```

### 2.2 日志规范

统一使用 `src/utils/logger.ts`：

```typescript
import { log } from "../../utils/index.js";

log.info("[feature-id] 操作说明:", value);
log.warn("[feature-id] 警告信息", detail);
log.error("[feature-id] 错误信息", error);
```

**规则：**
- 所有日志以 `[feature-id]` 前缀开头
- 敏感信息（密码、Token）不得打印
- 对象使用逗号分隔而非字符串拼接（便于结构化日志）

### 2.3 异步与错误处理

```typescript
// 超时使用数字字面量（下划线分隔）
await page.waitForSelector(".element", { timeout: 30_000 });

// 预期可能失败的操作用 try/catch，不阻塞主流程
try {
  await page.waitForLoadState("networkidle", { timeout: 25_000 });
} catch {
  /* 站点若有长连接，networkidle 可能超时；仍以 load 结果为准 */
}

// 函数返回类型显式声明（复杂类型）
export type LaunchResult = {
  browser: Browser;
  context: BrowserContext;
  page: Page;
  close: () => Promise<void>;
};

export async function launchContext(): Promise<LaunchResult> {
  // ...
}
```

### 2.4 选择器规范

Playwright 选择器应优先使用语义化方式：

```typescript
// 推荐：文本匹配（页面改版更稳定）
await page.getByText("登录").click();

// 推荐：ARIA 角色
await page.getByRole("button", { name: "确认" }).click();

// 备选：CSS 选择器（配合 codegen 校准）
await page.locator('[data-testid="submit"]').click();

// 避免：过于具体的路径选择器
// ❌ await page.locator("div.container > div.header > button.btn-primary").click();
```

### 2.5 环境变量配置

统一在 `src/utils/config.ts` 管理：

```typescript
// 配置项使用懒加载 + 默认值
export const appConfig = {
  get baseUrl() {
    return process.env.DOUDIAN_BASE_URL ?? "https://fxg.jinritemai.com";
  },
  get storageStatePath() {
    return process.env.STORAGE_STATE_PATH ?? path.join(repoRoot, ".data", "storage-state.json");
  },
};
```

---

## 三、后端代码规范（`src/server/`）

### 3.1 Express API 规范

```typescript
// 路由处理函数使用显式类型
import type { Response, Request } from "express";

// 成功响应
app.get("/api/features", (_req, res) => {
  const rows = listFeatures().map((f) => ({ id: f.id, displayName: f.displayName }));
  res.json(rows);
});

// 错误响应统一格式
app.get("/api/feature-runs", (req, res) => {
  try {
    // ...
    res.json({ ok: true as const, runs: rows });
  } catch (e) {
    res.status(500).json({ ok: false as const, error: String(e) });
  }
});
```

### 3.2 类型定义

```typescript
// 复杂类型单独定义
/**
 * `.data/hook-usage.json` 汇总项
 * 与 harness/lib/hook-usage-tracker.mjs 一致
 */
type HookAgg = {
  event: string;
  script: string;
  invocations: number;
  failures: number;
  total_duration_ms: number;
  last_at: string | null;
  last_exit_code: number | null;
};

type JobRecord = {
  kind: JobKind;
  jobId: string;
  featureId: string | null;
  // ...
};
```

### 3.3 进程管理

```typescript
// 子进程管理使用 Map 存储
const jobs = new Map<string, JobRecord>();

// 清理逻辑集中处理
function killAllJobs(): void {
  for (const [, job] of jobs) {
    try {
      job.proc.kill("SIGTERM");
    } catch {
      /* ignore */
    }
  }
  jobs.clear();
}

// 信号处理
process.on("SIGINT", () => {
  killAllJobs();
  process.exit(0);
});
```

### 3.4 SSE（Server-Sent Events）规范

```typescript
app.get("/api/jobs/:jobId/logs", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: "job not found" });
    return;
  }
  // 必须设置 headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  // ...
});
```

---

## 四、前端代码规范（`web/src/`）

### 4.1 React 组件规范

```typescript
// 使用函数式组件 + 显式返回类型（可选）
import { useCallback, useEffect, useState } from "react";

// 组件 Props 类型定义
interface HooksPageProps {
  initialData?: HookUsageData;
}

// 导出函数组件
export function HooksPage({ initialData }: HooksPageProps) {
  const [data, setData] = useState(initialData ?? null);
  
  // 回调使用 useCallback
  const load = useCallback(async () => {
    // ...
  }, []);
  
  // Effect 清理
  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(id);
  }, [load]);
  
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* JSX */}
    </div>
  );
}
```

### 4.2 导入顺序

```typescript
// 1. React 核心
import { useState, useCallback } from "react";

// 2. 第三方库
import { BrowserRouter, Route, Routes } from "react-router-dom";

// 3. 项目内部（使用 @ 别名）
import { fetchHookUsage } from "@/api/client";
import type { HookAgg } from "@/api/types";
import { formatAsiaShanghai } from "@/lib/format-time";

// 4. 相对路径导入（同级或近级组件）
import { HookUsageCharts } from "@/components/hooks/HookUsageCharts";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
```

### 4.3 Tailwind CSS 规范

```tsx
// 使用 Tailwind 的类名组合，保持顺序：
// 1. 布局（position, display）
// 2. 盒模型（margin, padding, width, height）
// 3. 视觉（background, border, shadow）
// 4. 文字（font, text, color）
// 5. 交互（hover, focus, cursor）

// 示例
<div className="
  relative flex items-center gap-2 
  mx-auto max-w-6xl px-4 py-6 
  rounded-lg border bg-card shadow-sm 
  text-sm font-medium text-foreground 
  hover:bg-accent hover:text-accent-foreground
">

// 复杂样式使用 clsx / cn 工具函数
import { cn } from "@/lib/utils";

className={cn(
  "flex items-center gap-2 rounded-md px-3 py-2",
  variant === "default" && "bg-primary text-primary-foreground",
  variant === "destructive" && "bg-destructive text-white",
  isActive && "ring-2 ring-ring ring-offset-2"
)}
```

### 4.4 UI 组件规范

基于 shadcn/ui 风格，使用以下组件库结构：

```typescript
// 基础组件在 @/components/ui/
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

// 组件 Props 使用 interface 定义
interface CardProps {
  title: string;
  description?: string;
  children: React.ReactNode;
}
```

### 4.5 状态管理

```typescript
// 使用 React hooks 进行状态管理
const [data, setData] = useState<DataType | null>(null);
const [err, setErr] = useState<string | null>(null);

// 异步加载使用 useCallback + useEffect
const load = useCallback(async () => {
  try {
    const result = await fetchData();
    setData(result);
    setErr(null);
  } catch (e) {
    setErr(String(e));
  }
}, []);

useEffect(() => {
  void load();
}, [load]);
```

---

## 五、测试代码规范（`tests/`）

### 5.1 测试文件命名

| 类型 | 命名 | 示例 |
|------|------|------|
| 单元测试 | `*.spec.ts` | `password-login-config.spec.ts` |
| E2E 测试 | `*.e2e.spec.ts` | `login-password.e2e.spec.ts` |

### 5.2 Playwright 测试规范

```typescript
import { expect, test } from "@playwright/test";

// 使用 describe 分组
test.describe("login password E2E @douyin", () => {
  // 条件跳过
  test.beforeEach(() => {
    test.skip(
      !process.env.DOUDIAN_E2E_LOGIN,
      "Set DOUDIAN_E2E_LOGIN=1 to run"
    );
  });
  
  test("performPasswordLogin leaves FXG login wall", async ({ page, context }) => {
    // 添加测试注解
    test.info().annotations.push({
      type: "storage-state-path",
      description: storagePath,
    });
    
    // 执行测试
    await performPasswordLogin(page, baseUrl);
    
    // 断言
    expect(isLikelyFxgLoginWall(page.url())).toBe(false);
    
    // 条件性清理
    if (saveAfterLogin) {
      await saveStorageState(context);
    }
  });
});
```

### 5.3 测试导入规范

```typescript
// 测试内引用编译后的代码（从 dist/ 导入）
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const pwdHref = pathToFileURL(
  path.join(repoRoot, "dist/utils/doudian-password-login.js")
).href;

const pwdMod = await import(pwdHref);
```

### 5.4 测试环境控制

```typescript
// 使用环境变量控制测试执行
test.skip(
  !process.env.DOUDIAN_E2E_LOGIN ||
    !["1", "true", "yes", "on"].includes(process.env.DOUDIAN_E2E_LOGIN.trim().toLowerCase()),
  "Set DOUDIAN_E2E_LOGIN=1 plus credentials in .env"
);

// 控制台输出用于调试（标记 eslint 忽略）
// eslint-disable-next-line no-console -- E2E operator visibility
console.log(`[e2e-login] storage path: ${storagePath}`);
```

---

## 六、代码提交规范

### 6.1 提交信息格式

```
<type>(<scope>): <subject>

<body>

<footer>
```

**类型（type）：**
- `feat`: 新功能
- `fix`: 修复
- `refactor`: 重构
- `docs`: 文档
- `style`: 格式调整（不影响代码逻辑）
- `test`: 测试相关
- `chore`: 构建/工具/依赖

**示例：**
```
feat(login): 添加密码自动登录功能

- 支持邮箱+密码自动填充
- 滑块验证码人工处理流程
- 登录成功后自动保存 storage-state

BREAKING CHANGE: 环境变量 DOUDIAN_PASSWORD_LOGIN 需手动开启
```

### 6.2 代码审查清单

提交前自检：
- [ ] `npm run build` 通过（无 TypeScript 错误）
- [ ] 新功能添加对应测试
- [ ] 敏感信息未提交（检查 `.env`, `storage-state.json`）
- [ ] 日志包含 `[feature-id]` 前缀
- [ ] 选择器已用 `codegen` 验证（必要时）

---

## 七、目录结构速查

```
doudian-master/
├── src/
│   ├── cli.ts              # CLI 入口
│   ├── features/           # 业务功能模块
│   │   ├── types.ts        # FeatureModule 类型定义
│   │   ├── index.ts        # 功能注册表
│   │   └── */index.ts      # 各功能实现
│   ├── server/             # Express API 服务
│   │   ├── main.ts         # 服务入口
│   │   └── feature-run-history.ts
│   └── utils/              # 工具函数
│       ├── browser.ts      # Playwright 封装
│       ├── config.ts       # 配置管理
│       ├── doudian-session.ts
│       └── logger.ts       # 日志工具
├── web/
│   ├── src/
│   │   ├── App.tsx         # 根组件
│   │   ├── api/            # API 客户端
│   │   ├── components/     # 组件
│   │   │   ├── hooks/      # Hooks 相关组件
│   │   │   └── ui/         # UI 基础组件
│   │   ├── layouts/        # 布局组件
│   │   ├── lib/            # 工具函数
│   │   └── pages/          # 页面组件
│   ├── tsconfig.json       # 前端 TS 配置
│   └── vite.config.ts      # Vite 配置
├── tests/                  # 测试代码
├── harness/                # Cursor hooks 脚本
└── .data/                  # 运行时数据（gitignore）
```

---

## 八、参考链接

- [TypeScript 官方规范](https://www.typescriptlang.org/docs/handbook/declaration-files/do-s-and-don-ts.html)
- [Playwright 最佳实践](https://playwright.dev/docs/best-practices)
- [React 风格指南](https://react.dev/learn/thinking-in-react)
- [Tailwind CSS 类名排序](https://tailwindcss.com/blog/automatic-class-sorting-with-prettier)
