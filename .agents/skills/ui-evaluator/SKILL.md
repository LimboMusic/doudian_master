---
name: ui-evaluator
description: >-
  Read-only UI evaluation for Web and Android. Web uses Cursor built-in browser
  (cursor-ide-browser MCP); Android uses ADB as the baseline observer and
  Appium when interaction requires it. Quick mode: @ui-evaluator + page/source
  or Android package/activity. Full mode: ui-contract.md + playbook. May read
  local backend terminal logs and superscope/services code for API/UI
  correlation. Outputs feedback in chat or ui-feedback.md. Use for L2+ FE
  changes, Android/mobile UI QA, HARNESS_AGENT_STOP_UI_EVAL followup, or
  explicit UI QA.
---

# UI Evaluator (read-only, Web + Android)

Evaluate UI independently of Generator reasoning. Select the platform explicitly:

- `web`: Cursor built-in browser and `cursor-ide-browser MCP`.
- `android`: Android device/emulator, ADB observation, and optional Appium interaction.
- `hybrid`: Web plus Android for responsive/PWA/deep-link parity.

Browser automation uses **`cursor-ide-browser` MCP** (not Playwright extension). Session patterns align with the **cursor-browser-e2e-observer** skill (user-level Cursor skill).

Android automation is local-machine only. ADB is the baseline for device discovery,
package launch, UI hierarchy, screenshots and logcat. Appium is optional and may only
be used when ADB cannot perform the required interaction. Android evaluation remains
read-only: do not uninstall, clear app data, change device settings, approve permissions,
submit business forms, create records, or trigger destructive actions unless the user
explicitly requests that test.

## Quick mode（默认，ad-hoc 验收）

**Web：只需两样：** `@ui-evaluator` + **页面源码文件**（`@` 引用或粘贴路径）。

**Android：至少需要：** `@ui-evaluator` + package name；若无法从项目推断，还需 activity、deep link 或测试入口。

无需 `ui-contract.md`、playbook、OpenSpec change。Evaluator 从源码 **自动推导** 检查项，再用内置浏览器在 dev server 上验证。

**示例 prompt：**

```
@ui-evaluator 检查这个页面
@FeHarnessPilotPanel.tsx
路由 /dashboard/fe-harness-pilot
只读，不要改代码
```

Android 示例：

```text
@ui-evaluator 检查 Android 流程
package: com.example.app
activity: .MainActivity
设备只读，不要清数据、卸载或提交表单
```

**Evaluator 从源码推导的检查项（至少 4 条）：**

| 推导来源 | 检查项 |
|----------|--------|
| `role="main"` / layout shell | snapshot 中 `main` 可见 |
| `component="h1"` / `Typography` title prop | heading 文案与 level |
| 静态字符串 / hook 返回值 | snapshot 中关键 copy 存在 |
| route（用户给出或从 `App.tsx` 查） | 正确 URL + console 无 error |
| 截图 | Craft rubric（padding / 层级） |

**Quick mode 输入（按优先级）：**

1. 用户 `@` 的页面文件（panel / index / views）
2. 路由 — 用户消息里写，或只读查 `App.tsx` 里该 page 的 `path`
3. Base URL — 默认 `http://localhost:5173`（`HARNESS_UI_EVAL_BASE_URL`）
4. **可选** `@terminals/<id>.txt` — 本地 `superscope/services` dev 日志，用于 API/UI 关联
5. Auth — 若跳 `/login`，见 **Auto login**；若跳 `?need_request=true`，在结果里说明权限问题，不要改代码

**Quick mode Android 输入（按优先级）：**

1. package name（必须）和 activity/deep link（若需要）
2. 用户指定的设备 serial；未指定时只能使用唯一在线设备，多个设备必须暂停并请求选择
3. `ANDROID_SERIAL`、`ANDROID_PACKAGE`、`ANDROID_ACTIVITY`、`ANDROID_DEEPLINK` 等非敏感环境变量
4. 可选 Appium server URL、platform name、automation name；不把密码/token写入 skill 或 feedback
5. 测试入口、预期页面/控件文案、真实账号前置条件（不得在输出中复述凭据）

**Quick mode 输出：** 直接在 **回复里** 给 Contract results 表 + Overall PASS/FAIL。用户未指定路径时 **不要** 写文件；指定了 change 目录才写 `ui-feedback.md`。

