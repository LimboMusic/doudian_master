# Cursor Hooks 使用统计

> **自动生成**：由 `harness/lib/run-hook.mjs` 包装各 hook 写入；关闭追踪：`HARNESS_HOOK_USAGE_TRACK=0`；仅 JSON 不写此文：`HARNESS_HOOK_USAGE_MD=0`。路径：`HARNESS_HOOK_USAGE_MD_PATH`。

- **更新时间（UTC+8）**：2026-06-21 23:40:56
- **数据文件**：`.data/hook-usage.json`（不计入 git）

## 汇总（按调用次数降序）

| Cursor 事件 | Hook 脚本 | 说明 | 调用次数 | 失败次数 | 平均耗时 (ms) | 最近退出码 | 最近调用 (UTC+8) |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| PostToolUse | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 19 | 0 | 101 | 0 | 2026-06-21 23:40:51 |
| PreToolUse | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 11 | 0 | 87 | 0 | 2026-06-21 23:40:56 |
| PostToolUse | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 7 | 0 | 80 | 0 | 2026-06-21 23:40:34 |
| PostToolUse | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 6 | 0 | 116 | 0 | 2026-06-21 23:40:34 |
| PostToolUse | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 5 | 0 | 212 | 0 | 2026-06-21 23:40:34 |
| PostToolUse | `after-file-readme-features.mjs` | 保存 feature 注册或模块后刷新根 README 功能表（可 HARNESS_SKIP_README_FEATURES_SYNC） | 4 | 0 | 149 | 0 | 2026-06-21 23:40:27 |
| PostToolUse | `after-file-sync-feature-mcp-docs.mjs` | 保存 src/features 后刷新 tests/mcp/features/*.md 与 src/features/*/README.md 的 AUTO 区块（HARNESS_SKIP_FEATURE_MCP_DOC_SYNC） | 4 | 0 | 159 | 0 | 2026-06-21 23:40:08 |
| PostToolUse | `after-file-sync-hook-docs.mjs` | 保存 harness/hooks、hooks.json 或 hook 描述 JSON 后刷新 docs/harness/hooks/*.md（HARNESS_SKIP_HOOK_DOC_SYNC）；人类读 docs/harness/human/、AI 约定见 docs/harness/code/ | 4 | 0 | 146 | 0 | 2026-06-21 23:40:34 |

## 最近调用（最多 300 条，新在上）

| 时间 (UTC+8) | 事件 | 触发 | 脚本 | 说明 | 耗时 ms | 退出码 |
| --- | --- | --- | --- | --- | ---: | ---: |
| 2026-06-21 23:40:56 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 91 | 0 |
| 2026-06-21 23:40:51 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 84 | 0 |
| 2026-06-21 23:40:42 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 84 | 0 |
| 2026-06-21 23:40:34 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 138 | 0 |
| 2026-06-21 23:40:34 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-hook-docs.mjs` | 保存 harness/hooks、hooks.json 或 hook 描述 JSON 后刷新 docs/harness/hooks/*.md（HARNESS_SKIP_HOOK_DOC_SYNC）；人类读 docs/harness/human/、AI 约定见 docs/harness/code/ | 133 | 0 |
| 2026-06-21 23:40:34 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 117 | 0 |
| 2026-06-21 23:40:34 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 108 | 0 |
| 2026-06-21 23:40:34 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 77 | 0 |
| 2026-06-21 23:40:27 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-hook-docs.mjs` | 保存 harness/hooks、hooks.json 或 hook 描述 JSON 后刷新 docs/harness/hooks/*.md（HARNESS_SKIP_HOOK_DOC_SYNC）；人类读 docs/harness/human/、AI 约定见 docs/harness/code/ | 140 | 0 |
| 2026-06-21 23:40:27 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-readme-features.mjs` | 保存 feature 注册或模块后刷新根 README 功能表（可 HARNESS_SKIP_README_FEATURES_SYNC） | 145 | 0 |
| 2026-06-21 23:40:27 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 106 | 0 |
| 2026-06-21 23:40:27 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 72 | 0 |
| 2026-06-21 23:40:13 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Read | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 103 | 0 |
| 2026-06-21 23:40:08 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-feature-mcp-docs.mjs` | 保存 src/features 后刷新 tests/mcp/features/*.md 与 src/features/*/README.md 的 AUTO 区块（HARNESS_SKIP_FEATURE_MCP_DOC_SYNC） | 163 | 0 |
| 2026-06-21 23:40:08 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-readme-features.mjs` | 保存 feature 注册或模块后刷新根 README 功能表（可 HARNESS_SKIP_README_FEATURES_SYNC） | 164 | 0 |
| 2026-06-21 23:40:08 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 132 | 0 |
| 2026-06-21 23:40:08 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 127 | 0 |
| 2026-06-21 23:40:08 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 88 | 0 |
| 2026-06-21 23:39:59 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 272 | 0 |
| 2026-06-21 23:39:59 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-feature-mcp-docs.mjs` | 保存 src/features 后刷新 tests/mcp/features/*.md 与 src/features/*/README.md 的 AUTO 区块（HARNESS_SKIP_FEATURE_MCP_DOC_SYNC） | 173 | 0 |
| 2026-06-21 23:39:59 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 123 | 0 |
| 2026-06-21 23:39:59 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 122 | 0 |
| 2026-06-21 23:39:59 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 84 | 0 |
| 2026-06-21 23:39:47 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 265 | 0 |
| 2026-06-21 23:39:47 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-feature-mcp-docs.mjs` | 保存 src/features 后刷新 tests/mcp/features/*.md 与 src/features/*/README.md 的 AUTO 区块（HARNESS_SKIP_FEATURE_MCP_DOC_SYNC） | 161 | 0 |
| 2026-06-21 23:39:47 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-hook-docs.mjs` | 保存 harness/hooks、hooks.json 或 hook 描述 JSON 后刷新 docs/harness/hooks/*.md（HARNESS_SKIP_HOOK_DOC_SYNC）；人类读 docs/harness/human/、AI 约定见 docs/harness/code/ | 158 | 0 |
| 2026-06-21 23:39:47 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-readme-features.mjs` | 保存 feature 注册或模块后刷新根 README 功能表（可 HARNESS_SKIP_README_FEATURES_SYNC） | 156 | 0 |
| 2026-06-21 23:39:47 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 127 | 0 |
| 2026-06-21 23:39:47 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 122 | 0 |
| 2026-06-21 23:39:47 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 86 | 0 |
| 2026-06-21 23:39:28 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Read | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 106 | 0 |
| 2026-06-21 23:39:07 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 78 | 0 |
| 2026-06-21 23:39:02 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 82 | 0 |
| 2026-06-21 23:38:44 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 83 | 0 |
| 2026-06-21 23:38:39 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 83 | 0 |
| 2026-06-21 23:38:20 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 91 | 0 |
| 2026-06-21 23:38:14 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 84 | 0 |
| 2026-06-21 23:38:01 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 105 | 0 |
| 2026-06-21 23:37:53 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 106 | 0 |
| 2026-06-21 23:37:39 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 109 | 0 |
| 2026-06-21 23:37:32 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 89 | 0 |
| 2026-06-21 23:37:19 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 153 | 0 |
| 2026-06-21 23:37:19 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 123 | 0 |
| 2026-06-21 23:37:19 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 116 | 0 |
| 2026-06-21 23:37:19 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 80 | 0 |
| 2026-06-21 23:37:13 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 84 | 0 |
| 2026-06-21 23:37:08 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 81 | 0 |
| 2026-06-21 23:36:58 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 82 | 0 |
| 2026-06-21 23:36:54 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 80 | 0 |
| 2026-06-21 23:36:43 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 86 | 0 |
| 2026-06-21 23:36:38 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 89 | 0 |
| 2026-06-21 23:36:33 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Bash | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 86 | 0 |
| 2026-06-21 23:36:28 | PreToolUse | PreToolUse · 会话 1cf58ce6… · 工具 Bash | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 83 | 0 |
| 2026-06-21 23:36:22 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 231 | 0 |
| 2026-06-21 23:36:22 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-feature-mcp-docs.mjs` | 保存 src/features 后刷新 tests/mcp/features/*.md 与 src/features/*/README.md 的 AUTO 区块（HARNESS_SKIP_FEATURE_MCP_DOC_SYNC） | 137 | 0 |
| 2026-06-21 23:36:22 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-readme-features.mjs` | 保存 feature 注册或模块后刷新根 README 功能表（可 HARNESS_SKIP_README_FEATURES_SYNC） | 130 | 0 |
| 2026-06-21 23:36:22 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 102 | 0 |
| 2026-06-21 23:36:22 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 99 | 0 |
| 2026-06-21 23:36:22 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 73 | 0 |
| 2026-06-21 23:36:14 | PostToolUse | PostToolUse · 会话 1cf58ce6… · 工具 Edit | `after-file-sync-hook-docs.mjs` | 保存 harness/hooks、hooks.json 或 hook 描述 JSON 后刷新 docs/harness/hooks/*.md（HARNESS_SKIP_HOOK_DOC_SYNC）；人类读 docs/harness/human/、AI 约定见 docs/harness/code/ | 151 | 0 |
