import type {
  Candidate,
  ComparableVariant,
  CostEstimate,
  ProductSnapshot,
  SameProductGroup,
  SourceOffer,
} from "./domain/index.js";
import { SHARE_URL_SCHEMA_VERSION } from "./domain/index.js";

export type FixturePack = {
  id: string;
  description: string;
  snapshots: ProductSnapshot[];
  candidates: Candidate[];
  variants: ComparableVariant[];
  offers: SourceOffer[];
  costs: CostEstimate[];
  brandOrIpRiskIds: string[];
  /** Verified non-official flagship on-sale evidence bound to product identity (lifts brand/IP auto-veto only). */
  brandOrIpNonOfficialOnSaleIds?: string[];
  agentFail?: boolean;
  partialSources?: boolean;
};

function snap(
  partial: Omit<ProductSnapshot, "schemaVersion" | "shareUrlSchemaVersion"> & {
    shareUrl?: string;
  },
): ProductSnapshot {
  return {
    schemaVersion: 1,
    shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    ...partial,
  };
}

function candidate(partial: Omit<Candidate, "schemaVersion">): Candidate {
  return { schemaVersion: 1, ...partial };
}

const BASE_PRODUCT = "prod-plush-001";

function fourDayFormalSnapshots(productId: string): ProductSnapshot[] {
  const days = ["2026-07-14", "2026-07-15", "2026-07-16", "2026-07-17"];
  const lowers = [100, 200, 350, 500];
  return days.map((d, i) =>
    snap({
      snapshotId: `snap-${productId}-${d}`,
      productId,
      reportDate: d,
      capturedAt: `${d}T02:00:00.000Z`, // ~10:00 Shanghai
      role: "formal",
      source: "fixture",
      title: "治愈系毛绒挂件 14cm",
      salesRange: { lower: lowers[i]!, upper: lowers[i]! + 100, raw: `${lowers[i]}+` },
      rank: 50 - i * 5,
      shareUrl: "https://v.douyin.com/Abc123Xy/",
      shareCode: "Abc123Xy",
      matchedIdFields: ["productId"],
      copyMethod: "fixture",
      schemaWindowKey: "compass-1d-v1",
      shop: {
        schemaVersion: 1,
        shopId: "shop-peer-1",
        shopName: "Peer Shop",
        identityStatus: "confirmed",
        identityAttemptDays: [],
      },
    }),
  );
}

function goodVariants(candidateId: string): ComparableVariant[] {
  return [1, 2, 3].map((i) => ({
    schemaVersion: 1 as const,
    variantId: `var-${candidateId}-${i}`,
    productId: `${BASE_PRODUCT}-v${i}`,
    shopId: `shop-peer-${i}`,
    match: "strict_same" as const,
    title: `同款挂件 ${i}`,
    shareUrl: `https://v.douyin.com/Var000${i}/`,
    evidenceIds: [`ev-var-${i}`],
  }));
}

function gradeAOffer(candidateId: string): SourceOffer {
  return {
    schemaVersion: 1,
    offerId: `offer-${candidateId}-a`,
    candidateId,
    grade: "A",
    title: "1688 毛绒挂件批发",
    priceFen: 350,
    url: "https://example.com/1688/offer-a",
    capturedAt: "2026-07-17T03:00:00.000Z",
  };
}

function completeCost(candidateId: string): CostEstimate {
  return {
    schemaVersion: 1,
    candidateId,
    lowerFen: 420,
    upperFen: 480,
    confidence: "medium",
    components: {
      source: { fen: 350, source: "xiaofeng" },
      freight: { fen: 50, source: "quote" },
      platform: { fen: 40, source: "conservative" },
      refund: { fen: 40, source: "conservative" },
    },
    uncertain: false,
    reasonCodes: [],
  };
}