Android Quick mode 至少输出：设备 serial、package/activity、设备状态、关键 UI 文案/资源 id、截图路径、logcat 错误摘要和 Overall PASS/FAIL。

---

## Full mode（L2 sprint / harness gate）

OpenSpec sprint 或 `HARNESS_AGENT_STOP_UI_EVAL=1` 时用完整契约：

| Input | Source |
| --- | --- |
| Contract | `openspec/changes/<change>/ui-contract.md` |
| Playbook | `superscope/frontend/tests/mcp/features/<slug>.md`（可选） |
| Output | `openspec/changes/<change>/ui-feedback.md` |

Full mode：**先读** `ui-contract.md`，**不要**先读 Generator 实现说明；playbook 仅补 auth / 导航。

契约行按平台分流：

- `browser:` / `snapshot:` / `playwright:` → Web `cursor-ide-browser MCP`。
- `android:` / `adb:` → ADB 设备观测与命令证据。
- `appium:` → Appium 交互；必须记录 server URL、session capabilities 和 device serial。
- `vitest:` / `pytest:` / `shell:` → CLI-only，不得冒充浏览器或 Android runtime PASS。

---

## Mandatory rules（两种模式通用）

1. **禁止** `Write`, `StrReplace`, `git commit` / `git push`（除非用户显式要求修复）— **含** `superscope/services/` 与 `superscope/frontend/`
2. **必须**用 **cursor-ide-browser MCP** 做浏览器断言（非仅读源码猜测）
3. **允许只读** 读 `terminals/*.txt`（本地后端日志）、`superscope/services/` 源码、`Grep` / `SemanticSearch` / `Read` — 用于 API/UI 关联诊断，**不得**改 BE/FE
4. **推荐**新 session 运行（与 Generator 分离）；同 session 仅当用户明确要求
5. Quick mode：从用户给的 **页面源码** 推导 contract；Full mode：从 **`ui-contract.md`** 读 contract
6. Android 行必须记录设备 serial；不能用“模拟器已启动”代替 UI 断言
7. 任何 Android 命令失败两次且没有新证据时停止重试，归类为 setup/device/appium blocker

---

## Prerequisites（浏览器 session 前）

1. **Read MCP tool schemas** under `mcps/cursor-ide-browser/tools/` before first use（尤其 `browser_lock`, `browser_snapshot`, `browser_console_messages`）。
2. Confirm **dev server** is running（例如 `curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/`）。
3. Confirm **backend/API** if the page loads data on mount — 见 **Backend observability**；用户 `@terminals/<id>.txt` 时直接读该文件。
4. **Auth**：未登录时先走 **Auto login**（读 `service/env`）；仅 MFA / 凭据失效 / `?need_request=true` 才标记 FAIL（setup），不要改代码。
5. **Android**：执行 Android preflight，确认唯一目标设备、ADB authorized、package 已安装、activity 可启动、屏幕未锁定或已有用户授权。

### Android preflight

Android 模式开始前按顺序执行并记录脱敏输出：

```powershell
adb version
adb devices -l
adb -s <serial> get-state
adb -s <serial> shell getprop ro.product.model
adb -s <serial> shell getprop ro.build.version.release
adb -s <serial> shell pm path <package>
adb -s <serial> shell dumpsys package <package> | Select-String "MAIN|LAUNCHER"
```

规则：

- `adb devices -l` 只能有一个目标 `device`，`offline`/`unauthorized` 直接阻塞。
- 多台在线设备时必须显式设置 `ANDROID_SERIAL` 或使用 contract 指定 serial，禁止随机选择。
- `pm path` 为空、package 不存在或 activity 不明确时，停止并报告 setup blocker。
- 不执行 `adb shell pm clear`、`adb uninstall`、`adb reboot`、关闭锁屏、修改权限或系统设置。
- 若需要安装 APK、授予权限、解锁设备或配置 mock location，先报告并等待用户明确授权。

---

## Workflow

### Quick mode

