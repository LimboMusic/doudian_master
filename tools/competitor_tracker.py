#!/usr/bin/env python3
"""
抱抱玩具屋 · 竞店日常追踪表（data/抱抱玩具屋_竞店日常追踪表.xlsx）初始化、幂等更新与 30 天无变动自动体检工具。
维护三张工作表：
  1. 竞店监控名单（含 最后变动日期 / 无变动天数，≥30天自动标红建议移出）
  2. 每日动作与上新追踪（每日记录上新、昨日出单增量、改价/主图动作）
  3. 竞店爆款截流池（从盯梢中筛出的高潜待核源/待跟进款）
"""
import argparse
import json
import os
from datetime import datetime
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

XLSX_PATH = r"d:\Desktop\FMajor\抖店\doudian_master\data\抱抱玩具屋_竞店日常追踪表.xlsx"
STALE_WARN_DAYS = 14
STALE_DAYS = 30

SHEETS_SPEC = {
    "竞店监控名单": [
        ("竞店编号", 11),
        ("店铺名称", 20),
        ("店铺评分", 10),
        ("主营风格与价格带", 26),
        ("发现来源", 18),
        ("白牌/小店特征", 22),
        ("店内爆品数估算", 14),
        ("参考链接(蝉妈妈/抖店)", 44),
        ("监控状态", 12),
        ("加入日期", 12),
        ("最近巡检日", 12),
        ("最后变动日期", 12),
        ("无变动天数", 12),
        ("盯梢重点备注", 34),
    ],
    "每日动作与上新追踪": [
        ("记录日期", 12),
        ("竞店名称", 18),
        ("动作类型", 14),
        ("商品标题", 34),
        ("抖音商品ID", 22),
        ("蝉妈妈/商品链接", 44),
        ("实测/参考售价", 14),
        ("昨日出单/7天销量", 22),
        ("商品卡占比", 12),
        ("评价/好评率", 18),
        ("版权与实拍初判", 20),
        ("跟进决策", 14),
        ("观察与复盘备注", 36),
    ],
    "竞店爆款截流池": [
        ("入池日期", 12),
        ("来源竞店", 18),
        ("商品名称", 28),
        ("抖音商品ID", 22),
        ("蝉妈妈链接", 44),
        ("竞店实测价", 12),
        ("1688含邮成本", 14),
        ("预估净利率", 14),
        ("当前状态", 14),
        ("1688链接与备注", 42),
    ],
}

HEADER_FILL = PatternFill("solid", fgColor="1F4E78")
HEADER_FONT = Font(name="Microsoft YaHei", size=10, bold=True, color="FFFFFF")
BODY_FONT = Font(name="Microsoft YaHei", size=10, color="1F2937")
ALT_FILL = PatternFill("solid", fgColor="F8FAFC")
STALE_FILL = PatternFill("solid", fgColor="FECACA")
THIN_SIDE = Side(style="thin", color="D1D5DB")
CELL_BORDER = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=THIN_SIDE)

STATUS_FILLS = {
    "重点盯防": PatternFill("solid", fgColor="FEF3C7"),
    "活跃观察": PatternFill("solid", fgColor="DCFCE7"),
    "降频观察(≥14天)": PatternFill("solid", fgColor="E0E7FF"),
    "待移出(≥30天)": PatternFill("solid", fgColor="FECACA"),
    "移出": PatternFill("solid", fgColor="F3F4F6"),
    "昨日爆量": PatternFill("solid", fgColor="FEE2E2"),
    "新品上架": PatternFill("solid", fgColor="DBEAFE"),
    "纳入选品池": PatternFill("solid", fgColor="DCFCE7"),
    "待深查": PatternFill("solid", fgColor="FEF3C7"),
    "跳过": PatternFill("solid", fgColor="F3F4F6"),
}

