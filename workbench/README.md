# 抖店 React 实时渲染工作台（Workbench）

为「抱抱玩具屋」打造的本地实时运营工作台，基于 Node.js 原生 HTTP + SSE 热监听 + React / Vite / Tailwind CSS / Recharts 构建。

## 目录结构

```text
workbench/
├── server/
│   └── index.mjs        # Node 原生 HTTP + SSE 服务（默认端口 4180，可由 PORT 覆盖）
├── web/                 # React + TypeScript + Vite + Tailwind CSS 前端项目
│   ├── src/
│   │   ├── hooks/useLiveEvents.ts
│   │   ├── pages/
│   │   │   ├── DailyReportPage.tsx   # ① 经营日报
│   │   │   ├── MainImagePage.tsx     # ② 主图优化看板
│   │   │   ├── PricingPage.tsx       # ③ 新品定价试算台
│   │   │   └── ReportsHubPage.tsx    # ④ 运营报告中心
│   │   ├── App.tsx
│   │   └── types.ts
│   └── dist/            # 生产构建产物（由服务器直接托管）
└── README.md
```

## 快速启动

在仓库根目录 `d:\Desktop\FMajor\抖店\doudian_master` 下执行：

```bash
# 1. 首次安装前端依赖并构建
npm --prefix workbench/web install
npm run workbench:build

# 2. 启动工作台（默认 http://127.0.0.1:4180）
npm run workbench
# 或无 watch 启动
npm run workbench:dev
```

前端开发热更新调试：

```bash
# 终端 1：启动后端 API/SSE 服务（4180）
npm run workbench:dev

# 终端 2：启动 Vite Dev Server（自动代理 /api、/assets、/reports-raw 到 4180）
npm --prefix workbench/web run dev
```

## SSE 实时监听范围

后端 `GET /api/events` 使用 `fs.watch`（带防抖）监听以下目录与文件：
- `data/reports/`（recursive）
- `data/assets/`（recursive）
- `data/competitor_snapshots/`（recursive）
- `data/ops_data.db`

文件变动后自动推送 `event: data`（payload: `{ scope, file, ts }`），前端 `useLiveEvents` 收到后静默重新拉取当前视图数据，并在顶栏显示绿色「实时监听中」与最新更新时间。
