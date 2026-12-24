import fs from "node:fs";
import path from "node:path";
import type { Browser } from "webdriverio";
import type { MobileProductItem } from "./types.js";

const NODE_RE = /<node\b([^>]*)\/?>/g;

function matchAttr(attrs: string, name: string): string | undefined {
  const re = new RegExp(`${name}="([^"]*)"`);
  return re.exec(attrs)?.[1];
}

function esc(s: string, max = 80): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

const NODE_OPEN_SCAN = /<node\b([^>]*)>/g;

/** 列表/滚动容器 class（hierarchy 里 `class="..."`） */
const LIST_CLASS_HINT =
  /RecyclerView|ListView|GridView|WebView|ViewPager|HorizontalScrollView|NestedScrollView|StaggeredGridLayout|WaterFall/i;

const LIST_RID_HINT =
  /resource-id="[^"]*(?:product|goods|mall|feed|waterfall|recycler|result|sku|card|cell|item|list|search_result|aweme)[^"]*"/i;

/**
 * 定位「列表区域」起点：优先 RecyclerView 等控件，其次业务 resource-id，再 WebView；
 * 都找不到则截取 pageSource 中段。用于报错时对照商品列表结构。
 */
export function extractListRegionSnippet(
  xml: string,
  maxSnippetChars: number,
): { anchor: string; startOffset: number; snippet: string } {
  let bestStart = -1;
  let anchor = "";

  NODE_OPEN_SCAN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = NODE_OPEN_SCAN.exec(xml)) !== null) {
    const attrs = m[1] ?? "";
    if (LIST_CLASS_HINT.test(attrs)) {
      const cls = matchAttr(attrs, "class") ?? "";
      anchor = cls.split(".").pop() ?? cls;
      bestStart = m.index;
      break;
    }
  }

  if (bestStart < 0) {
    NODE_OPEN_SCAN.lastIndex = 0;
    while ((m = NODE_OPEN_SCAN.exec(xml)) !== null) {
      const attrs = m[1] ?? "";
      if (LIST_RID_HINT.test(attrs)) {
        const rid = matchAttr(attrs, "resource-id") ?? "";
        anchor = `id:${esc(rid, 50)}`;
        bestStart = m.index;
        break;
      }
    }
  }

  if (bestStart < 0) {
    const idx = xml.search(/<node[^>]*class="[^"]*WebView/i);
    if (idx >= 0) {
      const nodeStart = xml.lastIndexOf("<node", idx);
      bestStart = nodeStart >= 0 ? nodeStart : idx;
      anchor = "WebView";
    }
  }

  if (bestStart < 0) {
    const approx = Math.max(0, Math.floor(xml.length * 0.15));
    anchor =
      "（未匹配常见列表容器，截取 pageSource 约 15% 位置；请以 error-*.xml 全文为准）";
    bestStart = approx;
  }

  const ctxBefore = 200;
  const from = Math.max(0, bestStart - ctxBefore);
  const snippet = xml.slice(from, from + maxSnippetChars);
  return { anchor, startOffset: from, snippet };
}

export function saveListRegionArtifact(
  repoRoot: string,
  jobId: string,
  stepId: string,
  body: string,
): string {
  const rel = path.join(
    ".data",
    "mobile-job-artifacts",
    jobId,
    `error-${stepId}-list-region.xml`,
  );
  const abs = path.join(repoRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, body, "utf8");
  return rel.split(path.sep).join("/");
}

/** 成功步骤的列表区域片段（不与 error-* 命名冲突） */
export function saveStepListRegionArtifact(
  repoRoot: string,
  jobId: string,
  stepId: string,
  body: string,
): string {
  const rel = path.join(
    ".data",
    "mobile-job-artifacts",
    jobId,
    `step-${stepId}-list-region.xml`,
  );
  const abs = path.join(repoRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, body, "utf8");
  return rel.split(path.sep).join("/");
}

export function buildStepPageHierarchyMeta(xml: string): {
  nodeCount: number;
  byteLength: number;
  listAnchor: string;
  listStartOffset: number;
} {
  let nodeCount = 0;
  NODE_RE.lastIndex = 0;
  while (NODE_RE.exec(xml) !== null) nodeCount += 1;
  const lr = extractListRegionSnippet(xml, 200_000);
  return {
    nodeCount,
    byteLength: Buffer.byteLength(xml, "utf8"),
    listAnchor: lr.anchor,
    listStartOffset: lr.startOffset,
  };
}

