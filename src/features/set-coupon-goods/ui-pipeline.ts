/**
 * 与 Web 控制台进度节点共用：步骤定义 + 单行结构化日志。
 * 勿引入 Playwright / Node 特有模块，便于 Vite 从仓库根路径引用。
 */

export const SET_COUPON_GOODS_UI_FEATURE_ID = "set-coupon-goods" as const;

export type SetCouponGoodsStepId =
  | "open_coupon_list"
  | "open_edit"
  | "add_product"
  | "search_product"
  | "select_product"
  | "submit"
  | "confirm_create";

export type JobStepPhase = "start" | "active" | "done" | "skipped" | "warn" | "error";

export type SetCouponGoodsStepPayload = {
  featureId: typeof SET_COUPON_GOODS_UI_FEATURE_ID;
  stepId: SetCouponGoodsStepId;
  phase: JobStepPhase;
  detail?: string;
  meta?: Record<string, unknown>;
};

export const JOB_STEP_ANCHOR = "__JOB_STEP__";

export function serializeJobStepLine(payload: SetCouponGoodsStepPayload): string {
  return `${JOB_STEP_ANCHOR}${JSON.stringify(payload)}`;
}

export type SetCouponGoodsStepDef = {
  id: SetCouponGoodsStepId;
  title: string;
  description: string;
};

export const SET_COUPON_GOODS_STEPS: readonly SetCouponGoodsStepDef[] = [
  {
    id: "open_coupon_list",
    title: "打开优惠券列表",
    description: "进入「优惠券管理」列表页（tab=manage）。",
  },
  {
    id: "open_edit",
    title: "打开券编辑页",
    description: "找到模板券（ID: 7654427489674723622），点「查看/编辑」在新 Tab 打开。",
  },
  {
    id: "add_product",
    title: "添加商品",
    description: "点击「添加商品」按钮，打开商品选择弹窗。",
  },
  {
    id: "search_product",
    title: "按 ID 搜索商品",
    description: "在弹窗内输入商品 ID，按 Enter 搜索。",
  },
  {
    id: "select_product",
    title: "勾选并选择",
    description: "勾选结果行中的商品，点「选择」确认。",
  },
  {
    id: "submit",
    title: "提交",
    description: "点击「提交」按钮，等待服务端响应。",
  },
  {
    id: "confirm_create",
    title: "确认创建",
    description: "若出现低价风险弹窗，等待 5 s 后点「仍要创建」完成流程。",
  },
] as const;
