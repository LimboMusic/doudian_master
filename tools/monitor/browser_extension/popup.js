async function refresh() {
  const { paused } = await chrome.storage.local.get({ paused: false });
  toggleBtn.textContent = paused ? "恢复记录" : "暂停记录";

  chrome.runtime.sendMessage({ type: "CHECK_HEALTH" }, (res) => {
    if (res && res.ok && res.data) {
      status.innerHTML = `<span class="dot ok"></span>${res.data.recording ? "录制中" : "后端在线"}`;
      info.textContent = `今日 DOM 事件：${res.data.today_events} 条 | 关键帧：${res.data.session_keyframes} 张`;
    } else {
      status.innerHTML = `<span class="dot err"></span>后端未启动`;
      info.textContent = "请在终端运行 python main.py 启动本地后端";
    }
  });
}

toggleBtn.addEventListener("click", async () => {
  const { paused } = await chrome.storage.local.get({ paused: false });
  await chrome.storage.local.set({ paused: !paused });
  refresh();
});

snapBtn.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id) {
    chrome.tabs.sendMessage(tab.id, { type: "MANUAL_SNAPSHOT" }, () => {
      void chrome.runtime.lastError;
      setTimeout(refresh, 400);
    });
  }
});

openUiBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: "http://127.0.0.1:18765/" });
});

refresh();
