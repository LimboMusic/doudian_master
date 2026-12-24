(() => {
  if (window.__DOUDIAN_MONITOR_INSTALLED__) return;
  window.__DOUDIAN_MONITOR_INSTALLED__ = true;

  function cleanText(str, maxLen = 160) {
    return (str || "").replace(/\s+/g, " ").trim().slice(0, maxLen);
  }

  function buildSelector(el) {
    if (!el || el.nodeType !== 1) return "";
    if (el.id) return `#${CSS.escape(el.id)}`;
    const parts = [];
    let cur = el;
    let depth = 0;
    while (cur && cur.nodeType === 1 && depth < 5) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) {
        parts.unshift(`#${CSS.escape(cur.id)}`);
        break;
      }
      const cls = Array.from(cur.classList || [])
        .filter(c => c && !c.startsWith("css-") && c.length < 32)
        .slice(0, 2);
      if (cls.length) part += "." + cls.map(c => CSS.escape(c)).join(".");
      parts.unshift(part);
      cur = cur.parentElement;
      depth++;
    }
    return parts.join(" > ");
  }

  function findInteractiveTarget(el) {
    if (!el || el.nodeType !== 1) return el;
    const clickable = el.closest("button, a, [role='button'], [role='tab'], [role='menuitem'], input, select, textarea, label");
    return clickable || el;
  }

  function getElementLabel(el) {
    if (!el) return "";
    return cleanText(
      el.getAttribute?.("aria-label") ||
      el.getAttribute?.("placeholder") ||
      el.getAttribute?.("title") ||
      el.innerText ||
      el.value ||
      ""
    );
  }

  function sendEvent(eventType, extra = {}) {
    if (!chrome.runtime?.id) return;
    chrome.runtime.sendMessage(
      {
        type: "DOM_EVENT",
        payload: {
          event_type: eventType,
          url: location.href,
          page_title: document.title,
          ...extra
        }
      },
      () => {
        void chrome.runtime.lastError;
      }
    );
  }

  // 1. Click capture
  document.addEventListener(
    "click",
    (e) => {
      const target = findInteractiveTarget(e.target);
      if (!target || target.nodeType !== 1) return;
      const rect = target.getBoundingClientRect();
      sendEvent("click", {
        element_tag: target.tagName.toLowerCase(),
        element_text: getElementLabel(target),
        css_selector: buildSelector(target),
        extra: {
          x: Math.round(e.clientX),
          y: Math.round(e.clientY),
          rect: {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            w: Math.round(rect.width),
            h: Math.round(rect.height)
          },
          href: target.getAttribute?.("href") || ""
        }
      });
    },
    true
  );

  // 2. Input / select change capture (password masked)
  document.addEventListener(
    "change",
    (e) => {
      const el = e.target;
      if (!el || el.nodeType !== 1) return;
      const tag = el.tagName.toLowerCase();
      if (!["input", "textarea", "select"].includes(tag)) return;
      const inputType = (el.getAttribute("type") || "").toLowerCase();
      const rawVal = inputType === "password" ? "***" : (el.value ?? "");
      sendEvent("change", {
        element_tag: tag,
        element_text: cleanText(el.getAttribute("placeholder") || el.getAttribute("aria-label") || el.name || ""),
        css_selector: buildSelector(el),
        input_value: cleanText(String(rawVal), 200),
        extra: { input_type: inputType || tag }
      });
    },
    true
  );

  // 3. Form submit capture
  document.addEventListener(
    "submit",
    (e) => {
      const form = e.target;
      sendEvent("submit", {
        element_tag: "form",
        element_text: cleanText(form?.innerText || "", 120),
        css_selector: buildSelector(form)
      });
    },
    true
  );

  // 4. SPA route / URL change tracking
  let lastUrl = location.href;
  function checkRouteChange() {
    if (location.href !== lastUrl) {
      const prevUrl = lastUrl;
      lastUrl = location.href;
      sendEvent("route", {
        element_tag: "page",
        element_text: document.title,
        extra: { from_url: prevUrl }
      });
      schedulePageExtract("route");
    }
  }
  const origPush = history.pushState;
  history.pushState = function (...args) {
    const ret = origPush.apply(this, args);
    setTimeout(checkRouteChange, 150);
    return ret;
  };
  const origReplace = history.replaceState;
  history.replaceState = function (...args) {
    const ret = origReplace.apply(this, args);
    setTimeout(checkRouteChange, 150);
    return ret;
  };
  window.addEventListener("popstate", () => setTimeout(checkRouteChange, 150));
  setInterval(checkRouteChange, 1500);

  // 5. Structured page data extraction (1688 / 妙手 / 蝉妈妈 / 抖店 / 罗盘 / 晓风)
  function matchAll(text, regex, limit = 6) {
    const out = [];
    let m;
    const re = new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : regex.flags + "g");
    while ((m = re.exec(text)) !== null && out.length < limit) {
      const val = cleanText(m[0], 80);
      if (val && !out.includes(val)) out.push(val);
    }
    return out;
  }

  function extractPageData() {
    try {
      const host = location.hostname;
      const bodyText = (document.body?.innerText || "").replace(/\s+/g, " ").trim();
      if (!bodyText) return null;

      const data = { host, title: cleanText(document.title, 100) };

      if (host.includes("1688.com")) {
        data.platform = "1688";
        const offerMatch = location.href.match(/\/offer\/(\d+)\.html/);
        if (offerMatch) data.offer_id = offerMatch[1];
        const h1 = document.querySelector("h1, [class*='title-text'], [class*='offer-title']");
        if (h1) data.product_title = cleanText(h1.innerText, 120);
        data.prices = matchAll(bodyText, /¥\s*\d+(?:\.\d{1,2})?(?:\s*[-~]\s*¥?\s*\d+(?:\.\d{1,2})?)?/, 8);
        data.sales = matchAll(bodyText, /(?:月成交|年成交|已售|成交|销量|起批)\s*[:：]?\s*[\d.+万件个只套起]+/, 8);
        const compEl = document.querySelector("[class*='company-name'], [class*='shop-name'], [class*='seller-name'], [class*='corp-name']");
        if (compEl) data.company_name = cleanText(compEl.innerText, 80);
        if (!data.company_name) {
          const compMatches = matchAll(bodyText, /[\u4e00-\u9fa5A-Za-z0-9]{2,24}(?:有限公司|玩具厂|玩具店|商行|贸易行|工作室|旗舰店)/, 3);
          if (compMatches.length) data.company_name = compMatches[0];
        }
        data.company_scores = matchAll(
          bodyText,
          /(?:回头率|服务分|综合履约率|履约率|好评率|现货率|退货率|入驻|发货地)\s*[:：]?\s*[^\s]{1,18}/,
          10
        );
        return data;
      }

      if (host.includes("chengji-inc.com")) {
        data.platform = "miaoshou";
        data.status_counts = matchAll(bodyText, /(?:待采购|待付款|待发货|异常订单|已采购|极速退款|已匹配)\s*[:：]?\s*\d+(?:\/\d+)?/, 10);
        data.order_ids = matchAll(bodyText, /\b69\d{15,20}\b/, 6);
        data.amounts = matchAll(bodyText, /(?:实收|采购价|成本|利润|预估利润|运费)\s*[:：]?\s*-?¥?\s*\d+(?:\.\d{1,2})?%?/, 12);
        data.suppliers = matchAll(bodyText, /[\u4e00-\u9fa5A-Za-z0-9]{2,24}(?:有限公司|玩具厂|玩具店|商行|工艺品|百货|饰品)/, 5);
        return data;
      }

      if (host.includes("chanmama.com")) {
        data.platform = "chanmama";
        data.sales = matchAll(bodyText, /(?:昨日销量|近[0-9]+天销量|预估销量|预估销售额|直播销量|商品卡销量|佣金率?)\s*[:：]?\s*[\d.\-~万%+元]+/, 10);
        data.prices = matchAll(bodyText, /¥\s*\d+(?:\.\d{1,2})?(?:\s*[-~]\s*¥?\s*\d+(?:\.\d{1,2})?)?/, 6);
        data.shops = matchAll(bodyText, /(?:店铺|小店|品牌)\s*[:：]?\s*[\u4e00-\u9fa5A-Za-z0-9_-]{2,24}/, 4);
        return data;
      }

      if (host.includes("jinritemai.com")) {
        data.platform = host.includes("compass") ? "compass" : "doudian";
        const pidMatch = location.href.match(/product_id=(\d+)/);
        if (pidMatch) data.product_id = pidMatch[1];
        data.metrics = matchAll(
          bodyText,
          /(?:商家体验分|体验分|待支付|待发货|待处理售后|异常包裹|服务工单|成交金额|成交订单数|曝光人数|预估普惠到手价|预估最低到手价|降后价)\s*[:：]?\s*[-¥]?\s*[\d.,]+%?/,
          12
        );
        return data;
      }

      if (host.includes("zzbtool.com")) {
        data.platform = "xiaofeng";
        data.summary = matchAll(bodyText, /(?:待铺货|已上货|建议下架|抓取|成功|失败)\s*[:：]?\s*\d+/, 8);
        data.prices = matchAll(bodyText, /¥\s*\d+(?:\.\d{1,2})?/, 6);
        return data;
      }

      return null;
    } catch {
      return null;
    }
  }

  let lastExtractedKey = "";
  let extractTimer = null;
  function schedulePageExtract(reason = "route") {
    if (extractTimer) clearTimeout(extractTimer);
    extractTimer = setTimeout(() => {
      const pdata = extractPageData();
      if (!pdata) return;
      const key = `${location.href}|${pdata.company_name || ""}|${(pdata.prices || []).slice(0, 2).join(",")}|${(pdata.sales || []).slice(0, 2).join(",")}`;
      if (key === lastExtractedKey && reason !== "manual") return;
      lastExtractedKey = key;
      sendEvent("page_data", {
        element_tag: "page",
        element_text: cleanText(pdata.product_title || document.title, 120),
        extra: { reason, page_data: pdata }
      });
    }, 2200);
  }

  // 6. Initial page arrival + heartbeat while tab is visible
  sendEvent("route", {
    element_tag: "page",
    element_text: document.title,
    extra: { initial: true }
  });
  schedulePageExtract("initial");

  setInterval(() => {
    if (document.visibilityState === "visible") {
      sendEvent("heartbeat");
    }
  }, 3000);

  // 7. Manual snapshot trigger from popup
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "MANUAL_SNAPSHOT") {
      const headings = Array.from(document.querySelectorAll("h1, h2, h3, [class*='title']"))
        .map(el => cleanText(el.innerText, 80))
        .filter(Boolean)
        .slice(0, 8);
      const pdata = extractPageData();
      sendEvent("snapshot", {
        element_tag: "page",
        element_text: document.title,
        extra: { headings, ...(pdata ? { page_data: pdata } : {}) }
      });
      sendResponse({ ok: true });
    }
  });
})();