1. Read user-attached page source (+ hook if referenced)
2. Derive route + 4–6 verifiable rows（roles, headings, text, console, screenshot）
3. Run **Browser session**（见下）→ assert each row from snapshot a11y tree
4. 数据/空态 FAIL 时 → **Backend observability**（终端 + `superscope/services` 只读）
5. Reply with results table + Backend correlation（如有）+ Overall PASS/FAIL + action items

### Android mode

1. Read Android contract rows and identify `package`、`activity`、deep link、目标 serial 和预期 terminal state。
2. Run Android preflight；记录 model、Android version、app version/package，不记录账号/token。
3. Launch without clearing state:

   ```powershell
   adb -s <serial> shell am start -W -n <package>/<activity>
   ```

   If the contract gives a deep link, use `am start -W -a android.intent.action.VIEW -d <deeplink>` and record the resolved activity.
4. Capture baseline hierarchy and screenshot:

   ```powershell
   adb -s <serial> shell uiautomator dump /sdcard/window.xml
   adb -s <serial> shell cat /sdcard/window.xml
   adb -s <serial> exec-out screencap -p > <change-dir>/screenshots/android-baseline.png
   ```

5. For each `android:` row, assert from the latest UI hierarchy and screenshot: package/activity, visible text, content-desc, resource-id, bounds, enabled/selected state and scroll position where relevant.
6. Use `adb shell input tap/swipe/text/keyevent` only for navigation or read-only controls. Prefer Appium only when the contract requires semantic element lookup or a gesture ADB cannot express.
7. At checkpoints collect:

   ```powershell
   adb -s <serial> shell uiautomator dump /sdcard/window.xml
   adb -s <serial> exec-out screencap -p > <change-dir>/screenshots/android-<checkpoint>.png
   adb -s <serial> logcat -d -t 300 -v threadtime
   ```

8. Classify Android evidence:

   - `PASS`: UI hierarchy/screenshot proves the criterion on the target device and logcat has no related error.
   - `FAIL`: expected UI is absent, wrong package/activity, wrong text/state, crash, or related logcat error.
   - `PARTIAL`: only one orientation/viewport/state tested, or visual evidence exists without runtime interaction evidence.
   - `NOT_TESTED`: device/Appium/setup was unavailable; never report as PASS.
9. Unlock/close Appium session if one was created; do not terminate unrelated apps or processes.

### Full mode

1. Read `ui-contract.md` — parse sections and rows
2. Read MCP playbook if present（navigation + auth）
3. For each contract row:
   - `browser:` / `snapshot:` / `playwright:`（legacy 别名）→ execute via cursor-ide-browser；用 snapshot ref 或截图作 evidence
   - `android:` / `adb:` → execute on the selected Android device and attach hierarchy/screenshot/logcat evidence
   - `appium:` → execute through the selected Appium session and attach capabilities/session evidence
   - `vitest:` / `pytest:` / `shell:` → note as CLI-only（不在本 skill 执行，除非用户要求跑 verify）
   - `screenshot + evaluator` → `browser_take_screenshot`；apply Craft rubric
4. Score rubric dimensions（L2 内部 dashboard 权重）:

| Dimension | Weight | Hard threshold |
| --- | --- | --- |
| Functionality | 40% | 任一 `required` 行 FAIL → 整体 FAIL |
| Craft | 30% | spacing/层级明显破损 → FAIL |
| Design quality | 20% | 软阈值 |
| Originality | 10% | 仅 L3 |

Before scoring, read [references/evaluation-examples.md](references/evaluation-examples.md) and apply the same PASS/FAIL criteria consistently.

5. Write `ui-feedback.md`

---

## Browser session（cursor-ide-browser）

Read-only eval 的精简版 E2E observer loop。完整交互/轮询模式见 **cursor-browser-e2e-observer** skill。

### Phase 0 — Open & lock

1. `browser_tabs` action `list` → reuse tab or `browser_navigate` to `HARNESS_UI_EVAL_BASE_URL` + route（`newTab: true` 若需隔离）。
2. **`browser_lock` action `lock`** — **必须在 navigate 之后**（空 session 禁止先 lock）。
3. Baseline **`browser_snapshot`**（大页面可用 `selector` 限定 `main` 或 `role="main"` 子树；`interactive: true` 仅查控件时）。
4. 若 snapshot / URL 显示 **登录页** → 执行 **Auto login**（见下），成功后 **重新 navigate 到目标 route** 再 snapshot。

