# 04：自动化技术栈

## 推荐栈：Appium 2 + UiAutomator2 Driver

| 组件 | 角色 |
|------|------|
| **Appium Server 2.x** | 统一 HTTP 协议，管理会话与驱动 |
| **uiautomator2** driver | 在 Android 上通过 **UiAutomator2** 与控件树交互 |
| **Node.js 客户端** | `webdriverio` + Appium 协议，或 `@appium/base-driver` 生态；与现有 TS 仓库一致 |
| **ADB** | 设备发现、安装测试 APK、端口转发等 |

### 为何作为主方案

- **可访问控件树**（`resource-id`、`content-desc`、类名等），比纯坐标点击更耐分辨率与 DPI 变化。
- 社区成熟、问题可检索；与 CI/本地脚本边界清晰。

### 安装与自检（文档级命令，非本仓库已锁定版本）

实际版本以 Appium 官方文档为准；PoC 阶段典型步骤包括：

- 安装 Appium CLI / 或 `npx appium`。
- 安装驱动：`appium driver install uiautomator2`。
- 运行 `appium doctor`（或等价检查）确认 ANDROID_HOME、JDK、adb 就绪。

本仓库 **尚未** 在 `package.json` 中锁定上述依赖；落地实现时再引入。

## 不推荐作为主方案的技术

### 纯截图 + OpenCV 点击

- 对主题色、动效、多语言、暗色模式极敏感，长期维护成本高。
- 可作为 **辅助**（找图、OCR 校验），不宜作为唯一驱动层。

### Playwright「Android 」通道

- Playwright 对 Android 的支持主要针对 **WebView / Chromium** 与部分场景。
- **抖音主界面** 为原生控件树，不是 Playwright 的 `Page` DOM 模型，**不能**用现有 `FeatureModule.run({ page })` 直接替代。

若未来某子流程嵌入 **可调试 WebView**，可再评估混合方案（原生步骤 + WebView 内 Playwright），本文档默认不依赖该路径。

## 备选：Python `uiautomator2` 库

部分团队用 Python 维护控件脚本，通过子进程或 RPC 与 Node 控制台通信。可行，但会增加双语言运维；**默认仍建议 Node 侧直接走 WebDriver/Appium 协议** 以降低栈分裂。

## 包名与启动 Activity（实现时填写）

不同 App（抖音、抖店、火山等）**包名与启动 Activity** 不同，须在实现仓库中 **配置化**（环境变量或配置文件），且勿提交含内部测试账号的私密配置。文档阶段仅保留占位说明。