INITIAL_SHOPS = [
    ["JD-01", "纸小匠", "4.4", "治愈系桌伴/解压毛绒 ¥30~50", "电商罗盘+真机", "铜牌小店(967粉)/白牌/爆品少", "1~2款", "https://www.chanmama.com/promotionRank/Z6gY5_RT6mZiK9c2kaNnswZX67fkL9wM.html", "重点盯防", "2026-12-24", "2026-12-24", "2026-12-24", 0, "解压捏捏苹果评价率仅6.1%冲至商城第1，选品嗅觉极敏锐"],
    ["JD-02", "小鱼的玩具公仔店", "4.7", "亚系小众毛绒包挂 ¥35~55", "蝉妈妈双榜", "纯白牌中小店/12月新品起量快", "2~3款", "https://www.chanmama.com/promotionRank/s6LdDvzKHYmmt46qTM4sxR_ceL8xAPTd.html", "重点盯防", "2026-12-24", "2026-12-24", "2026-12-24", 0, "12/04上冷帽灰星星兔¥45.9单链100%好评，极擅抓新品标"],
    ["JD-03", "协和文创", "4.7", "高客单治愈猫咪/白牌玩偶 ¥50~90", "蝉妈妈双榜", "纯白牌中小店/高客单商品卡", "2~3款", "https://www.chanmama.com/promotionRank/CN8KHYjrsf6u4X_x013C-4hE-cljgOSh.html", "重点盯防", "2026-12-24", "2026-12-24", "2026-12-24", 0, "12/14上团团猫卖¥87.2单一价100%好评，高溢价视觉极强"],
    ["JD-04", "肥兔玩偶", "4.4", "韩系拼布/治愈系小挂件 ¥25~45", "罗盘店铺飙升榜#4", "白牌个体飙升店/周销2.5w~5w", "2~4款", "https://www.chanmama.com/promotionRank/ViW9LZIXqQ6aOUgZyBKWgJx54s7AXd4K.html", "活跃观察", "2026-12-24", "2026-12-24", "2026-12-24", 0, "布艺小苹果商品卡周销840+单，适合盯每日上新挂件"],
    ["JD-05", "卡布绒", "4.5", "治愈系小羊/创意公仔 ¥35~50", "蝉妈妈双榜", "纯白牌中小店/77%+商品卡", "3~5款", "https://www.chanmama.com/promotionRank/r-ad-LAgZEfEfWBnbpE_tx5jI0gRBvOE.html", "活跃观察", "2026-12-24", "2026-12-24", "2026-12-24", 0, "纽扣小羊¥39.9常青稳销，盯其新测¥39.9档白牌公仔"],
    ["JD-06", "新趣百货", "4.6", "变身玩偶/女生送礼毛绒 ¥30~50", "蝉妈妈跨店验证", "纯白牌杂货小店/选品稳健", "2~4款", "https://www.chanmama.com/promotionRank/krsl_f3HWX4679Fp7JIqgQnzHLvxhfNl.html", "活跃观察", "2026-12-24", "2026-12-24", "2026-12-24", 0, "跨店跟卖变身草莓兔跑通，可盯其同步跟进的新白牌"],
    ["JD-07", "沐桐潮玩", "4.9", "高客单丑萌小众包挂 ¥60~99", "蝉妈妈P4蓝海", "高评分小众白牌店/95%商品卡", "2~3款", "https://www.chanmama.com/promotionRank/4HNS9i9j5ZnNeybVks1v-qGej-vA7Q51.html", "活跃观察", "2026-12-24", "2026-12-24", "2026-12-24", 0, "真皮小羊挂件¥68单一价99%好评，学习高客单选品与包装"],
    ["JD-08", "未来礼物创意礼品店", "4.8", "冬日送礼毛绒组合礼盒 ¥75~110", "真机商城洗流", "纯新小店(仅37粉)/自然流强", "1~2款", "https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html", "活跃观察", "2026-12-24", "2026-12-24", "2026-12-24", 0, "37粉新店靠礼盒视觉自然卖218单，极佳礼赠视觉对标店"],
]

INITIAL_LOGS = [
    ["2026-12-24", "纸小匠", "昨日爆量", "可爱苹果解压毛绒玩具礼物治愈玩偶桌伴", "3855817254109315224", "https://www.chanmama.com/promotionRank/Z6gY5_RT6mZiK9c2kaNnswZX67fkL9wM.html", "¥35.00", "真机已售3814 / 7天215.2单", "33.02%", "231评(6.1%)/87%", "纯白牌实拍/0IP", "纳入选品池", "T0基线：商城新年礼物第1，我方拟2只礼盒¥35.9降维截流"],
    ["2026-12-24", "肥兔玩偶", "昨日爆量", "可爱布艺拼布小苹果毛绒挂件", "3852878568765915380", "https://www.chanmama.com/promotionRank/ViW9LZIXqQ6aOUgZyBKWgJx54s7AXd4K.html", "¥28.92~33", "7日合计~1730 / 12-22 138单", "48.76%", "93%好评", "纯白牌/去圣诞标", "纳入选品池", "T0基线：罗盘蓝海词「苹果挂件」↑407%，盯节后是否转新年款"],
    ["2026-12-24", "小鱼的玩具公仔店", "新品上架", "冷帽灰星星兔毛绒包挂", "3855219845448728853", "https://www.chanmama.com/promotionRank/s6LdDvzKHYmmt46qTM4sxR_ceL8xAPTd.html", "¥45.90", "7天78.9单 / 已售421", "76.31%", "25评/100%好评", "纯白牌/先双买样", "纳入选品池", "T0基线：12/04纯新品323人正在看，盯店内下一个上新挂件"],
    ["2026-12-24", "协和文创", "新品上架", "团团猫大眼猫咪趴趴玩偶", "3859512379746418930", "https://www.chanmama.com/promotionRank/CN8KHYjrsf6u4X_x013C-4hE-cljgOSh.html", "¥87.20", "7天113.2单 / 已售316", "75.40%", "100%好评", "纯公模实拍/0IP", "纳入选品池", "T0基线：12/14纯新品高价卖爆，盯后续上新与礼盒SKU动作"],
    ["2026-12-24", "卡布绒", "昨日爆量", "原创纽扣小羊公仔补丁羊", "3844638867231736069", "https://www.chanmama.com/promotionRank/r-ad-LAgZEfEfWBnbpE_tx5jI0gRBvOE.html", "¥39.90", "7天53.8单 / 已售4182", "77.38%", "478评/94.3%", "纯白牌/去水印图", "纳入选品池", "T0基线：稳健常青款，已入第一期第0周核心主推"],
]