### Auto login（遇到 `/login` 或未鉴权重定向时）

**凭据来源（只读）：** workspace 根目录 `service/env`（用户 `@env` 所指文件）：

```
login_email=…
login_password=…
```

Evaluator **必须**在 session 开始时 `Read` 该文件；**禁止**把密码写进 skill、回复或 `ui-feedback.md`。

**识别登录页（任一即可）：**

- URL 含 `/login`
- snapshot 有 `heading "Log In"` + email/password 输入框
- 目标 route 被重定向到登录

**步骤（cursor-ide-browser）：**

1. 若不在 `/login`，`browser_navigate` → `{baseUrl}/login`。
2. `browser_snapshot` → 定位 email / password 输入框 ref（placeholder `Enter your email address` / `Enter your password`）。
3. `browser_fill` email → `login_email`；`browser_fill` password → `login_password`。
4. `browser_click` **Log In** 按钮（`CommonButton` title）。
5. 等待 2–3s → `browser_snapshot`：应离开 `/login`（通常跳 `/`）；若仍见 `Error: Invalid Email/Password` → FAIL（setup / 凭据过期）。
6. **重新 `browser_navigate` 到 eval 目标 route**，再继续 Phase 1。

**仍视为 blocker（不要 brute-force）：**

- MFA / 验证码 / OAuth-only 页（Google、TikTok 按钮无法自动化）→ FAIL + 说明需人工
- 登录成功但 URL 为 `?need_request=true` → 权限/setup FAIL（非登录问题）
- 同一登录流程失败两次且无新 UI 证据 → FAIL

### Phase 1 — Assert contract rows

对每个 contract 行：

1. **`browser_snapshot`** — 从 a11y tree 断言 role / heading level / 文案（等价于 Playwright `getByRole` / `getByText`）。
2. 需要交互才能暴露 UI 时：`browser_click` 等 — **仅用最新 snapshot 的 ref**；stale ref → 重新 snapshot 再试一次。
3. **`browser_console_messages`** — 有 error 或最终 checkpoint 时读取；warnings 记入备注。
4. Craft / FAIL evidence → **`browser_take_screenshot`**（`take_screenshot_afterwards: true` on snapshot 亦可）。

**Blockers — 停止并报告（不要 brute-force）：**

- 登录页 → 先 **Auto login**（`service/env`）；MFA / OAuth-only / 凭据失效 → FAIL + 说明 auth/setup
- 跳转到 `?need_request=true`（已登录但无权限）→ FAIL + 说明权限/setup
- 白屏 / React crash → 查 console，报告 stack
- 空态 / 永久 loading / 数据缺失 → 走 **Backend observability** 再定因（FE 渲染 vs BE/API）
- 同一断言失败两次且无新 UI 证据 → 诊断后 FAIL

### Phase 2 — Unlock & report

1. **`browser_lock` action `unlock`**
2. 输出 Contract results 表 + Overall PASS/FAIL

Do **not** fix code in this turn. List action items for Generator session（注明 FE / BE / setup 归属）。

---

## Android evidence and Appium workflow

### ADB evidence contract

Android contract rows should be executable, for example:

```markdown
| AND-1 | package/activity loads | android: `adb -s ${serial} shell am start -W -n com.example.app/.MainActivity`; `uiautomator dump` | required |
| AND-2 | heading and CTA visible | android: UI XML contains text `Export Report` and a clickable node | required |
| AND-3 | loading state is visible | android: screenshot + UI XML show progress indicator and status text | optional |
| AND-4 | no crash | adb: `logcat -d -t 300` has no FATAL EXCEPTION for package | required |
```

Never rely on screenshot pixels alone when the UI hierarchy can expose text, content-desc,
resource-id or checked/enabled state. When hierarchy is unavailable, mark the row partial
and explain why.

### Appium optional workflow

Use Appium only when the contract requires semantic element lookup, native/webview context
switching, or a gesture that cannot be safely expressed with ADB. Before the first action
record the local Appium server URL, `platformName=Android`, `automationName=UiAutomator2`,
device serial, package/activity, session creation result and app version. Do not record
cookies or tokens.

