/** SSE / 控制台推送的统一载荷 */
export type MobileStreamPayload =
  | { type: "log"; text: string }
  | { type: "step"; steps: MobileStepStateMap }
  | { type: "frame"; pngBase64: string }
  | { type: "products"; items: MobileProductItem[] }
  | {
      type: "error";
      message: string;
      stack?: string;
      stepId?: string;
      screenshotRelPath?: string;
      screenshotPngBase64?: string;
      pageSourceRelPath?: string;
      /** 从列表锚点截取并保存的 hierarchy 片段路径 */
      listRegionRelPath?: string;
      /** 控件树摘要、XPath 探测、列表区域 XML 片段等（纯文本） */
      elementPreview?: string;
      locationHint?: string;
    }
  | { type: "end"; ok: boolean };

export type MobileStepId =
  | "connect"
  | "activate_app"
  | "mall_tab"
  | "open_search"
  | "input_query"
  | "submit_search"
  | "wait_results"
  | "search_product_tab"
  | "parse_products"
  | "random_click"
  | "parse_after_click";

export type MobileStepStateMap = Record<
  string,
  { id: string; label: string; status: "pending" | "running" | "done" | "error" }
>;

export type MobileProductItem = {
  title?: string;
  price?: string;
  detail?: string;
};

export const MOBILE_MALL_DEMO_STEP_DEFS: { id: MobileStepId; label: string }[] = [
  { id: "connect", label: "连接 Appium / 创建会话" },
  { id: "activate_app", label: "启动或切到抖音 App" },
  { id: "mall_tab", label: "点击底部「商城」" },
  { id: "open_search", label: "打开搜索入口" },
  { id: "input_query", label: "输入搜索词" },
  { id: "submit_search", label: "提交搜索" },
  { id: "wait_results", label: "等待结果列表" },
  { id: "search_product_tab", label: "搜索结果页点击「商品」Tab" },
  { id: "parse_products", label: "解析当前屏商品信息" },
  { id: "random_click", label: "点击第一个商品卡并滑动列表" },
  { id: "parse_after_click", label: "点击后再次抓取页面信息" },
];