export const FIXTURES: Record<string, FixturePack> = {
  normal: {
    id: "normal",
    description: "正常可执行推荐",
    snapshots: fourDayFormalSnapshots(BASE_PRODUCT),
    candidates: [
      candidate({
        candidateId: "cand-normal",
        productId: BASE_PRODUCT,
        title: "治愈系毛绒挂件 14cm",
        status: "watching",
        cycleId: "cycle-1",
        hardGateFailures: [],
        reasonCodes: [],
        shareUrl: "https://v.douyin.com/Abc123Xy/",
        shareCode: "Abc123Xy",
      }),
    ],
    variants: goodVariants("cand-normal"),
    offers: [gradeAOffer("cand-normal")],
    costs: [completeCost("cand-normal")],
    brandOrIpRiskIds: [],
  },
  "brand-ip": {
    id: "brand-ip",
    description: "品牌/IP 排除",
    snapshots: fourDayFormalSnapshots("prod-brand"),
    candidates: [
      candidate({
        candidateId: "cand-brand",
        productId: "prod-brand",
        title: "某知名IP联名挂件",
        status: "watching",
        cycleId: "cycle-brand",
        hardGateFailures: [],
        reasonCodes: [],
        shareUrl: "https://v.douyin.com/Brand001/",
        shareCode: "Brand001",
      }),
    ],
    variants: goodVariants("cand-brand"),
    offers: [gradeAOffer("cand-brand")],
    costs: [completeCost("cand-brand")],
    brandOrIpRiskIds: ["cand-brand"],
  },
  "insufficient-history": {
    id: "insufficient-history",
    description: "历史不足",
    snapshots: fourDayFormalSnapshots(BASE_PRODUCT).slice(0, 2),
    candidates: [
      candidate({
        candidateId: "cand-hist",
        productId: BASE_PRODUCT,
        title: "新挂件",
        status: "watching",
        cycleId: "cycle-hist",
        hardGateFailures: [],
        reasonCodes: [],
        shareUrl: "https://v.douyin.com/Hist0001/",
        shareCode: "Hist0001",
      }),
    ],
    variants: goodVariants("cand-hist"),
    offers: [gradeAOffer("cand-hist")],
    costs: [completeCost("cand-hist")],
    brandOrIpRiskIds: [],
  },
  "weak-same-product": {
    id: "weak-same-product",
    description: "同款不足",
    snapshots: fourDayFormalSnapshots(BASE_PRODUCT),
    candidates: [
      candidate({
        candidateId: "cand-weak",
        productId: BASE_PRODUCT,
        title: "弱同款挂件",
        status: "watching",
        cycleId: "cycle-weak",
        hardGateFailures: [],
        reasonCodes: [],
        shareUrl: "https://v.douyin.com/Weak0001/",
        shareCode: "Weak0001",
      }),
    ],
    variants: [
      {
        schemaVersion: 1,
        variantId: "var-only-1",
        productId: "p1",
        shopId: "s1",
        match: "similar",
        title: "相似款",
        evidenceIds: ["e1"],
      },
    ],
    offers: [gradeAOffer("cand-weak")],
    costs: [completeCost("cand-weak")],
    brandOrIpRiskIds: [],
  },
  "no-a-source": {
    id: "no-a-source",
    description: "无 A 级货源",
    snapshots: fourDayFormalSnapshots(BASE_PRODUCT),
    candidates: [
      candidate({
        candidateId: "cand-nosrc",
        productId: BASE_PRODUCT,
        title: "无A货源挂件",
        status: "watching",
        cycleId: "cycle-nosrc",
        hardGateFailures: [],
        reasonCodes: [],
        shareUrl: "https://v.douyin.com/NoSrc001/",
        shareCode: "NoSrc001",
      }),
    ],
    variants: goodVariants("cand-nosrc"),
    offers: [
      {
        schemaVersion: 1,
        offerId: "offer-c",
        candidateId: "cand-nosrc",
        grade: "C",
        title: "低质货源",
        priceFen: 200,
        capturedAt: "2026-07-17T03:00:00.000Z",
        similarOnly: true,
      },
    ],
    costs: [completeCost("cand-nosrc")],
    brandOrIpRiskIds: [],
  },
  "cost-uncertain": {
    id: "cost-uncertain",
    description: "成本不确定",
    snapshots: fourDayFormalSnapshots(BASE_PRODUCT),
    candidates: [
      candidate({
        candidateId: "cand-cost",
        productId: BASE_PRODUCT,
        title: "成本不明挂件",
        status: "watching",
        cycleId: "cycle-cost",
        hardGateFailures: [],
        reasonCodes: [],
        shareUrl: "https://v.douyin.com/Cost0001/",
        shareCode: "Cost0001",
      }),
    ],
    variants: goodVariants("cand-cost"),
    offers: [gradeAOffer("cand-cost")],
    costs: [
      {
        schemaVersion: 1,
        candidateId: "cand-cost",
        lowerFen: null,
        upperFen: null,
        confidence: "none",
        components: {},
        uncertain: true,
        reasonCodes: ["cost_uncertain"],
      },
    ],
    brandOrIpRiskIds: [],
  },
  "agent-fail": {
    id: "agent-fail",
    description: "Agent 失败仍出报告",
    snapshots: fourDayFormalSnapshots(BASE_PRODUCT),
    candidates: [
      candidate({
        candidateId: "cand-agent",
        productId: BASE_PRODUCT,
        title: "Agent失败挂件",
        status: "watching",
        cycleId: "cycle-agent",
        hardGateFailures: [],
        reasonCodes: [],
        shareUrl: "https://v.douyin.com/Agent001/",
        shareCode: "Agent001",
      }),
    ],
    variants: goodVariants("cand-agent"),
    offers: [gradeAOffer("cand-agent")],
    costs: [completeCost("cand-agent")],
    brandOrIpRiskIds: [],
    agentFail: true,
  },
  partial: {
    id: "partial",
    description: "partial Run（货源源不可用）",
    snapshots: fourDayFormalSnapshots(BASE_PRODUCT),
    candidates: [
      candidate({
        candidateId: "cand-partial",
        productId: BASE_PRODUCT,
        title: "Partial挂件",
        status: "watching",
        cycleId: "cycle-partial",
        hardGateFailures: [],
        reasonCodes: [],
        shareUrl: "https://v.douyin.com/Part0001/",
        shareCode: "Part0001",
      }),
    ],
    variants: goodVariants("cand-partial"),
    offers: [],
    costs: [],
    brandOrIpRiskIds: [],
    partialSources: true,
  },
};

export function getFixture(id: string): FixturePack {
  const f = FIXTURES[id];
  if (!f) throw new Error(`unknown_fixture:${id}`);
  return f;
}

export function listFixtureIds(): string[] {
  return Object.keys(FIXTURES);
}
