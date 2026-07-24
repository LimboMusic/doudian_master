---
updated_at: "2026-07-24 00:47 +08:00"
---

# 抖店与 Compass 网络路由 DIRECT 排查方案

页面登录正常但接口出现限流、超时、请求频繁或空数据时，先验证实际网络路径，再判断登录态、反爬或服务端限流。

## 当前可复用配置

配置位于 `D:\Desktop\FMajor\individual\local-vpn-monitor\profiles\doudian-direct.yaml`：

- `fxg.jinritemai.com` → `DIRECT`
- `compass.jinritemai.com` → `DIRECT`

优先按精确域名分流，不要先把整个 Edge/Chrome 进程切成直连，也不要使用过宽的 `DOMAIN-KEYWORD,jinritemai`。

## 标准排查顺序

1. 抖店和 Compass 分开验证，两个域名不能互相代表。
2. 在 local-vpn-monitor 中应用 DIRECT 覆盖，确认 Mihomo 为 `rule` 模式。
3. 在 Clash Verge 中确认 `net-monitor-routing.yaml` Merge 已启用并 Reload。
4. 重新产生请求，查看连接表中的实际 `DIRECT/PROXY`，不只看页面提示。
5. 若 Compass 仍返回 `11001`，继续记录为服务端限流/请求频繁候选；空结果不能当作成功日报。

相关路径：`local-vpn-monitor/profiles/doudian-direct.yaml`、`local-vpn-monitor/docs/troubleshooting/routing-direct.md`。
