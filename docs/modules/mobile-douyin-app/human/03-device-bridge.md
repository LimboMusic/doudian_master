# 03：设备桥接（ADB 与 iOS 附录）

## Android：推荐主路径

### 环境

- 安装 **Android SDK Platform-Tools**（内含 `adb`），确保命令行可执行 `adb version`。
- USB 线材与端口稳定；优先使用数据线而非仅充电线。

### 开启开发者模式与 USB 调试

1. 系统设置 → 关于手机 → 连续点击「版本号」直至提示开发者模式已开启。
2. 开发者选项中打开 **USB 调试**（部分机型为「USB 调试（安全设置）」另开一项）。
3. 首次连接时在手机上 **允许此计算机的 RSA 调试**。

### 验证连接

```bash
adb devices
```

应列出设备序列号且状态为 `device`。若为 `unauthorized`，检查手机弹窗与数据线。

### 常见厂商额外项（简述）

- **小米 / Redmi**：部分机型需开启「USB 调试（安全设置）」才能模拟点击；MIUI 可能需关闭「MIUI 优化」类选项（因机型而异，以当时系统为准）。
- **华为 / 荣耀**：注意 HDB 仅调试等命名差异；若仅充电，更换线材或接口。
- **OPPO / vivo / 一加**：可能有「禁止权限监控」或「USB 安装」相关项，按需开启。

文档无法覆盖所有 ROM，以 **能稳定 `adb shell getprop` + `adb shell uiautomator`** 为验收。

### 无线 ADB（可选）

同一 Wi‑Fi 下可先 USB 执行 `adb tcpip 5555`，再 `adb connect <手机IP>:5555`。注意：无线链路更易抖动，自动化建议仍以 USB 为主或企业内网隔离。

### 与 Appium 的关系

Appium 服务端通过 **ADB** 与设备通信并拉起 **UiAutomator2 Server** 等组件。设备桥不通时，优先排查 `adb devices`，再查 Appium 日志。

## iOS：附录（非默认路径）

- **XCUITest / WebDriverAgent** 需 Apple 开发者账号、签名、真机信任；企业证书策略各异。
- 对 **第三方闭源 App** 的 UI 自动化受系统沙箱与权限限制较多，维护成本通常高于 Android。
- 若团队无 iOS 专项人力，文档与实现阶段建议 **明确不支持 iOS** 或仅保留「人工 + 录屏验收」级别。

## 模拟器

- Android 官方模拟器可用于 **控件树与脚本 PoC**；抖音/抖店部分功能可能检测模拟器或不可用，**生产验证仍以真机为准**。
