/**
 * 与 Web 控制台进度节点共用：步骤定义 + 单行结构化日志。
 * 勿引入 Playwright / Node 特有模块，便于 Vite 从仓库根路径引用。
 */

export const EDIT_DRAFT_GOODS_UI_FEATURE_ID = "edit-draft-goods" as const;

export type EditDraftGoodsStepId =
  | "state_snapshot"
  | "process_item"
  | "open_edit_page"
  | "edit_title"
  | "set_no_brand"
  | "crop_main_image"
  | "adopt_discount"
  | "set_age_14_plus"
  | "clean_detail_images"
  | "save_draft"
  | "publish_product";

export type EditDraftGoodsStateSnapshotMeta = {
  doneCount: number;
  retryingCount: number;
  failedCount: number;
  pendingCount: number;
};

export type EditDraftGoodsProcessItemMeta = {
  productId: string;
  result: "success" | "retry" | "failed";
  current: number;
  total: number;
  retryCount?: number;
};

export type JobStepPhase = "start" | "active" | "done" | "skipped" | "warn" | "error";

export type EditDraftGoodsStepPayload = {
  featureId: typeof EDIT_DRAFT_GOODS_UI_FEATURE_ID;
  stepId: EditDraftGoodsStepId;
  phase: JobStepPhase;
  detail?: string;
  meta?: Record<string, unknown>;
};

export const JOB_STEP_ANCHOR = "__JOB_STEP__";

export function serializeJobStepLine(payload: EditDraftGoodsStepPayload): string {
  return `${JOB_STEP_ANCHOR}${JSON.stringify(payload)}`;
}

export type EditDraftGoodsStepDef = {
  id: EditDraftGoodsStepId;
  title: string;
  description: string;
};

export const EDIT_DRAFT_GOODS_STEPS: readonly EditDraftGoodsStepDef[] = [
  {
    id: "open_edit_page",
    title: "打开草稿编辑页",
    description: "导航到抖店草稿编辑页，等待标题输入框就绪。",
  },
  {
    id: "edit_title",
    title: "修改标题与短标题",
    description: "加前缀、裁剪到平台字符上限（标题≤60、短标题≤24）。",
  },
  {
    id: "set_no_brand",
    title: "设置无品牌",
    description: "点击「无品牌」快捷链接，清空品牌字段。",
  },
  {
    id: "crop_main_image",
    title: "主图3:4智能裁剪",
    description: "点击「从1:1主图智能裁剪」，自动生成3:4封面图。",
  },
  {
    id: "adopt_discount",
    title: "采纳满件折扣",
    description: "点击「一键采纳」应用满件折扣方案。",
  },
  {
    id: "set_age_14_plus",
    title: "设置适用年龄14岁以上",
    description: "将适用年龄选为「14周岁以上」，避免3C认证必填要求。",
  },
  {
    id: "clean_detail_images",
    title: "清理商品详情图",
    description: "删除第4张起所有详情图，仅保留前3张。",
  },
  {
    id: "save_draft",
    title: "保存草稿",
    description: "点击「保存草稿」并等待页面确认「草稿最后保存于」。",
  },
] as const;
