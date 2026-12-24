# doudian_master

Agent-first 抖店无货源运营工作台：将店铺规则、每日运营日报、本地录屏监控、Obsidian 长期经营日志与移动端自动化收拢在一个简洁目录中。

## 目录一览

| 目录 | 说明 |
| :--- | :--- |
| `config/` | `shop-rules.json`（店铺日报与动销/体验分规则）、`monitor-config.json`（录屏与 DOM 监听配置） |
| `data/` | `ops_data.db`（SQLite 账本）、`reports/`（每日 `.md` / `.html` / `.csv` 报表）、`monitor/`（录屏与事件流） |
| `tools/daily-report/` | `generate_html_report.py`（HTML 交互看板生成）、`save_report.py`、`db.py` |
| `tools/monitor/` | 本地常驻监控后端（`main.py`、`start_monitor.bat`、`recorder/`、`browser_extension/`） |
| `tools/mobile/` | Android 真机 Appium 抖音商城自动化模块与脚本 |
| `obsidian-kb/` | Obsidian 个人电商经营知识库（以 `Journal/` 为核心） |
| `.agents/skills/` | 仓库级 Agent Skills（`doudian-daily-report`、`doudian-draft-edit`、`xiaofeng-uploader`） |

## 常用命令

### 1. 启动本地操作监控后端
双击运行或终端执行：
```bat
tools\monitor\start_monitor.bat
```
状态页默认运行在 `http://127.0.0.1:18765/`；浏览器插件目录为 `tools/monitor/browser_extension/`。

### 2. 生成日报 HTML 看板 / 写入 SQLite 账本
```bash
python tools/daily-report/generate_html_report.py --date YYYY-MM-DD
python tools/daily-report/save_report.py --date YYYY-MM-DD --sales 0 --product-cost 0 --total-cost 0 --profit 0 --summary "..."
```

### 3. 移动端 Appium 工具
```bash
npm run mobile:dev             # 注入 ANDROID_HOME 并启动 Appium
npm run mobile:crawl -- 玩偶    # 运行抖音商城搜索爬取脚本
npm run typecheck              # 检查 tools/mobile TypeScript 类型
```
