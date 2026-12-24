const BACKEND_URL = "http://127.0.0.1:18765/api/event";
const HEALTH_URL = "http://127.0.0.1:18765/health";

async function isPaused() {
  const { paused } = await chrome.storage.local.get({ paused: false });
  return Boolean(paused);
}

function setBadge(text, color) {
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === "DOM_EVENT") {
    (async () => {
      if (await isPaused()) {
        setBadge("OFF", "#64748b");
        sendResponse({ ok: false, paused: true });
        return;
      }
      try {
        const payload = {
          ...msg.payload,
          browser: navigator.userAgent.includes("Edg/") ? "edge-ext" : "chrome-ext",
          tab_id: sender.tab ? sender.tab.id : null
        };
        const resp = await fetch(BACKEND_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (resp.ok) {
          setBadge("REC", "#16a34a");
          const data = await resp.json();
          sendResponse({ ok: true, data });
        } else {
          setBadge("ERR", "#dc2626");
          sendResponse({ ok: false, status: resp.status });
        }
      } catch (err) {
        setBadge("ERR", "#dc2626");
        sendResponse({ ok: false, error: String(err) });
      }
    })();
    return true;
  }

  if (msg.type === "CHECK_HEALTH") {
    (async () => {
      try {
        const resp = await fetch(HEALTH_URL);
        const data = await resp.json();
        sendResponse({ ok: resp.ok, data });
      } catch (err) {
        sendResponse({ ok: false, error: String(err) });
      }
    })();
    return true;
  }
});