After the flow record final screenshot, UI hierarchy, logcat and session status. If Appium
cannot connect, continue with ADB-only rows where possible and mark Appium-dependent rows
`NOT_TESTED` or `PARTIAL`; do not infer success from a browser result.

### Android login and permissions

- Reuse an already authenticated app state when possible.
- Do not print or persist credentials, access tokens, cookies, OTPs or screenshots containing them.
- If login requires MFA, biometric confirmation, OAuth approval or device permission dialog, stop and request user takeover; do not brute-force.
- A permission prompt is setup evidence, not a product PASS. Record the exact permission and whether the user manually approved it.
- For Android WebView/deep-link flows, verify both the Android activity and the final web URL when the contract is hybrid.

### Android backend correlation

For data-driven mobile screens, correlate Android UI hierarchy/screenshot, network/API or
backend terminal evidence, and package/activity/logcat evidence. Classify the root cause as
`FE-integration`, `BE-bug`, `android-app`, `appium`, `setup`, or `auth`. A successful API
response without the expected Android UI is not a PASS.

### Android visual rubric

For Android screenshots, record viewport size, density/orientation and system bars. Evaluate
clipping/overflow, touch target size, text scaling, safe-area/inset handling, keyboard/IME
overlap and required loading/empty/error/loaded states. Obvious clipping, inaccessible
primary CTA or broken hierarchy fails the required visual row.

## Backend observability（只读 — `superscope/services` + 终端日志）

页面依赖 API 时，Evaluator **有权且应**在浏览器证据不足时读取本地后端日志与 BE 源码，判断根因是 **FE 集成**、**BE 行为** 还是 **环境/setup**。

### 何时启用

| 触发 | 动作 |
|------|------|
| `browser_network_requests` 有 4xx / 5xx / pending 过久 | 对照终端 + 路由代码 |
| snapshot 空态 / skeleton 不消失，console 无 JS error | 查对应 GET/POST 是否在终端出现、状态码 |
| contract 行要求列表/详情数据，UI 无内容 | 从 FE hook/API client 追到 BE handler |
| 用户 `@terminals/<id>.txt` 或粘贴终端片段 | **优先**读用户指定文件 |
| 用户 `@superscope/services/...` | 从指定文件向外读调用链 |

### 定位本地后端终端

1. **用户指定** — `@c:\Users\Administrator\.cursor\projects\...\terminals\17.txt` 或 `terminals/17.txt` → `Read` 全文或尾部（`-offset`）。
2. **自动发现** — 列出 workspace 下 `terminals/`；读头部 YAML：
   - `active_command` 含 `scripts/dev.py`、`uvicorn`、`apps/api`
   - `cwd` 含 `superscope/services`
3. **按路由过滤** — 用 `browser_network_requests` 的 path（如 `/v1/ai_content_brief/1701`）在终端正文 `Grep`；典型行：
   ```
   INFO: 127.0.0.1:51792 - "GET /v1/ai_content_brief/1701?job_id=... HTTP/1.1" 200 OK
   ```
4. **Traceback / ERROR** — 终端中的 `ERROR`、`Traceback`、`Exception` 记入 evidence；与失败请求邻近行关联。

### 读 `superscope/services` 代码（只读）

| 步骤 | 路径模式 |
|------|----------|
| URL → router | `apps/api/src/routers/**`（如 `ai_content_brief`） |
| handler → service | `packages/common/src/**/services/`、`packages/common/src/**/content_brief/` |
| 契约 / 字段 | `docs/features/ai-content-brief/*.md`、`openapi-notes.md` |
| 本地调试参考 | `packages/common/tests/api-harness/`（只读 fixture，不在此 skill 跑 harness） |

**允许工具：** `Read`, `Grep`, `SemanticSearch`, `Glob`（范围 `superscope/services/` + `terminals/`）。  
**禁止：** `Write`, `StrReplace`, 改 `.env`、跑会写库的脚本。

### 关联诊断流程（API 可疑时）

1. `browser_network_requests` — 记录 method、URL、status、timing。
2. 读后端终端 — 同 path 是否到达、状态码是否一致。
3. `Grep` path 片段 → 打开 router 函数 → 跟到 service 返回形状。
4. 对照 FE：页面 hook / API client 期望字段 vs BE 实际 JSON（只读 `superscope/frontend/src/`）。
5. **归类根因**（写入 action items）：
   - `BE-bug` — 终端 5xx / traceback / 契约字段缺失
   - `FE-integration` — 200 但 FE 未渲染 / 字段映射错误
   - `setup` — 后端未起、错误 `env.local`、job_id 不存在
   - `auth` — 401/403（与 Auto login 流程区分）