INITIAL_POOL = [
    ["2026-12-24", "纸小匠", "解压捏捏毛绒苹果（2只平安果礼盒）", "3855817254109315224", "https://www.chanmama.com/promotionRank/Z6gY5_RT6mZiK9c2kaNnswZX67fkL9wM.html", "¥35.00(单)", "¥14.48(2只)", "48.3%(折后40.9%)", "待买样", "https://detail.1688.com/offer/1012130796503.html 临沂美妍双100%揽收"],
    ["2026-12-24", "肥兔玩偶", "布艺拼布小苹果挂件（无圣诞标版）", "3852878568765915380", "https://www.chanmama.com/promotionRank/ViW9LZIXqQ6aOUgZyBKWgJx54s7AXd4K.html", "¥31.90", "¥12.00", "50.8%(折后43.9%)", "已进选品池", "https://detail.1688.com/offer/1098458820104.html 扬州绒艺熊品质100%"],
    ["2026-12-24", "小鱼的玩具公仔店", "冷帽灰星星兔挂件", "3855219845448728853", "https://www.chanmama.com/promotionRank/s6LdDvzKHYmmt46qTM4sxR_ceL8xAPTd.html", "¥45.90", "¥13.90", "58.6%(折后53.1%)", "待买样", "https://detail.1688.com/offer/1097651724631.html 须先双买样验豆子填充"],
    ["2026-12-24", "协和文创", "团团猫大眼猫咪趴趴玩偶", "3859512379746418930", "https://www.chanmama.com/promotionRank/CN8KHYjrsf6u4X_x013C-4hE-cljgOSh.html", "¥49.90(单)", "¥14.50", "59.9%(折后54.6%)", "已进选品池", "https://detail.1688.com/offer/1059905755448.html 武汉金莎双高揽收"],
]


def parse_date(val):
    s = str(val or "").strip()
    for fmt in ("%Y-%m-%d", "%Y/%m/%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            pass
    return None


def refresh_stale_days(wb, today_str=None):
    ws = wb["竞店监控名单"]
    today = parse_date(today_str) or datetime.now()
    warn_list, stale_list = [], []
    for r in range(2, ws.max_row + 1):
        shop_name = str(ws.cell(row=r, column=2).value or "").strip()
        status = str(ws.cell(row=r, column=9).value or "").strip()
        last_change = parse_date(ws.cell(row=r, column=12).value)
        if last_change:
            days = max(0, (today.date() - last_change.date()).days)
            ws.cell(row=r, column=13, value=days)
            if status == "移出":
                continue
            if days >= STALE_DAYS:
                ws.cell(row=r, column=9, value="待移出(≥30天)")
                stale_list.append((shop_name, days))
            elif days >= STALE_WARN_DAYS:
                ws.cell(row=r, column=9, value="降频观察(≥14天)")
                warn_list.append((shop_name, days))
    return {"warn_14d": warn_list, "stale_30d": stale_list}


def style_sheet(ws, spec):
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(spec))}{max(ws.max_row, 1)}"
    ws.row_dimensions[1].height = 26
    for col_idx, (title, width) in enumerate(spec, start=1):
        cell = ws.cell(row=1, column=col_idx, value=title)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = CELL_BORDER
        ws.column_dimensions[get_column_letter(col_idx)].width = width

    for row_idx in range(2, ws.max_row + 1):
        ws.row_dimensions[row_idx].height = 24
        for col_idx in range(1, len(spec) + 1):
            c = ws.cell(row=row_idx, column=col_idx)
            c.font = BODY_FONT
            c.border = CELL_BORDER
            c.alignment = Alignment(vertical="center", wrap_text=True)
            val = str(c.value or "").strip()
            if val in STATUS_FILLS:
                c.fill = STATUS_FILLS[val]
            elif ws.title == "竞店监控名单" and col_idx == 13 and isinstance(c.value, (int, float)) and c.value >= STALE_DAYS:
                c.fill = STALE_FILL
            elif row_idx % 2 == 1:
                c.fill = ALT_FILL


