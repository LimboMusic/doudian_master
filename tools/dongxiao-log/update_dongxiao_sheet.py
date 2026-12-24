#!/usr/bin/env python3
"""
抱抱玩具屋 - 动销记录表管理脚本
支持初始化工作簿、按抖店订单号幂等新增/更新记录、自动套用第8课模板三色配色与15天截止预警公式、输出统计摘要。
"""

import argparse
import datetime
import json
import os
import sys
from pathlib import Path

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

DEFAULT_XLSX = Path(r"d:\Desktop\FMajor\抖店\doudian_master\data\抱抱玩具屋_动销记录表.xlsx")
MAIN_SHEET = "动销记录表"
GUIDE_SHEET = "填写说明与SOP"

HEADERS = [
    "下单时间",
    "渠道",
    "联系人名称",
    "抖店订单号",
    "商品与规格",
    "实付金额",
    "物流状态",
    "物流签收时间",
    "15天截止日",
    "剩余天数",
    "跟进状态",
    "结算与备注",
]

COL_WIDTHS = {
    1: 18,  # 下单时间
    2: 10,  # 渠道
    3: 18,  # 联系人名称
    4: 24,  # 抖店订单号
    5: 32,  # 商品与规格
    6: 12,  # 实付金额
    7: 22,  # 物流状态
    8: 15,  # 物流签收时间
    9: 14,  # 15天截止日
    10: 12, # 剩余天数
    11: 16, # 跟进状态
    12: 38, # 结算与备注
}

# Colors matching Lesson 8 template conventions
FILL_HEADER = PatternFill("solid", fgColor="1F4E78")
FILL_WHITE = PatternFill(fill_type=None)
FILL_YELLOW = PatternFill("solid", fgColor="FFF2CC")   # 已提醒待反馈
FILL_GREEN = PatternFill("solid", fgColor="E2EFDA")    # 已完成
FILL_ALERT = PatternFill("solid", fgColor="FCE4D6")    # 已签收待跟进/临近超期
FILL_CLOSED = PatternFill("solid", fgColor="EDEDED")   # 已关闭/取消

FONT_HEADER = Font(name="微软雅黑", size=10, bold=True, color="FFFFFF")
FONT_BODY = Font(name="微软雅黑", size=10, color="1F2328")
FONT_BOLD = Font(name="微软雅黑", size=10, bold=True, color="1F2328")
FONT_ALERT = Font(name="微软雅黑", size=10, bold=True, color="C00000")

THIN_SIDE = Side(border_style="thin", color="D0D7DE")
BORDER_CELL = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=THIN_SIDE)


def parse_date_only(val):
    if val is None or str(val).strip() == "":
        return None
    if isinstance(val, datetime.datetime):
        return val.date()
    if isinstance(val, datetime.date):
        return val
    s = str(val).strip()
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y/%m/%d %H:%M"):
        try:
            return datetime.datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return s


def style_row(ws, row_idx):
    status = str(ws.cell(row_idx, 11).value or "").strip()
    logistics = str(ws.cell(row_idx, 7).value or "").strip()
    signed_val = ws.cell(row_idx, 8).value

    fill = FILL_WHITE
    if status in ("已完成", "Y", "已评价"):
        fill = FILL_GREEN
    elif status in ("已提醒待反馈", "已发提醒", "待反馈"):
        fill = FILL_YELLOW
    elif "关闭" in logistics or "取消" in logistics or "退款" in logistics:
        fill = FILL_CLOSED
    elif "签收" in logistics or signed_val not in (None, ""):
        fill = FILL_ALERT

    ws.row_dimensions[row_idx].height = 24
    for col_idx in range(1, len(HEADERS) + 1):
        cell = ws.cell(row_idx, col_idx)
        cell.border = BORDER_CELL
        cell.fill = fill
        cell.font = FONT_BODY
        if col_idx in (1, 2, 4, 7, 8, 9, 10, 11):
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        elif col_idx == 6:
            cell.alignment = Alignment(horizontal="right", vertical="center")
            cell.number_format = "¥#,##0.00"
        else:
            cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

        if col_idx == 4:
            cell.number_format = "@"
        elif col_idx in (8, 9):
            cell.number_format = "yyyy-mm-dd"
        elif col_idx == 10 and fill == FILL_ALERT:
            cell.font = FONT_ALERT


