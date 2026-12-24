---
name: monitor-distill
description: >-
  将本地监控录制的每日截图关键帧、MP4 录屏与 DOM 操作事件蒸馏转述为结构化、高信息密度的纯文本操作路径存档
  （data/monitor/digests/<YYYY-MM-DD>_操作轨迹.md），随后安全清理大体积图片与视频文件释放磁盘空间。
  当用户说“整理今天/昨天的操作记录”、“把录屏转成文本”、“蒸馏操作路径”、“清理监控截图/视频”、“把今天的操作总结下来删掉视频”时使用。
---

# 每日操作路径蒸馏与媒体清理 Skill

将每天动辄上百 MB 的关键帧 PNG + MP4 录屏，结合 DOM 事件流转述为几 KB 的高信息密度 Markdown 文本，方便后续所有 Agent 直接按文本检索上下文，并安全清理原始大文件。

## 核心文件位置

- **预处理与清理脚本**：`d:\Desktop\FMajor\抖店\doudian_master\tools\monitor\distill_day.py`
- **输入原始数据**：
  - DOM 事件流：`data/monitor/events/<YYYY-MM-DD>.jsonl`
  - 会话索引：`data/monitor/sessions/<YYYY-MM-DD>.json`
  - 关键帧截图：`data/monitor/keyframes/<YYYY-MM-DD>/<session_id>/*.png`
  - 录屏视频：`data/monitor/recordings/<YYYY-MM-DD>/*.mp4`
- **输出长期文本存档**：`data/monitor/digests/<YYYY-MM-DD>_操作轨迹.md`

## 标准执行步骤

### 1. 生成预处理包并查看磁盘占用

先运行 `prepare` 子命令（默认处理当前操作日；若在次日 13:00 配合日报生成昨日操作记录，传 `--date <昨日YYYY-MM-DD>`）：

> **凌晨 04:00 切日口径**：`distill_day.py` 会读取 `config/shop-rules.json` 的 `operation_day_cutoff`（默认 `"04:00"`），自动将 `--date D` 的时间窗口定义为 **`D 04:00:00` 至 `(D+1) 04:00:00`**（例如 12月3日 13:00 生成 12月2日日报时，操作记录自动截止到 12月3日凌晨 04:00），并跨日合并 `D` 与 `D+1`（00:00–04:00）的会话、DOM 事件、关键帧与录屏。如需按自然日 `00:00` 切分，可传 `--cutoff 00:00`。

```bash
python d:\Desktop\FMajor\抖店\doudian_master\tools\monitor\distill_day.py prepare --date <YYYY-MM-DD> --max-frames 20
```

脚本会生成 `data/monitor/digests/<YYYY-MM-DD>_prep.json`，包含：
- 当日磁盘占用统计（keyframes MB + recordings MB）
- 去噪合并后的分会话 DOM 操作事件（已自动剔除 `heartbeat` 与连续重复点击）
- 按信息密度挑选出的代表性关键帧路径清单（`selected_frames_for_vision`）与各会话 MP4 路径

### 2. 读取事件流 + 视觉查看关键帧（必要时看录屏）

1. 使用 `read_file` 读取 `data/monitor/digests/<YYYY-MM-DD>_prep.json`，掌握全天时间轴与任务分段。
2. 对 `selected_frames_for_vision` 中最具业务价值的关键帧，使用 `read_file` 直接看图（可分批并行读取，重点看：选品榜单筛选条件、商品主图/标题/价格、1688 货源价格/起批量/回头率、妙手待采购/利润页面、抖店商品编辑与异常弹窗等 **DOM 事件里看不到的画面信息**）。
3. 若某段操作没有 DOM 事件但时长较长、关键帧不足以还原过程，可直接用 `read_file` 查看对应的 MP4 录屏文件补充细节。

### 3. 撰写纯文本操作轨迹存档

将融合后的完整操作路径写入：`d:\Desktop\FMajor\抖店\doudian_master\data\monitor\digests\<YYYY-MM-DD>_操作轨迹.md`。

**写作原则（面向后续 Agent 检索优化）**：
- **按“任务阶段”归类，不要写机械流水账**：例如「16:40–16:55 妙手待采购订单寻源与拍单」「20:52–21:38 蝉妈妈毛绒玩具选品 → 1688 找同款比价」。
- **保留关键实体与可追溯标识**：商品名、商品 ID / Offer ID、店铺/公司名、价格区间、筛选条件、核心 URL、关键操作结果。
- **重点沉淀页面业务数据（优先结合 `prep.json` 中的 `page_data` 字段与关键帧画面）**：
  - **进货/选品商品出单情况**：月成交、年成交、昨日销量、近 30 天销量、起批量、待采购/待发货/动销单量；
  - **价格与利润信息**：1688 阶梯采购价、运费、抖店售价、直降后价、预估到手价、妙手实收与预估利润；
  - **供应商/公司资质与评分**：公司/工厂/店铺全称、回头率、服务分、综合履约率、好评率、现货率、入驻年限、发货地。
- **标明意图与卡点**：用户想做什么、中途在哪里停留/取消/比价/遇到报错、最终是否完成。

**推荐模板**：

```markdown
---
date: YYYY-MM-DD
domains: [fxg.jinritemai.com, v2-dd-od.chengji-inc.com, chanmama.com, detail.1688.com]
sessions: 26
events: 180
raw_media_status: cleaned # 或 kept
---

# YYYY-MM-DD 操作路径记录

## 今日操作总览
- （3-5 条高度凝练的要点，概括全天主线任务与产出）

## 分阶段操作路径

### 1. HH:MM–HH:MM｜<任务名称>（<平台>）
- **操作路径**：进入 XX 页面 → 筛选 XX → 点击 XX → ...
- **画面与数据细节**：（从 `page_data` 与截图/录屏读取的商品出单/销量、价格/阶梯价/利润、供应商公司名称与评分/回头率/履约率、状态、报错等）
- **涉及链接 / 实体**：（URL、商品/货源名、公司名、ID 等）
- **结果与待办**：（已完成 / 未完成 / 需后续跟进）

## 沉淀给后续 Agent 的线索
- **关注商品 / 货源**：...
- **选品与操作偏好**：...
- **异常与卡点**：...
```

### 4. 安全清理原始图片与视频

确认 `<YYYY-MM-DD>_操作轨迹.md` 已成功写入且内容完整后，**先确认用户意愿或按用户要求执行清理**：
- 若用户明确要求“转成文本后删掉视频/图片”或已授权清理，运行：
  ```bash
  python d:\Desktop\FMajor\抖店\doudian_master\tools\monitor\distill_day.py cleanup --date <YYYY-MM-DD>
  ```
- 若用户仅说先预览或保留视频只删截图，分别使用 `--dry-run` 或 `--keep-recordings`。
- `cleanup` 内置安全护栏：若目标文本轨迹不存在或过短会拒绝删除；清理完成后自动将 `ops_data.db` 和 `sessions/<date>.json` 中的 `analyzed` 标记为已完成，并删除临时 `_prep.json`。

### 5. 可选同步经营日志

若当日操作中出现了重要的选品结论、货源踩坑或经营决策，按 `AGENTS.md` 规范将精华同步追加到 `obsidian-kb/Journal/<YYYY-MM-DD>.md`。
