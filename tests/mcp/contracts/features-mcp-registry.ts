/**
 * 与 `src/features/index.ts` 注册表一一对应的 MCP 验证入口。
 * AI / 人类按 `protocolMarkdown` 用 Playwright MCP 实录；跑完写入 `.data/mcp-session-records/`。
 * 与 `dist` 的 id/displayName/文件存在性对齐由 `tests/mcp/scripts/verify-offline.ts`（`npm run test`）校验。
 */
export type FeatureMcpRegistryEntry = {
  id: string;
  displayName: string;
  featureModulePath: string;
  /** 相对仓库根的 MCP 步骤文档 */
  protocolMarkdown: string;
  /** 是否需要有效 Playwright storageState（默认 `.data/storage-state.json`） */
  needsStorageState: boolean;
  /** 可选：额外契约 TS（仅 xf 等有 DOM 计数契约） */
  contractModulePath?: string;
};

export const FEATURE_MCP_REGISTRY: readonly FeatureMcpRegistryEntry[] = [
  {
    id: "chain-smoke",
    displayName: "链路冒烟（公网示例页）",
    featureModulePath: "src/features/chain-smoke/index.ts",
    protocolMarkdown: "tests/mcp/features/chain-smoke.md",
    needsStorageState: false,
  },
  {
    id: "login",
    displayName: "登录",
    featureModulePath: "src/features/login/index.ts",
    protocolMarkdown: "tests/mcp/features/login.md",
    needsStorageState: false,
  },
  {
    id: "dashboard",
    displayName: "工作台",
    featureModulePath: "src/features/dashboard/index.ts",
    protocolMarkdown: "tests/mcp/features/dashboard.md",
    needsStorageState: true,
  },
  {
    id: "session-verify",
    displayName: "登录态校验（工作台）",
    featureModulePath: "src/features/session-verify/index.ts",
    protocolMarkdown: "tests/mcp/features/session-verify.md",
    needsStorageState: true,
  },
  {
    id: "feige-workspace",
    displayName: "飞鸽工作台",
    featureModulePath: "src/features/feige-workspace/index.ts",
    protocolMarkdown: "tests/mcp/features/feige-workspace.md",
    needsStorageState: true,
  },
  {
    id: "xf-ali-find-low-goods",
    displayName: "晓风上货·低价好物筛选（1.1）",
    featureModulePath: "src/features/xf-ali-find-low-goods/index.ts",
    protocolMarkdown: "tests/mcp/features/xf-ali-find-low-goods.md",
    needsStorageState: true,
    contractModulePath: "tests/mcp/contracts/xf-low-goods-mcp-contract.ts",
  },
  {
    id: "set-direct-discount",
    displayName: "单品直降（添加商品到福利品通用促销）",
    featureModulePath: "src/features/set-direct-discount/index.ts",
    protocolMarkdown: "tests/mcp/features/set-direct-discount.md",
    needsStorageState: true,
  },
  {
    id: "set-coupon-goods",
    displayName: "优惠券添加商品（8折券模板）",
    featureModulePath: "src/features/set-coupon-goods/index.ts",
    protocolMarkdown: "tests/mcp/features/set-coupon-goods.md",
    needsStorageState: true,
  },
  {
    id: "edit-draft-goods",
    displayName: "编辑草稿商品（改标题/无品牌/裁主图/年龄/删详情图/默认存草稿·EDIT_DRAFT_PUBLISH=1发布）",
    featureModulePath: "src/features/edit-draft-goods/index.ts",
    protocolMarkdown: "tests/mcp/features/edit-draft-goods.md",
    needsStorageState: true,
  },
  {
    id: "competitor-monitor",
    displayName: "同行监控日报（只读 observe）",
    featureModulePath: "src/features/competitor-monitor/index.ts",
    protocolMarkdown: "tests/mcp/features/competitor-monitor.md",
    needsStorageState: false,
  },
] as const;