### 输出中的 Backend correlation（有 API 证据时）

```markdown
### Backend correlation
| Request | Terminal | Code | Verdict |
|---------|----------|------|---------|
| GET /v1/ai_content_brief/1701?job_id=… | 200 OK（terminals/17.txt L727） | `routers/ai_content_brief.py` | FE-integration — 200 但 rail 空，缺 `turns` 映射 |
```

密码、token、完整 `env.local` **不得**写入 feedback。

---

## MCP tools（quick reference）

| Tool | Evaluator 用途 |
|------|----------------|
| `browser_tabs` | 列出/复用 tab |
| `browser_navigate` | 打开 `baseUrl + route` |
| `browser_lock` / `unlock` | session 独占控制 |
| `browser_snapshot` | 主断言来源（role、heading、文案）；`selector` / `interactive` / `includeDiff` |
| `browser_search` | 长页定位文案 |
| `browser_console_messages` | JS errors / warnings |
| `browser_take_screenshot` | Craft rubric、FAIL 视觉证据 |
| `browser_network_requests` | API 状态/timing；与 **Backend observability** 终端日志对照 |
| `browser_click` / `browser_scroll` | 登录提交、contract 要求展开/切换后才可见 |
| `browser_fill` | Auto login：email / password 输入 |
| `adb` | Android 设备发现、启动、UI hierarchy、截图、logcat |
| `Appium` | 可选 Android 语义交互、滚动、手势和 native/webview context |

**Lock/unlock 顺序（强制）：** `navigate` → `lock` → …assert… → `unlock`。若 tab 已存在且为 eval 独占，先 `lock` 再操作。

---

## Output format

Quick mode：同上结构，**markdown 回复即可**（文件名用页面名，如 `FeHarnessPilotPage`）。Android 结果必须额外包含 `platform=android`、device serial、package/activity、Android version、关键截图和 logcat 摘要。

Full mode 写文件时用：

```markdown
## UI Evaluation — <change> — <timestamp>

### Contract results
| ID | Status | Evidence |
|----|--------|----------|
| SH-1 | PASS | snapshot: heading "…" [level=1] / screenshot: … |

### Rubric scores
- Functionality: 8/10
- Craft: 7/10
- Design quality: 7/10

### Backend correlation
（有 API 问题时）见上表。

### Overall: PASS | FAIL

### Action items (for Generator)
1. [FE-integration] …
2. [BE-bug] …

Android Full mode 额外记录：

- device/setup blocker（serial、authorization、package/activity、Appium session）；
- Android-only failure（crash、UI hierarchy、orientation/insets、IME）；
- 可复现命令和截图相对路径；
- 需要用户接管的 MFA、权限、安装或解锁步骤。
```

Evidence 列优先写 **snapshot 观察**（role、level、文案、URL）；API 问题补 **network + terminal 行号**；截图路径次之。

---

## Prohibited unless the user asks

- Implementing fixes
- Updating `ui-contract.md` or `tasks.md`
- Committing `ui-feedback.md`（用户或 harness 流程处理）

## Large contracts

>15 rows: evaluate by section; merge one report. Prioritize `required` rows first.

## Related

- Backend repo: `superscope/services/`（`apps/api` dev server 日志 → `terminals/*.txt`）
- Browser session patterns: **cursor-browser-e2e-observer** skill
- Few-shot PASS/FAIL: [references/evaluation-examples.md](references/evaluation-examples.md)
- Generator: [frontend-page-init/SKILL.md](../frontend-page-init/SKILL.md)
- Code review（代码风格，非 UI 功能）: [code-review/SKILL.md](../code-review/SKILL.md)
- RFC: [docs/harness/rfc-agentic-frontend-build-harness.md](../../../docs/harness/rfc-agentic-frontend-build-harness.md)
- Contract template: [openspec/changes/_templates/ui-contract.md](../../../openspec/changes/_templates/ui-contract.md)
