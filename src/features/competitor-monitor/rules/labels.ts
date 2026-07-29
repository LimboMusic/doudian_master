/**
 * Stable reason-code → Chinese explanation mapping for quality gates.
 * Report/Web must use this map (or GateEvaluation.labelZh) — no ad-hoc labels.
 */

export type ReasonLabel = {
  labelZh: string;
  definitionZh: string;
  nextActionZh: string;
};

export const REASON_LABELS: Record<string, ReasonLabel> = {
  execution_incomplete: {
    labelZh: "执行不完整",
    definitionZh: "必需 Step 未全部到达成功终态",
    nextActionZh: "查看失败/跳过 Step 后 resume 或 repair_probe",
  },
  evidence_incomplete: {
    labelZh: "证据不完整",
    definitionZh: "manifest integrity 失败或 evidenceRef 缺失",
    nextActionZh: "补齐缺失证据引用后重新渲染报告",
  },
  source_degraded: {
    labelZh: "来源已降级",
    definitionZh: "Compass/抖音/晓风至少一个不可用或降级",
    nextActionZh: "按资源矩阵修复对应来源后同日 repair_probe",
  },
  coverage_low: {
    labelZh: "字段覆盖不足",
    definitionZh: "总体字段覆盖率低于健康阈值（仅健康指标）",
    nextActionZh: "补采缺失字段；覆盖率不能抵消关键门槛",
  },
  pointer_inconsistent: {
    labelZh: "指针不一致",
    definitionZh: "观察/正式推荐指针与门槛结论不一致",
    nextActionZh: "阻止更新正式指针并人工核对",
  },
  product_identity_unresolved: {
    labelZh: "商品身份未确认",
    definitionZh: "稳定商品 ID 与分享链接未能交叉验证",
    nextActionZh: "补采分享链接或商品详情身份证据",
  },
  share_link_missing: {
    labelZh: "分享链接缺失",
    definitionZh: "缺少符合当前 schema 的抖音分享短链",
    nextActionZh: "refresh_share_link 或 deep-dive 补采",
  },
  shop_id_unresolved_keep_provisional: {
    labelZh: "店铺身份仍为临时",
    definitionZh: "跨店/同款统计要求 confirmed 店铺身份",
    nextActionZh: "连续正式日补采店铺身份；满 3 日失败则 exhausted",
  },
  insufficient_history: {
    labelZh: "正式历史不足",
    definitionZh: "首次正式快照后 5 日内不足 4 个可比正式快照",
    nextActionZh: "等待下一正式日 daily_observe，禁止用辅助快照凑数",
  },
  snapshot_gap: {
    labelZh: "快照间隔异常",
    definitionZh: "相邻正式快照间隔不在 18–30 小时或口径不一致",
    nextActionZh: "保留已有快照继续积累；口径变更才重置",
  },
  signals_insufficient: {
    labelZh: "独立信号不足",
    definitionZh: "需 ≥2 个独立信号且含连续增长或跨店验证",
    nextActionZh: "继续观察至信号达标",
  },
  same_product_insufficient: {
    labelZh: "严格同款群不足",
    definitionZh: "需 ≥3 家 confirmed 店铺，或 ≥2 家 confirmed 同步增长",
    nextActionZh: "补采严格同款；相似款不得替代",
  },
  no_grade_a_source: {
    labelZh: "无 A 级货源",
    definitionZh: "缺少严格同款、SKU 明确且新鲜的 A 级货源",
    nextActionZh: "晓风补采严格同款货源",
  },
  cost_uncertain: {
    labelZh: "完整成本不足",
    definitionZh: "正式推荐需可追溯成本上界（SKU/运费/费用/损耗）",
    nextActionZh: "补齐运费与费用后重算成本上界",
  },
  cost_observe_only: {
    labelZh: "成本仅观察可用",
    definitionZh: "仅有来源价下界，缺少正式推荐所需上界",
    nextActionZh: "补齐上界组件后再评估正式推荐",
  },
  price_not_replicable: {
    labelZh: "价格不可复制",
    definitionZh: "计划价高于市场价或扣成本上界后利润不达标",
    nextActionZh: "调整定价模板或等待更优货源",
  },
  brand_or_ip_risk: {
    labelZh: "品牌/IP 风险",
    definitionZh: "存在品牌或 IP 风险且无非官方在售例外证据",
    nextActionZh: "提供非官方旗舰店在售详情证据，或排除候选",
  },
  brand_or_ip_exception_applied: {
    labelZh: "品牌/IP 例外已解除",
    definitionZh: "已验证非官方旗舰店在售，仅解除品牌/IP 自动否决",
    nextActionZh: "继续评估资质、身份、货源与成本门槛",
  },
  high_qualification_risk: {
    labelZh: "高资质风险",
    definitionZh: "资质合规风险一票否决",
    nextActionZh: "排除候选或人工关闭风险后重评",
  },
  identity_conflict: {
    labelZh: "身份/SKU 冲突",
    definitionZh: "商品身份、SKU 或版本存在严重冲突",
    nextActionZh: "人工复核身份证据",
  },
  discovery_source_exhausted: {
    labelZh: "发现来源已耗尽",
    definitionZh: "单一来源达到真实返回上限，不伪造商品",
    nextActionZh: "启用其他类目/搜索入口继续发现",
  },
  after_cutoff: {
    labelZh: "已过时间窗口",
    definitionZh: "上海时区 17:00 后不得启动新原子 Step",
    nextActionZh: "收尾已启动 Step，次日再启动",
  },
  resource_unavailable: {
    labelZh: "资源不可用",
    definitionZh: "预检发现设备、登录态或 Edge profile 不可用",
    nextActionZh: "修复资源后按来源级降级策略重跑",
  },
};

export function labelForReason(reasonCode: string): ReasonLabel {
  return (
    REASON_LABELS[reasonCode] ?? {
      labelZh: reasonCode,
      definitionZh: reasonCode,
      nextActionZh: "查看证据后人工决策",
    }
  );
}

export const TRI_AXIS_LABELS = {
  executionStatus: {
    running: { zh: "执行中", code: "running" },
    completed: { zh: "已完成", code: "completed" },
    failed: { zh: "失败", code: "failed" },
    cancelled: { zh: "已取消", code: "cancelled" },
  },
  qualityStatus: {
    complete: { zh: "完整", code: "complete" },
    partial: { zh: "部分完成", code: "partial" },
    degraded: { zh: "已降级", code: "degraded" },
  },
  recommendationStatus: {
    eligible: { zh: "可正式推荐", code: "eligible" },
    warming_up: { zh: "历史积累中", code: "warming_up" },
    blocked: { zh: "暂不具备推荐资格", code: "blocked" },
  },
} as const;

export const INTENT_LABELS: Record<string, string> = {
  daily_observe: "每日观察",
  repair_probe: "同日修复探测",
  new_formal_snapshot: "新建正式快照",
};