def init_workbook(xlsx_path: Path):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = MAIN_SHEET
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(HEADERS))}1"

    ws.row_dimensions[1].height = 28
    for idx, title in enumerate(HEADERS, start=1):
        c = ws.cell(1, idx, title)
        c.font = FONT_HEADER
        c.fill = FILL_HEADER
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = BORDER_CELL
        ws.column_dimensions[get_column_letter(idx)].width = COL_WIDTHS[idx]

    guide = wb.create_sheet(GUIDE_SHEET)
    guide.column_dimensions["A"].width = 22
    guide.column_dimensions["B"].width = 76

    guide_rows = [
        ("状态颜色规范（沿用第8课模板）", "说明"),
        ("空白（未跟进）", "刚下单或尚未签收、还未开始跟进整理的订单"),
        ("浅橙色（已签收待跟进）", "快递已签收但尚未提醒/未完成，需尽快联系对应飞书/微信联系人"),
        ("黄色（已提醒待反馈）", "已联系对应联系人发单提醒，等待对方完成反馈"),
        ("绿色（已完成）", "已完成全部动销闭环并在抖店后台核验通过"),
        ("灰色（已关闭/取消）", "订单已退款关闭，不计入有效动销"),
        ("", ""),
        ("日常操作步骤（SOP）", "执行要点"),
        ("1. 每日登记新单", "每天从飞书/微信收集当日动销订单，记录渠道、联系人名称、完整抖店订单号、商品与金额、差价备注"),
        ("2. 每日巡检物流（下单2~3天起）", "在抖店商家后台或妙手批量核对未闭环订单的物流状态；一旦签收，填入「物流签收时间」"),
        ("3. 盯紧 15 天时效红线", "表格自动计算「15天截止日」与「剩余天数」，签收后必须在 15 天内完成跟进闭环"),
        ("4. 核验与归档", "在抖店后台「评价明细」按订单号核验状态，确认完成后将「跟进状态」改为「已完成」（自动变绿）"),
    ]

    for r_idx, (k, v) in enumerate(guide_rows, start=1):
        c1 = guide.cell(r_idx, 1, k)
        c2 = guide.cell(r_idx, 2, v)
        guide.row_dimensions[r_idx].height = 24
        if r_idx in (1, 8):
            c1.font = FONT_HEADER
            c2.font = FONT_HEADER
            c1.fill = FILL_HEADER
            c2.fill = FILL_HEADER
        else:
            c1.font = FONT_BOLD if k else FONT_BODY
            c2.font = FONT_BODY
            if k.startswith("浅橙"):
                c1.fill = FILL_ALERT
            elif k.startswith("黄色"):
                c1.fill = FILL_YELLOW
            elif k.startswith("绿色"):
                c1.fill = FILL_GREEN
            elif k.startswith("灰色"):
                c1.fill = FILL_CLOSED
        if k or v:
            c1.border = BORDER_CELL
            c2.border = BORDER_CELL
            c1.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
            c2.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

    xlsx_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(xlsx_path)
    return wb


def load_or_init(xlsx_path: Path):
    if xlsx_path.exists():
        wb = openpyxl.load_workbook(xlsx_path)
        if MAIN_SHEET not in wb.sheetnames:
            wb = init_workbook(xlsx_path)
        return wb
    return init_workbook(xlsx_path)


def upsert_records(xlsx_path: Path, records: list[dict]):
    wb = load_or_init(xlsx_path)
    ws = wb[MAIN_SHEET]

    existing = {}
    for r in range(2, ws.max_row + 1):
        oid = str(ws.cell(r, 4).value or "").strip()
        if oid:
            existing[oid] = r

    added = 0
    updated = 0

    for rec in records:
        oid = str(rec.get("order_id", "")).strip()
        if not oid:
            continue

        if oid in existing:
            r = existing[oid]
            updated += 1
            # Only overwrite non-empty fields; preserve manual channel/contact/status if incoming is empty or placeholder
            if rec.get("order_time"):
                ws.cell(r, 1, str(rec["order_time"]).strip())
            cur_channel = str(ws.cell(r, 2).value or "").strip()
            new_channel = str(rec.get("channel") or "").strip()
            if new_channel and (not cur_channel or cur_channel == "待确认"):
                ws.cell(r, 2, new_channel)
            cur_contact = str(ws.cell(r, 3).value or "").strip()
            new_contact = str(rec.get("contact") or "").strip()
            if new_contact and (not cur_contact or cur_contact.startswith("待补充")):
                ws.cell(r, 3, new_contact)
            if rec.get("product"):
                ws.cell(r, 5, str(rec["product"]).strip())
            if rec.get("amount") not in (None, ""):
                ws.cell(r, 6, float(rec["amount"]))
            if rec.get("logistics_status"):
                ws.cell(r, 7, str(rec["logistics_status"]).strip())
            if rec.get("signed_date"):
                ws.cell(r, 8, parse_date_only(rec["signed_date"]))
            cur_follow = str(ws.cell(r, 11).value or "").strip()
            new_follow = str(rec.get("follow_status") or "").strip()
            if new_follow and cur_follow != "已完成":
                ws.cell(r, 11, new_follow)
            if rec.get("remark"):
                ws.cell(r, 12, str(rec["remark"]).strip())
        else:
            r = ws.max_row + 1
            added += 1
            existing[oid] = r
            ws.cell(r, 1, str(rec.get("order_time") or "").strip())
            ws.cell(r, 2, str(rec.get("channel") or "待确认").strip())
            ws.cell(r, 3, str(rec.get("contact") or "待补充（微信/飞书）").strip())
            c_oid = ws.cell(r, 4, oid)
            c_oid.number_format = "@"
            ws.cell(r, 5, str(rec.get("product") or "").strip())
            amt = rec.get("amount")
            ws.cell(r, 6, float(amt) if amt not in (None, "") else None)
            ws.cell(r, 7, str(rec.get("logistics_status") or "待发货").strip())
            ws.cell(r, 8, parse_date_only(rec.get("signed_date")))
            ws.cell(r, 11, str(rec.get("follow_status") or "未跟进").strip())
            ws.cell(r, 12, str(rec.get("remark") or "").strip())

        # Formulas for 15-day deadline and remaining days
        ws.cell(r, 9, f'=IF(H{r}="","",H{r}+15)')
        ws.cell(r, 10, f'=IF(K{r}="已完成","已闭环",IF(H{r}="","",I{r}-TODAY()))')
        style_row(ws, r)

    ws.auto_filter.ref = f"A1:{get_column_letter(len(HEADERS))}{max(ws.max_row, 1)}"
    wb.save(xlsx_path)
    return added, updated, ws.max_row - 1


