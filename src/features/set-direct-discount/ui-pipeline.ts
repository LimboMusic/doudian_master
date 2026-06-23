/**
 * 与 Web 控制台进度节点共用：步骤定义 + 单行结构化日志。
 * 勿引入 Playwright / Node 特有模块，便于 Vite 从仓库根路径引用。
 */

export const SET_DIRECT_DISCOUNT_UI_FEATURE_ID = "set-direct-discount" as const;

export type SetDirectDiscountStepId =
  | "open_list"
  | "search_template"
  | "open_edit"
  | "add_product"
  | "search_product"
  | "select_product"
  | "fill_discount"
  | "submit"
  | "confirm_create";

export type JobStepPhase = "start" | "active" | "done" | "skipped" | "warn" | "error";

export type SetDirectDiscountStepPayload = {
  featureId: typeof SET_DIRECT_DISCOUNT_UI_FEATURE_ID;
  stepId: SetDirectDiscountStepId;
  phase: JobStepPhase;
  detail?: string;
  meta?: Record<string, unknown>;
};

export const JOB_STEP_ANCHOR = "__JOB_STEP__";

export function serializeJobStepLine(payload: SetDirectDiscountStepPayload): string {
  return `${JOB_STEP_ANCHOR}${JSON.stringify(payload)}`;
}

export type SetDirectDiscountStepDef = {
  id: SetDirectDiscountStepId;
  title: string;
  description: string;
};

export const SET_DIRECT_DISCOUNT_STEPS: readonly SetDirectDiscountStepDef[] = [
  {
    id: "open_list",
    title: "打开单品直降列表",
    description: "进入「单品直降」活动管理列表页。",
  },
  {
    id: "search_template",
    title: "搜索活动模板",
    description: "按活动名称搜索「福利品通用促销」模板并查询。",
  },
  {
    id: "open_edit",
    title: "打开编辑页",
    description: "点击「编辑」在新 Tab 中打开活动编辑页。",
  },
  {
    id: "add_product",
    title: "添加商品",
    description: "点击「添加商品」按钮，打开商品选择弹窗。",
  },
  {
    id: "search_product",
    title: "按 ID 搜索商品",
    description: "在弹窗内填入商品 ID 并触发搜索。",
  },
  {
    id: "select_product",
    title: "选中并确认",
    description: "勾选目标商品行，点「确定」关闭弹窗。",
  },
  {
    id: "fill_discount",
    title: "填写直降与限购",
    description: "填写直降金额（10 元）和每人限购数量（5 件）。",
  },
  {
    id: "submit",
    title: "提交",
    description: "点击「提交」按钮，等待服务端响应。",
  },
  {
    id: "confirm_create",
    title: "确认创建",
    description: "若出现低价风险弹窗，点「仍要创建」完成流程。",
  },
] as const;
