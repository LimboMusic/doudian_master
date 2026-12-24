# `tools/mobile/` — 抖音 App 同行巡检（Appium）

面向 Android 真机的抖音商城同款巡检模块（独立自包含，不依赖旧前端工作台）。

## 常用命令

```bash
npm run mobile:dev             # 启动本机 Appium 服务（127.0.0.1:4723）
npm run mobile:competitor      # 按 config/shop-rules.json 的 watched_products 批量巡检同款价格与销量
npm run mobile:competitor:dry  # 离线演练模式（无需连真机，验证解析与报告生成）
npm run mobile:crawl -- 关键词  # 手动指定单个关键词巡检
```

## 产物位置

- 巡检 Markdown 报告：`data/reports/competitor/YYYY-MM-DD_同行巡检.md`
- 原始 JSON：`data/reports/competitor/YYYY-MM-DD_<关键词>.json`
- 最后一屏控件树（排错用）：`logs/mobile-crawl/last-page.xml`

## 目录文件

| 文件 | 说明 |
|------|------|
| `scripts/mobile-crawl.mjs` | 主力品同行同款巡检主脚本（支持 `--watched` 与 `--dry-run`） |
| `scripts/mobile-dev.mjs` | 启动本机 Appium 服务 |
| `config.ts` / `parse-products.ts` / `mall-demo-flow.ts` | TypeScript 解析与流程模块 |