def summarize(xlsx_path: Path):
    if not xlsx_path.exists():
        return {"exists": False, "total": 0}
    wb = openpyxl.load_workbook(xlsx_path, data_only=False)
    ws = wb[MAIN_SHEET]
    today = datetime.date.today()
    stats = {
        "exists": True,
        "file": str(xlsx_path),
        "total": 0,
        "completed": 0,
        "reminded": 0,
        "signed_pending": [],
        "in_transit": 0,
        "unshipped": 0,
        "closed": 0,
        "missing_contact": [],
        "unclosed_order_ids": [],
    }
    for r in range(2, ws.max_row + 1):
        oid = str(ws.cell(r, 4).value or "").strip()
        if not oid:
            continue
        stats["total"] += 1
        channel = str(ws.cell(r, 2).value or "").strip()
        contact = str(ws.cell(r, 3).value or "").strip()
        product = str(ws.cell(r, 5).value or "").strip()
        logistics = str(ws.cell(r, 7).value or "").strip()
        signed = parse_date_only(ws.cell(r, 8).value)
        follow = str(ws.cell(r, 11).value or "").strip()

        if channel == "待确认" or contact.startswith("待补充"):
            stats["missing_contact"].append({"order_id": oid, "product": product, "order_time": str(ws.cell(r, 1).value or "")})

        if follow == "已完成":
            stats["completed"] += 1
        elif "关闭" in logistics or "取消" in logistics or "退款" in logistics:
            stats["closed"] += 1
        else:
            stats["unclosed_order_ids"].append(oid)
            if signed or "签收" in logistics:
                days_left = None
                if isinstance(signed, datetime.date):
                    days_left = (signed + datetime.timedelta(days=15) - today).days
                if follow == "已提醒待反馈":
                    stats["reminded"] += 1
                stats["signed_pending"].append({
                    "order_id": oid,
                    "channel": channel,
                    "contact": contact,
                    "product": product,
                    "signed_date": str(signed) if signed else "",
                    "days_left": days_left,
                    "follow_status": follow,
                })
            elif "待发货" in logistics or "未发货" in logistics or "待揽收" in logistics:
                stats["unshipped"] += 1
            else:
                stats["in_transit"] += 1

    return stats


def main():
    parser = argparse.ArgumentParser(description="Manage 抱抱玩具屋 动销记录表.xlsx")
    parser.add_argument("--file", type=Path, default=DEFAULT_XLSX, help="Target xlsx path")
    parser.add_argument("--init", action="store_true", help="Initialize workbook if missing")
    parser.add_argument("--upsert-json", type=Path, help="JSON file containing list of order records to upsert")
    parser.add_argument("--summary", action="store_true", help="Print JSON summary of current workbook")
    args = parser.parse_args()

    if args.init:
        load_or_init(args.file)
        print(f"Initialized: {args.file}")

    if args.upsert_json:
        data = json.loads(args.upsert_json.read_text(encoding="utf-8"))
        if isinstance(data, dict) and "records" in data:
            data = data["records"]
        added, updated, total = upsert_records(args.file, data)
        print(f"Upsert complete: added={added}, updated={updated}, total_rows={total}")

    if args.summary or (not args.init and not args.upsert_json):
        print(json.dumps(summarize(args.file), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