def init_workbook(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    wb = Workbook()
    first = True
    seed_map = {
        "竞店监控名单": INITIAL_SHOPS,
        "每日动作与上新追踪": INITIAL_LOGS,
        "竞店爆款截流池": INITIAL_POOL,
    }
    for name, spec in SHEETS_SPEC.items():
        ws = wb.active if first else wb.create_sheet(title=name)
        ws.title = name
        first = False
        ws.append([col[0] for col in spec])
        for row in seed_map[name]:
            ws.append(row)
        style_sheet(ws, spec)
    wb.save(path)
    print(f"Initialized workbook: {path} (shops={len(INITIAL_SHOPS)}, logs={len(INITIAL_LOGS)}, pool={len(INITIAL_POOL)})")


def upsert_rows(wb, sheet_name, rows, key_cols):
    ws = wb[sheet_name]
    existing_keys = {}
    for r in range(2, ws.max_row + 1):
        key = tuple(str(ws.cell(row=r, column=c + 1).value or "").strip() for c in key_cols)
        existing_keys[key] = r

    added, updated = 0, 0
    for row in rows:
        key = tuple(str(row[c] if c < len(row) else "").strip() for c in key_cols)
        if key in existing_keys:
            r = existing_keys[key]
            for idx, val in enumerate(row, start=1):
                ws.cell(row=r, column=idx, value=val)
            updated += 1
        else:
            ws.append(row)
            existing_keys[key] = ws.max_row
            added += 1
    style_sheet(ws, SHEETS_SPEC[sheet_name])
    print(f"[{sheet_name}] added={added}, updated={updated}, total={ws.max_row - 1}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--init", action="store_true", help="Initialize or reset workbook with T0 baseline")
    parser.add_argument("--add-json", help="JSON file with optional keys: shops, logs, pool, today")
    parser.add_argument("--check-stale", action="store_true", help="Check and flag shops inactive >= 30 days")
    args = parser.parse_args()

    if args.init or not os.path.exists(XLSX_PATH):
        init_workbook(XLSX_PATH)

    wb = load_workbook(XLSX_PATH)
    today_str = None
    if args.add_json:
        with open(args.add_json, "r", encoding="utf-8") as fp:
            payload = json.load(fp)
        today_str = payload.get("today")
        if payload.get("shops"):
            upsert_rows(wb, "竞店监控名单", payload["shops"], key_cols=[1])
        if payload.get("logs"):
            upsert_rows(wb, "每日动作与上新追踪", payload["logs"], key_cols=[0, 1, 2, 4])
            # Auto-update 最近巡检日 & 最后变动日期 for shops with logs today
            ws_s = wb["竞店监控名单"]
            shop_latest = {}
            for row in payload["logs"]:
                d, sname = str(row[0]), str(row[1])
                shop_latest[sname] = max(shop_latest.get(sname, ""), d)
            for r in range(2, ws_s.max_row + 1):
                sname = str(ws_s.cell(row=r, column=2).value or "").strip()
                if sname in shop_latest:
                    ws_s.cell(row=r, column=11, value=shop_latest[sname])
                    ws_s.cell(row=r, column=12, value=shop_latest[sname])
        if payload.get("pool"):
            upsert_rows(wb, "竞店爆款截流池", payload["pool"], key_cols=[1, 3])

    stale_info = refresh_stale_days(wb, today_str)
    style_sheet(wb["竞店监控名单"], SHEETS_SPEC["竞店监控名单"])
    wb.save(XLSX_PATH)
    if args.check_stale or stale_info["warn_14d"] or stale_info["stale_30d"]:
        print(f"Warn (>={STALE_WARN_DAYS}d -> 降频观察): {stale_info['warn_14d']}")
        print(f"Stale (>={STALE_DAYS}d -> 待移出): {stale_info['stale_30d']}")


if __name__ == "__main__":
    main()