export function saveStepPageMetaArtifact(
  repoRoot: string,
  jobId: string,
  stepId: string,
  meta: Record<string, unknown>,
): string {
  const rel = path.join(
    ".data",
    "mobile-job-artifacts",
    jobId,
    `step-${stepId}.meta.json`,
  );
  const abs = path.join(repoRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const body = JSON.stringify(
    { savedAt: new Date().toISOString(), stepId, ...meta },
    null,
    2,
  );
  fs.writeFileSync(abs, body, "utf8");
  return rel.split(path.sep).join("/");
}

export type ClickSelectorProbe = { label: string; xpath: string; count: number };

const CLICK_PROBE_XPATHS: { label: string; xpath: string }[] = [
  { label: "text 含 ¥", xpath: '//*[contains(@text,"¥")]' },
  { label: "text 含 ￥", xpath: '//*[contains(@text,"￥")]' },
  { label: "text 含 元", xpath: '//*[contains(@text,"元")]' },
  { label: "content-desc 含 ¥", xpath: '//*[contains(@content-desc,"¥")]' },
  { label: "content-desc 含 ￥", xpath: '//*[contains(@content-desc,"￥")]' },
  { label: "clickable=true", xpath: '//*[@clickable="true"]' },
  { label: "class TextView", xpath: "//android.widget.TextView" },
  { label: "class RecyclerView", xpath: "//android.widget.RecyclerView" },
];

export async function probeClickSelectors(
  driver: Browser,
): Promise<ClickSelectorProbe[]> {
  const out: ClickSelectorProbe[] = [];
  for (const { label, xpath } of CLICK_PROBE_XPATHS) {
    try {
      const n = await driver.$$(xpath).length;
      out.push({ label, xpath, count: n });
    } catch {
      out.push({ label, xpath, count: -1 });
    }
  }
  return out;
}

/** 从 pageSource 摘取带 text / content-desc / resource-id 的节点（供控制台展示） */
export function summarizePageXml(xml: string, maxLines = 40): string {
  const lines: string[] = [];
  let totalNodes = 0;
  let m: RegExpExecArray | null;
  NODE_RE.lastIndex = 0;
  while ((m = NODE_RE.exec(xml)) !== null) {
    totalNodes += 1;
    const attrs = m[1] ?? "";
    const text = matchAttr(attrs, "text");
    const desc = matchAttr(attrs, "content-desc");
    const rid = matchAttr(attrs, "resource-id");
    const cls = matchAttr(attrs, "class");
    const clickable = matchAttr(attrs, "clickable");
    if (!text && !desc && !rid) continue;
    if (!text && !desc && rid?.startsWith("android:id/")) continue;
    const parts: string[] = [];
    if (cls) parts.push(cls.split(".").pop() ?? cls);
    if (text) parts.push(`text="${esc(text)}"`);
    if (desc && desc !== text) parts.push(`desc="${esc(desc)}"`);
    if (rid) parts.push(`id=${esc(rid, 60)}`);
    if (clickable === "true") parts.push("clickable");
    lines.push(`  · ${parts.join(" ")}`);
    if (lines.length >= maxLines) break;
  }
  const head = `控件树摘要（共 ${totalNodes} 个 <node>，展示前 ${Math.min(lines.length, maxLines)} 条有 text/desc/id 的节点）:`;
  if (lines.length === 0) {
    return `${head}\n  （无匹配节点；可能未进入商品列表或 pageSource 结构变化）`;
  }
  return `${head}\n${lines.join("\n")}`;
}

export function formatSelectorProbeReport(probes: ClickSelectorProbe[]): string {
  const rows = probes.map((p) => {
    const c = p.count < 0 ? "查询失败" : String(p.count);
    return `  · ${p.label}: ${c}  ← ${p.xpath}`;
  });
  return `XPath 探测（当前屏）:\n${rows.join("\n")}`;
}

export function formatParsedProductsHint(items: MobileProductItem[]): string {
  if (items.length === 0) {
    return "上一步 parse_products 未解析到商品（pageSource 中无 ¥ 价格文本）。";
  }
  const sample = items
    .slice(0, 8)
    .map((it, i) => `  ${i + 1}. ${it.price ?? "—"} ${it.title ? `| ${esc(it.title, 50)}` : ""} ${it.detail ? `[${esc(it.detail, 40)}]` : ""}`)
    .join("\n");
  return `上一步已解析 ${items.length} 条商品线索（展示前 ${Math.min(8, items.length)} 条）:\n${sample}`;
}

export function savePageSourceArtifact(
  repoRoot: string,
  jobId: string,
  stepId: string,
  xml: string,
): string {
  const rel = path.join(
    ".data",
    "mobile-job-artifacts",
    jobId,
    `error-${stepId}.xml`,
  );
  const abs = path.join(repoRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, xml, "utf8");
  return rel.split(path.sep).join("/");
}

export type PageDiagnosticsBundle = {
  pageSourceRelPath: string;
  elementPreview: string;
  /** 截取自列表锚点起的 hierarchy 片段（供对照商品行） */
  listRegionRelPath?: string;
};

export async function capturePageDiagnostics(
  driver: Browser,
  repoRoot: string,
  jobId: string,
  stepId: string,
  extras: {
    probes: ClickSelectorProbe[];
    parsedProducts: MobileProductItem[];
  },
): Promise<PageDiagnosticsBundle> {
  const xml = await driver.getPageSource();
  const pageSourceRelPath = savePageSourceArtifact(
    repoRoot,
    jobId,
    stepId,
    xml,
  );

  const fileCap = 200_000;
  const uiCap = 12_000;
  const lr = extractListRegionSnippet(xml, fileCap);
  const listRegionRelPath = saveListRegionArtifact(
    repoRoot,
    jobId,
    stepId,
    lr.snippet,
  );
  const listForUi =
    lr.snippet.length > uiCap
      ? `${lr.snippet.slice(0, uiCap)}\n\n…（列表片段共 ${lr.snippet.length} 字符，此处截断；完整见 ${listRegionRelPath} 或 error-*.xml）`
      : lr.snippet;
  const listSection = [
    `--- 列表区域 hierarchy（锚点: ${lr.anchor}；起始偏移约 ${lr.startOffset}）---`,
    listForUi,
  ].join("\n");

  const elementPreview = [
    formatSelectorProbeReport(extras.probes),
    "",
    formatParsedProductsHint(extras.parsedProducts),
    "",
    summarizePageXml(xml),
    "",
    listSection,
  ].join("\n");
  return { pageSourceRelPath, elementPreview, listRegionRelPath };
}
