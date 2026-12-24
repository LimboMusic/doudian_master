"""Automatically generate a standalone interactive HTML daily report from CSV files.

Usage:
    python tools/daily-report/generate_html_report.py --date 2026-11-29
    python tools/daily-report/generate_html_report.py                 # uses latest date in daily_summary.csv
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = ROOT_DIR / "data"
REPORTS_DIR = DATA_DIR / "reports"
DB_PATH = DATA_DIR / "ops_data.db"
RULES_PATH = ROOT_DIR / "config" / "shop-rules.json"


def _to_float(val: str | None, default: float = 0.0) -> float:
    s = (val or "").strip().replace("¥", "").replace("%", "").replace(",", "").replace("+", "")
    if not s or s in ("—", "-", "未采购"):
        return default
    try:
        return float(s)
    except ValueError:
        return default


def _to_opt_float(val: str | None) -> float | None:
    s = (val or "").strip().replace("¥", "").replace("%", "").replace(",", "").replace("+", "")
    if not s or s in ("—", "-", "未采购"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _to_int(val: str | None, default: int = 0) -> int:
    s = (val or "").strip().replace(",", "")
    if not s or s in ("—", "-"):
        return default
    if s.endswith("万"):
        try:
            return int(round(float(s[:-1]) * 10000))
        except ValueError:
            return default
    try:
        return int(round(float(s)))
    except ValueError:
        return default


def load_watched_products() -> dict[str, dict[str, str]]:
    if not RULES_PATH.exists():
        return {}
    try:
        data = json.loads(RULES_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}
    result: dict[str, dict[str, str]] = {}
    for item in data.get("watched_products") or []:
        pid = str(item.get("product_id") or "").strip()
        if pid:
            result[pid] = {
                "alias": str(item.get("alias") or ""),
                "role": str(item.get("role") or ""),
            }
    return result


def _parse_series_str(raw: str, target_date: str) -> list[dict[str, Any]]:
    s = (raw or "").strip()
    if not s:
        return []
    parts = [p.strip() for p in s.replace(";", ",").replace("，", ",").split(",") if p.strip()]
    series: list[dict[str, Any]] = []
    if all(":" in p for p in parts):
        for p in parts:
            d, v = p.split(":", 1)
            series.append({"date": d.strip(), "exposure": _to_int(v, 0)})
        return series
    try:
        end_dt = datetime.strptime(target_date, "%Y-%m-%d")
    except ValueError:
        end_dt = None
    n = len(parts)
    for idx, p in enumerate(parts):
        if end_dt:
            d_label = (end_dt - timedelta(days=n - 1 - idx)).strftime("%m-%d")
        else:
            d_label = f"D-{n - 1 - idx}"
        series.append({"date": d_label, "exposure": _to_int(p, 0)})
    return series


def load_exposure_history(db_path: Path, target_date: str, window_days: int = 7) -> dict[str, list[dict[str, Any]]]:
    if not db_path.exists():
        return {}
    try:
        end_dt = datetime.strptime(target_date, "%Y-%m-%d")
        start_date = (end_dt - timedelta(days=max(window_days - 1, 1))).strftime("%Y-%m-%d")
    except ValueError:
        start_date = "0000-00-00"
    history: dict[str, list[dict[str, Any]]] = {}
    try:
        conn = sqlite3.connect(db_path)
        conn.row_factory = sqlite3.Row
        has_tbl = conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='product_daily_exposure'"
        ).fetchone()
        if not has_tbl:
            conn.close()
            return {}
        rows = conn.execute(
            """
            SELECT product_id, date, exposure
            FROM product_daily_exposure
            WHERE date >= ? AND date <= ?
            ORDER BY date ASC
            """,
            (start_date, target_date),
        ).fetchall()
        conn.close()
        for r in rows:
            pid = str(r["product_id"])
            history.setdefault(pid, []).append(
                {"date": str(r["date"])[5:], "exposure": int(r["exposure"] or 0)}
            )
    except Exception:
        return {}
    return history


def load_product_exposure(
    exposure_csv: Path,
    db_path: Path,
    target_date: str,
    watched_map: dict[str, dict[str, str]] | None = None,
) -> list[dict[str, Any]]:
    if not exposure_csv.exists():
        return []
    watched_map = watched_map or {}
    db_history = load_exposure_history(db_path, target_date, window_days=7)
    short_today = target_date[5:] if len(target_date) >= 10 else target_date
    merged: dict[str, dict[str, Any]] = {}

    with exposure_csv.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            pid = (row.get("商品ID") or "").strip()
            name = (row.get("商品名称") or "").strip()
            if not pid and not name:
                continue
            key = pid or name
            raw_cat = (row.get("榜单类型") or "").strip().lower()
            if raw_cat in ("新品", "new", "new_product"):
                cat = "new_product"
            elif raw_cat in ("新品&top10", "both", "top10+新品", "新品+top10"):
                cat = "both"
            else:
                cat = "top10"

            if key in merged:
                if merged[key]["cat"] != cat:
                    merged[key]["cat"] = "both"
                if not merged[key]["listedDate"] and (row.get("上架/创建日期") or "").strip():
                    merged[key]["listedDate"] = (row.get("上架/创建日期") or "").strip()
                continue

            exp_val = _to_int(row.get("当日曝光人数"), 0)
            dod = _to_opt_float(row.get("较前1日环比(%)"))
            exp_7d = _to_int(row.get("近7天曝光人数"), 0)
            clicks = _to_int(row.get("当日点击人数"), 0)
            ctr = _to_opt_float(row.get("点击率(%)"))
            if ctr is None and exp_val > 0 and clicks > 0:
                ctr = round(clicks / exp_val * 100.0, 2)
            orders = _to_int(row.get("成交单数"), 0)
            gmv = _to_float(row.get("成交金额(元)"), 0.0)
            note = (row.get("趋势判断/备注") or "").strip()

            hist = list(db_history.get(key, []))
            csv_series = _parse_series_str(row.get("近7日曝光序列") or "", target_date)
            if len(csv_series) > len(hist):
                hist = csv_series
            if not hist:
                hist = [{"date": short_today, "exposure": exp_val}]
            elif hist[-1]["date"] != short_today:
                hist.append({"date": short_today, "exposure": exp_val})
            else:
                hist[-1]["exposure"] = exp_val

            watch_info = watched_map.get(pid, {})
            merged[key] = {
                "id": pid,
                "name": name or pid,
                "cat": cat,
                "listedDate": (row.get("上架/创建日期") or "").strip(),
                "exposure": exp_val,
                "dod": round(dod, 2) if dod is not None else None,
                "exposure7d": exp_7d if exp_7d > 0 else None,
                "clicks": clicks,
                "ctr": round(ctr, 2) if ctr is not None else None,
                "orders": orders,
                "gmv": round(gmv, 2),
                "note": note,
                "role": watch_info.get("role", ""),
                "history": hist[-7:],
            }
    return list(merged.values())


def load_summary(summary_csv: Path, target_date: str | None) -> dict[str, str]:
    if not summary_csv.exists():
        raise FileNotFoundError(f"Missing summary CSV: {summary_csv}")
    with summary_csv.open("r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise ValueError(f"Summary CSV is empty: {summary_csv}")
    if target_date:
        for row in reversed(rows):
            if (row.get("日期") or "").strip() == target_date:
                return row
        raise ValueError(f"Date {target_date} not found in {summary_csv}")
    return rows[-1]


def load_orders(orders_csv: Path) -> list[dict[str, Any]]:
    if not orders_csv.exists():
        return []
    orders: list[dict[str, Any]] = []
    with orders_csv.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            order_id = (row.get("订单号") or "").strip()
            raw_time = (row.get("下单时间") or "").strip()
            short_time = raw_time.split(" ")[-1] if " " in raw_time else raw_time
            status = (row.get("订单状态") or "").strip()
            cat_label = (row.get("统计分类") or "").strip()
            cat = "valid" if cat_label == "有效" else "refund"
            name = (row.get("商品名称") or "").strip()
            spec = (row.get("规格") or "").strip()
            sku = f"{name} {spec}".strip() if spec and spec not in name else (name or spec or "未命名商品")
            qty = _to_int(row.get("数量", "1"), 1)
            sales = _to_float(row.get("实付金额(小店实收)", "0"))
            cost = _to_float(row.get("采购成本(采购实付)", "0"))
            ins = _to_float(row.get("运费险", "0"))
            profit = _to_float(row.get("利润", str(round(sales - cost, 2))))
            margin = _to_float(row.get("利润率", "0"))
            if margin == 0.0 and sales > 0:
                margin = round(profit / sales * 100.0, 2)
            supplier = (row.get("供应商") or "").strip() or "—"
            note = (row.get("备注") or "").strip()
            orders.append(
                {
                    "id": order_id,
                    "time": short_time,
                    "status": status,
                    "cat": cat,
                    "sku": sku,
                    "qty": qty,
                    "sales": round(sales, 2),
                    "cost": round(cost, 2),
                    "ins": round(ins, 2),
                    "profit": round(profit, 2),
                    "margin": round(margin, 2),
                    "supplier": supplier,
                    "note": note,
                }
            )
    return orders


def build_html(
    summary: dict[str, str],
    orders: list[dict[str, Any]],
    shop_name: str = "抱抱玩具屋",
    exposures: list[dict[str, Any]] | None = None,
) -> str:
    exposures = exposures or []
    date_str = (summary.get("日期") or "").strip()
    short_date = date_str[5:] if len(date_str) >= 10 else date_str
    year_str = date_str[:4] if len(date_str) >= 4 else ""
    exp_score = (summary.get("体验分") or "—").strip()
    exposure = (summary.get("曝光(商品曝光人数)") or "—").strip()
    clicks = (summary.get("点击(商品点击人数)") or "—").strip()
    total_orders = _to_int(summary.get("成交(总单数)", str(len(orders))), len(orders))
    valid_orders = [o for o in orders if o["cat"] == "valid"]
    refund_orders = [o for o in orders if o["cat"] != "valid"]

    valid_count = len(valid_orders) if orders else _to_int(summary.get("有效单数", "0"))
    refund_count = len(refund_orders) if orders else _to_int(summary.get("退款/取消单数", "0"))

    valid_sales = round(sum(o["sales"] for o in valid_orders), 2) if orders else _to_float(summary.get("实付金额(元)", "0"))
    valid_cost = round(sum(o["cost"] for o in valid_orders), 2) if orders else _to_float(summary.get("采购成本(元)", "0"))
    valid_profit = round(sum(o["profit"] for o in valid_orders), 2) if orders else _to_float(summary.get("毛利-有效单(元)", "0"))
    valid_margin = round(valid_profit / valid_sales * 100.0, 2) if valid_sales > 0 else 0.0

    all_sales = round(sum(o["sales"] for o in orders), 2) if orders else valid_sales
    all_cost = round(sum(o["cost"] for o in orders), 2) if orders else valid_cost
    all_profit = round(sum(o["profit"] for o in orders), 2) if orders else _to_float(summary.get("全店净利-含未退采购(元)", str(valid_profit)))
    all_margin = round(all_profit / all_sales * 100.0, 2) if all_sales > 0 else 0.0

    unrecovered_loss = round(sum(-o["profit"] for o in refund_orders if o["profit"] < 0), 2)
    valid_loss_orders = [o for o in valid_orders if o["profit"] < 0]
    refund_loss_orders = [o for o in refund_orders if o["profit"] < 0]
    loss_count = len(valid_loss_orders) + len(refund_loss_orders)

    # Top SKU for price sensitivity slider
    sku_counts: dict[str, int] = {}
    for o in valid_orders:
        sku_counts[o["sku"]] = sku_counts.get(o["sku"], 0) + 1
    top_sku, top_sku_count = ("主力商品", valid_count)
    if sku_counts:
        top_sku, top_sku_count = max(sku_counts.items(), key=lambda kv: kv[1])

    alerts_html_parts: list[str] = []
    if refund_loss_orders:
        items = "；".join(
            f"订单 <code>{html.escape(o['id'])}</code>（{html.escape(o['sku'])}，未退采购 <b>¥{abs(o['profit']):.2f}</b>，{html.escape(o['supplier'])}）"
            for o in refund_loss_orders
        )
        alerts_html_parts.append(
            f"""<div class="card alert-err">
        <strong class="red">⚠ 需追回退款单采购款（-¥{unrecovered_loss:.2f}）</strong>
        <div class="sub" style="margin-top:6px;line-height:1.6">{items}。计入后全店净利为 <strong class="red">¥{all_profit:.2f}</strong>。</div>
      </div>"""
        )
    if valid_loss_orders:
        items = "；".join(
            f"订单 <code>{html.escape(o['id'])}</code>（{html.escape(o['sku'])} × {o['qty']}，实收 ¥{o['sales']:.2f} / 采购 ¥{o['cost']:.2f}，亏 <b>¥{abs(o['profit']):.2f}</b>）"
            for o in valid_loss_orders
        )
        alerts_html_parts.append(
            f"""<div class="card alert-warn">
        <strong class="amber">⚠ 有效单亏损预警（{len(valid_loss_orders)} 笔）</strong>
        <div class="sub" style="margin-top:6px;line-height:1.6">{items}。</div>
      </div>"""
        )
    if not alerts_html_parts and summary.get("备注"):
        alerts_html_parts.append(
            f"""<div class="card">
        <strong>📌 当日备注</strong>
        <div class="sub" style="margin-top:6px;line-height:1.6">{html.escape(summary['备注'])}</div>
      </div>"""
        )

    alerts_section = f'<div class="alerts">{"".join(alerts_html_parts)}</div>' if alerts_html_parts else ""
    orders_json = json.dumps(orders, ensure_ascii=False)
    exposures_json = json.dumps(exposures, ensure_ascii=False)
    has_exposures = len(exposures) > 0
    exposure_section = (
        """
    <div id="exposureWrap" style="display:flex;flex-direction:column;gap:16px">
      <div class="card" style="padding:0;overflow:hidden">
        <div class="toolbar">
          <div>
            <strong>🔥 店铺曝光 Top 10 商品与趋势</strong>
            <span class="sub" style="margin-left:8px">按当日商品曝光人数降序 · 含较前1日环比与近7日趋势</span>
          </div>
          <span id="topExpMeta" class="sub"></span>
        </div>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th class="center">排名</th>
                <th>商品名称 / 标签</th>
                <th class="num">当日曝光人数</th>
                <th class="num">较前1日环比</th>
                <th class="center">近7日曝光趋势</th>
                <th class="num">点击 / CTR</th>
                <th class="center">成交单数</th>
                <th>趋势备注</th>
              </tr>
            </thead>
            <tbody id="tbTopExp"></tbody>
          </table>
        </div>
      </div>

      <div class="card" style="padding:0;overflow:hidden">
        <div class="toolbar">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px">
            <strong>🌱 近期新品曝光追踪（近 7 天新上）</strong>
            <div class="filters">
              <button class="fbtn active" data-nf="all" onclick="setNewFilter('all')">全部新品</button>
              <button class="fbtn" data-nf="exposed" onclick="setNewFilter('exposed')">有曝光</button>
              <button class="fbtn" data-nf="rising" onclick="setNewFilter('rising')">上升趋势</button>
              <button class="fbtn" data-nf="zero" onclick="setNewFilter('zero')">零曝光预警</button>
            </div>
          </div>
          <span id="newExpMeta" class="sub"></span>
        </div>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>上架/创建日期</th>
                <th>商品名称 / ID</th>
                <th class="num">当日曝光人数</th>
                <th class="num">较前1日环比</th>
                <th class="center">近7日曝光趋势</th>
                <th class="num">点击 / CTR</th>
                <th class="center">成交单数</th>
                <th>趋势判断</th>
              </tr>
            </thead>
            <tbody id="tbNewExp"></tbody>
          </table>
        </div>
      </div>
    </div>
    """
        if has_exposures
        else ""
    )
    meta_json = json.dumps(
        {
            "date": date_str,
            "totalOrders": total_orders,
            "validCount": valid_count,
            "refundCount": refund_count,
            "validSales": valid_sales,
            "validCost": valid_cost,
            "validProfit": valid_profit,
            "validMargin": valid_margin,
            "allSales": all_sales,
            "allCost": all_cost,
            "allProfit": all_profit,
            "allMargin": all_margin,
            "unrecoveredLoss": unrecovered_loss,
            "topSku": top_sku,
            "topSkuCount": top_sku_count,
        },
        ensure_ascii=False,
    )

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html.escape(shop_name)} · 抖店运营与妙手利润日报 ({html.escape(date_str)})</title>
  <style>
    :root {{
      --bg: #f8fafc; --card: #ffffff; --sidebar: #f1f5f9; --border: #e2e8f0;
      --fg: #0f172a; --muted: #64748b; --primary: #2563eb; --primary-fg: #ffffff;
      --success: #16a34a; --warning: #d97706; --error: #dc2626;
      --chart1: #2563eb; --chart2: #0ea5e9; --chart3: #10b981; --chart4: #8b5cf6;
    }}
    @media (prefers-color-scheme: dark) {{
      :root {{
        --bg: #0b1120; --card: #111827; --sidebar: #1e293b; --border: #334155;
        --fg: #f8fafc; --muted: #94a3b8; --primary: #3b82f6; --primary-fg: #ffffff;
        --success: #22c55e; --warning: #f59e0b; --error: #f87171;
        --chart1: #3b82f6; --chart2: #38bdf8; --chart3: #34d399; --chart4: #a78bfa;
      }}
    }}
    * {{ box-sizing: border-box; }}
    body {{ margin: 0; padding: 20px; background: var(--bg); color: var(--fg); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; font-size: 13px; }}
    .wrap {{ max-width: 1280px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }}
    .header {{ display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--border); }}
    .header h1 {{ margin: 0; font-size: 20px; }}
    .sub {{ color: var(--muted); font-size: 12px; margin-top: 4px; }}
    .seg {{ display: inline-flex; background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 4px; gap: 4px; }}
    .seg button {{ border: 0; background: transparent; color: var(--muted); padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 600; }}
    .seg button.active {{ background: var(--primary); color: var(--primary-fg); }}
    .kpis {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 10px; }}
    .card {{ background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px; }}
    .kpi-label {{ font-size: 12px; color: var(--muted); }}
    .kpi-val {{ font-size: 20px; font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; margin-top: 4px; }}
    .kpi-sub {{ font-size: 12px; color: var(--muted); margin-top: 4px; }}
    .green {{ color: var(--success); }} .red {{ color: var(--error); }} .amber {{ color: var(--warning); }}
    .alerts {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 12px; }}
    .alert-err {{ border-color: var(--error); }} .alert-warn {{ border-color: var(--warning); }}
    .grid2 {{ display: grid; grid-template-columns: 2fr 1fr; gap: 14px; }}
    @media (max-width: 900px) {{ .grid2 {{ grid-template-columns: 1fr; }} }}
    .sku-item {{ padding: 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); cursor: pointer; margin-top: 8px; }}
    .sku-item:hover {{ border-color: var(--primary); }}
    .bar-bg {{ height: 8px; border-radius: 999px; background: var(--sidebar); overflow: hidden; margin-top: 6px; }}
    .bar-fg {{ height: 100%; border-radius: 999px; }}
    .toolbar {{ display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; padding: 14px; border-bottom: 1px solid var(--border); }}
    .filters {{ display: flex; flex-wrap: wrap; gap: 6px; }}
    .fbtn {{ padding: 5px 12px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg); color: var(--muted); cursor: pointer; font-size: 12px; }}
    .fbtn.active {{ background: var(--primary); color: var(--primary-fg); border-color: var(--primary); }}
    input[type="text"] {{ padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); font-size: 12px; width: 220px; }}
    .btn {{ padding: 6px 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--sidebar); color: var(--fg); cursor: pointer; font-size: 12px; font-weight: 600; }}
    .tbl-wrap {{ overflow-x: auto; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 12px; }}
    th, td {{ padding: 9px 10px; border-bottom: 1px solid var(--border); white-space: nowrap; text-align: left; }}
    th {{ background: var(--sidebar); color: var(--muted); font-weight: 600; cursor: pointer; }}
    tr:hover td {{ background: var(--sidebar); }}
    .num {{ text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }}
    .center {{ text-align: center; }}
    tfoot td {{ background: var(--sidebar); font-weight: 700; }}
    .badge {{ display: inline-block; padding: 2px 6px; border-radius: 999px; font-size: 11px; font-weight: 600; margin-left: 4px; vertical-align: middle; }}
    .b-new {{ background: #dcfce7; color: #15803d; }}
    .b-main {{ background: #dbeafe; color: #1d4ed8; }}
    .b-warn {{ background: #fee2e2; color: #b91c1c; }}
    .spark {{ display: inline-flex; align-items: center; gap: 6px; }}
    .prod-title {{ max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-block; vertical-align: middle; }}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="header">
      <div>
        <h1>{html.escape(shop_name)} · 抖店运营与妙手利润日报（{html.escape(date_str)}）</h1>
        <div class="sub">自动生成自 doudian_monitor · 抖店体验分 · 抖音电商罗盘 · 妙手订单利润统计</div>
      </div>
      <div class="seg">
        <button id="mValid" class="active" onclick="setMode('valid')">有效单口径 ({valid_count}单)</button>
        <button id="mAll" onclick="setMode('all')">含售后全量 ({total_orders}单)</button>
      </div>
    </div>

    <div class="kpis">
      <div class="card"><div class="kpi-label">1. 日期</div><div class="kpi-val">{html.escape(short_date)}</div><div class="kpi-sub">{html.escape(year_str)} 年</div></div>
      <div class="card"><div class="kpi-label">2. 体验分</div><div class="kpi-val">{html.escape(exp_score)}</div><div class="kpi-sub">商家体验分</div></div>
      <div class="card"><div class="kpi-label">3. 曝光</div><div class="kpi-val">{html.escape(exposure)}</div><div class="kpi-sub">商品曝光人数</div></div>
      <div class="card"><div class="kpi-label">4. 点击</div><div class="kpi-val">{html.escape(clicks)}</div><div class="kpi-sub">商品点击人数</div></div>
      <div class="card"><div class="kpi-label">5. 成交</div><div id="kOrders" class="kpi-val">{valid_count} 单</div><div id="kOrdersSub" class="kpi-sub">总{total_orders} / 退{refund_count}</div></div>
      <div class="card"><div class="kpi-label">6. 实付金额</div><div id="kSales" class="kpi-val">¥{valid_sales:.2f}</div><div class="kpi-sub">小店实收</div></div>
      <div class="card"><div class="kpi-label">7. 采购成本</div><div id="kCost" class="kpi-val">¥{valid_cost:.2f}</div><div id="kCostSub" class="kpi-sub">采购实付</div></div>
      <div class="card"><div class="kpi-label">当日毛利</div><div id="kProfit" class="kpi-val {'green' if valid_profit >= 0 else 'red'}">¥{valid_profit:.2f}</div><div id="kMargin" class="kpi-sub">利润率 {valid_margin:.2f}%</div></div>
    </div>

    {alerts_section}

    <div class="grid2">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong>SKU 维度收入与利润分布（有效单）</strong>
          <span class="sub">点击可筛选下方明细</span>
        </div>
        <div id="skuChart"></div>
      </div>

      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong>利润敏感度试算</strong>
          <a href="javascript:resetSim()" style="color:var(--primary);font-size:12px">重置</a>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between"><span class="sub">{html.escape(top_sku)} 单价调整 ({top_sku_count}单)</span><strong id="sPriceV">+¥0.00</strong></div>
          <input id="sPrice" type="range" min="-2" max="5" step="0.5" value="0" oninput="updateSim()" style="width:100%" />
        </div>
        <div>
          <div style="display:flex;justify-content:space-between"><span class="sub">额外平台扣点/杂费</span><strong id="sFeeV">0.0%</strong></div>
          <input id="sFee" type="range" min="0" max="10" step="0.5" value="0" oninput="updateSim()" style="width:100%" />
        </div>
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input id="sLoss" type="checkbox" onchange="updateSim()" /> <span>扣除未追回采购损失 (¥{unrecovered_loss:.2f})</span>
        </label>
        <div style="border-top:1px solid var(--border);padding-top:10px;display:flex;justify-content:space-between;align-items:baseline">
          <span class="sub">模拟日净利</span>
          <div style="text-align:right">
            <div id="sRes" class="kpi-val {'green' if valid_profit >= 0 else 'red'}" style="margin:0">¥{valid_profit:.2f}</div>
            <div id="sMar" class="sub">利润率 {valid_margin:.2f}%</div>
          </div>
        </div>
      </div>
    </div>

    {exposure_section}

    <div class="card" style="padding:0;overflow:hidden">
      <div class="toolbar">
        <div class="filters">
          <button class="fbtn active" data-f="valid" onclick="setFilter('valid')">有效单 ({valid_count})</button>
          <button class="fbtn" data-f="all" onclick="setFilter('all')">全部 ({len(orders)})</button>
          <button class="fbtn" data-f="refund" onclick="setFilter('refund')">退款/取消 ({refund_count})</button>
          <button class="fbtn" data-f="loss" onclick="setFilter('loss')">亏损预警 ({loss_count})</button>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <input id="q" type="text" placeholder="搜索订单号 / 商品 / 供应商..." oninput="renderTable()" />
          <button class="btn" onclick="exportCSV()">导出当前 CSV</button>
        </div>
      </div>
      <div class="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th onclick="toggleSort('time')">时间 ⇅</th>
              <th>订单号</th>
              <th>状态</th>
              <th>商品与规格</th>
              <th class="center">件数</th>
              <th class="num" onclick="toggleSort('sales')">实付金额 ⇅</th>
              <th class="num" onclick="toggleSort('cost')">采购成本 ⇅</th>
              <th class="num">运费险</th>
              <th class="num" onclick="toggleSort('profit')">利润 ⇅</th>
              <th class="num" onclick="toggleSort('margin')">利润率 ⇅</th>
              <th>供应商 / 备注</th>
            </tr>
          </thead>
          <tbody id="tb"></tbody>
          <tfoot id="tf"></tfoot>
        </table>
      </div>
    </div>
  </div>

  <script>
    const META = {meta_json};
    const ORDERS = {orders_json};
    const EXPOSURES = {exposures_json};
    let curF = 'valid', curNF = 'all', sortKey = 'time', sortAsc = true;
    const fmt = n => (n < 0 ? '-¥' : '¥') + Math.abs(n).toFixed(2);
    const fmtNum = n => Number(n || 0).toLocaleString('zh-CN');
    const esc = s => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

    function fmtDod(v) {{
      if (v === null || v === undefined || Number.isNaN(v)) return '<span style="color:var(--muted)">—</span>';
      if (v > 0) return `<span class="green">↑ ${{v.toFixed(1)}}%</span>`;
      if (v < 0) return `<span class="red">↓ ${{Math.abs(v).toFixed(1)}}%</span>`;
      return `<span style="color:var(--muted)">0.0%</span>`;
    }}

    function renderSparkline(history, dod) {{
      const pts = (history || []).filter(p => p && p.exposure !== undefined);
      if (pts.length <= 1) {{
        const tag = dod === null || dod === undefined ? '首日建档' : (dod > 15 ? '单日拉升' : (dod < -15 ? '单日回落' : '相对平稳'));
        return `<span class="sub">${{tag}}（待累积多日）</span>`;
      }}
      const w = 96, h = 26, pad = 3;
      const vals = pts.map(p => p.exposure);
      const min = Math.min(...vals), max = Math.max(...vals);
      const span = max - min || 1;
      const coords = pts.map((p, i) => {{
        const x = pad + (i / (pts.length - 1)) * (w - pad * 2);
        const y = h - pad - ((p.exposure - min) / span) * (h - pad * 2);
        return `${{x.toFixed(1)}},${{y.toFixed(1)}}`;
      }});
      const delta = vals[vals.length - 1] - vals[0];
      const stroke = delta > 0 ? 'var(--success)' : (delta < 0 ? 'var(--error)' : 'var(--primary)');
      const tip = pts.map(p => `${{p.date}}: ${{fmtNum(p.exposure)}}`).join(' | ');
      const last = coords[coords.length - 1].split(',');
      return `<span class="spark" title="${{esc(tip)}}">
        <svg width="${{w}}" height="${{h}}" viewBox="0 0 ${{w}} ${{h}}">
          <polyline fill="none" stroke="${{stroke}}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${{coords.join(' ')}}" />
          <circle cx="${{last[0]}}" cy="${{last[1]}}" r="2.5" fill="${{stroke}}" />
        </svg>
        <span class="sub">${{pts.length}}日</span>
      </span>`;
    }}

    function renderBadges(item) {{
      let b = '';
      if (item.cat === 'new_product' || item.cat === 'both') b += '<span class="badge b-new">新品</span>';
      if (item.role && item.role.includes('主力')) b += '<span class="badge b-main">主力</span>';
      else if (item.role && item.role.includes('预警')) b += '<span class="badge b-warn">预警</span>';
      return b;
    }}

    function setNewFilter(f) {{
      curNF = f;
      document.querySelectorAll('[data-nf]').forEach(b => b.classList.toggle('active', b.dataset.nf === f));
      renderExposures();
    }}

    function renderExposures() {{
      if (!EXPOSURES.length) return;
      const tbTop = document.getElementById('tbTopExp');
      const tbNew = document.getElementById('tbNewExp');
      if (!tbTop || !tbNew) return;

      const topList = EXPOSURES
        .filter(x => x.cat === 'top10' || x.cat === 'both')
        .sort((a, b) => b.exposure - a.exposure)
        .slice(0, 10);
      const maxTop = Math.max(...topList.map(x => x.exposure), 1);
      const topSum = topList.reduce((s, x) => s + x.exposure, 0);
      document.getElementById('topExpMeta').textContent = `Top ${{topList.length}} 合计曝光 ${{fmtNum(topSum)}} 人`;

      tbTop.innerHTML = topList.length ? topList.map((x, idx) => `
        <tr>
          <td class="center"><strong>#${{idx + 1}}</strong></td>
          <td>
            <span class="prod-title" title="${{esc(x.name)}}">${{esc(x.name)}}</span>${{renderBadges(x)}}
            <div class="sub" style="font-family:monospace">ID: ${{esc(x.id || '—')}}</div>
          </td>
          <td class="num">
            <strong>${{fmtNum(x.exposure)}}</strong>
            <div class="bar-bg" style="width:90px;margin-left:auto"><div class="bar-fg" style="width:${{Math.max(4, Math.round(x.exposure / maxTop * 100))}}%;background:var(--chart1)"></div></div>
          </td>
          <td class="num">${{fmtDod(x.dod)}}</td>
          <td class="center">${{renderSparkline(x.history, x.dod)}}</td>
          <td class="num">${{fmtNum(x.clicks)}} <span class="sub">(${{x.ctr !== null ? x.ctr.toFixed(2) + '%' : '—'}})</span></td>
          <td class="center">${{x.orders}}</td>
          <td class="sub">${{esc(x.note || (x.exposure7d ? '近7日 ' + fmtNum(x.exposure7d) : '—'))}}</td>
        </tr>`).join('') : `<tr><td colspan="8" class="center sub" style="padding:18px">暂无店铺 Top 10 曝光数据</td></tr>`;

      const allNew = EXPOSURES.filter(x => x.cat === 'new_product' || x.cat === 'both');
      const exposedNew = allNew.filter(x => x.exposure > 0);
      const risingNew = allNew.filter(x => (x.dod !== null && x.dod > 0) || (x.history && x.history.length >= 2 && x.history[x.history.length - 1].exposure > x.history[0].exposure));
      const newSum = allNew.reduce((s, x) => s + x.exposure, 0);
      document.getElementById('newExpMeta').textContent = `共 ${{allNew.length}} 款新品 · 有曝光 ${{exposedNew.length}} 款 · 上升 ${{risingNew.length}} 款 · 合计曝光 ${{fmtNum(newSum)}}`;

      const filteredNew = allNew.filter(x => {{
        if (curNF === 'exposed') return x.exposure > 0;
        if (curNF === 'zero') return x.exposure <= 0;
        if (curNF === 'rising') return (x.dod !== null && x.dod > 0) || (x.history && x.history.length >= 2 && x.history[x.history.length - 1].exposure > x.history[0].exposure);
        return true;
      }}).sort((a, b) => b.exposure - a.exposure);

      tbNew.innerHTML = filteredNew.length ? filteredNew.map(x => `
        <tr>
          <td style="font-family:monospace">${{esc(x.listedDate || '—')}}</td>
          <td>
            <span class="prod-title" title="${{esc(x.name)}}">${{esc(x.name)}}</span>${{x.cat === 'both' ? '<span class="badge b-main">进Top10</span>' : ''}}
            <div class="sub" style="font-family:monospace">ID: ${{esc(x.id || '—')}}</div>
          </td>
          <td class="num"><strong class="${{x.exposure === 0 ? 'amber' : ''}}">${{fmtNum(x.exposure)}}</strong></td>
          <td class="num">${{fmtDod(x.dod)}}</td>
          <td class="center">${{renderSparkline(x.history, x.dod)}}</td>
          <td class="num">${{fmtNum(x.clicks)}} <span class="sub">(${{x.ctr !== null ? x.ctr.toFixed(2) + '%' : '—'}})</span></td>
          <td class="center">${{x.orders}}</td>
          <td class="sub">${{esc(x.note || (x.exposure === 0 ? '⚠ 零曝光待排查' : '—'))}}</td>
        </tr>`).join('') : `<tr><td colspan="8" class="center sub" style="padding:18px">当前筛选下无新品记录</td></tr>`;
    }}

    function setMode(m) {{
      mValid.className = m === 'valid' ? 'active' : '';
      mAll.className = m === 'all' ? 'active' : '';
      if (m === 'valid') {{
        kOrders.textContent = META.validCount + ' 单';
        kOrdersSub.textContent = `总${{META.totalOrders}} / 退${{META.refundCount}}`;
        kSales.textContent = fmt(META.validSales);
        kCost.textContent = fmt(META.validCost);
        kCostSub.textContent = '剔除售后采购';
        kProfit.textContent = fmt(META.validProfit);
        kProfit.className = 'kpi-val ' + (META.validProfit >= 0 ? 'green' : 'red');
        kMargin.textContent = `利润率 ${{META.validMargin.toFixed(2)}}%`;
        setFilter('valid');
      }} else {{
        kOrders.textContent = META.totalOrders + ' 单';
        kOrdersSub.textContent = `有效${{META.validCount}} + 售后${{META.refundCount}}`;
        kSales.textContent = fmt(META.allSales);
        kCost.textContent = fmt(META.allCost);
        kCostSub.textContent = META.unrecoveredLoss > 0 ? `含未退采购 ¥${{META.unrecoveredLoss.toFixed(2)}}` : '全部采购实付';
        kProfit.textContent = fmt(META.allProfit);
        kProfit.className = 'kpi-val ' + (META.allProfit < 0 ? 'red' : (META.allProfit < META.validProfit ? 'amber' : 'green'));
        kMargin.textContent = `利润率 ${{META.allMargin.toFixed(2)}}%`;
        setFilter('all');
      }}
    }}

    function setFilter(f) {{
      curF = f;
      document.querySelectorAll('.fbtn').forEach(b => b.classList.toggle('active', b.dataset.f === f));
      renderTable();
    }}
    function toggleSort(k) {{ if (sortKey === k) sortAsc = !sortAsc; else {{ sortKey = k; sortAsc = k === 'time'; }} renderTable(); }}
    function getRows() {{
      const kw = q.value.trim().toLowerCase();
      return ORDERS.filter(o => {{
        if (curF === 'valid' && o.cat !== 'valid') return false;
        if (curF === 'refund' && o.cat !== 'refund') return false;
        if (curF === 'loss' && o.profit >= 0) return false;
        if (kw && !`${{o.id}} ${{o.sku}} ${{o.supplier}} ${{o.status}} ${{o.note}}`.toLowerCase().includes(kw)) return false;
        return true;
      }}).sort((a, b) => a[sortKey] < b[sortKey] ? (sortAsc ? -1 : 1) : (a[sortKey] > b[sortKey] ? (sortAsc ? 1 : -1) : 0));
    }}
    function renderSKU() {{
      const map = {{}};
      ORDERS.filter(o => o.cat === 'valid').forEach(o => {{
        if (!map[o.sku]) map[o.sku] = {{ sku: o.sku, c: 0, q: 0, s: 0, p: 0 }};
        map[o.sku].c++; map[o.sku].q += o.qty; map[o.sku].s += o.sales; map[o.sku].p += o.profit;
      }});
      const list = Object.values(map).sort((a, b) => b.s - a.s);
      const max = Math.max(...list.map(x => x.s), 1);
      const cols = ['var(--chart1)', 'var(--chart2)', 'var(--chart3)', 'var(--chart4)'];
      skuChart.innerHTML = list.length ? list.map((x, i) => `
        <div class="sku-item" onclick="q.value=q.value==='${{x.sku.replace(/'/g, "\\\\'")}}'?'':'${{x.sku.replace(/'/g, "\\\\'")}}';renderTable();">
          <div style="display:flex;justify-content:space-between;gap:8px">
            <strong>${{x.sku}} <span class="sub">(${{x.c}}单/${{x.q}}件)</span></strong>
            <span style="font-family:monospace">实收 <b>${{fmt(x.s)}}</b> · 利润 <b class="${{x.p>=0?'green':'red'}}">${{fmt(x.p)}}</b> (${{(x.s>0?x.p/x.s*100:0).toFixed(2)}}%)</span>
          </div>
          <div class="bar-bg"><div class="bar-fg" style="width:${{Math.max(6,Math.round(x.s/max*100))}}%;background:${{cols[i%4]}}"></div></div>
        </div>`).join('') : '<div class="sub" style="padding:12px 0">暂无有效订单</div>';
    }}
    function updateSim() {{
      const d = parseFloat(sPrice.value), f = parseFloat(sFee.value), loss = sLoss.checked;
      sPriceV.textContent = (d >= 0 ? '+¥' : '-¥') + Math.abs(d).toFixed(2);
      sFeeV.textContent = f.toFixed(1) + '%';
      const ns = META.validSales + META.topSkuCount * d;
      const np = META.validProfit + META.topSkuCount * d - ns * (f / 100) - (loss ? META.unrecoveredLoss : 0);
      sRes.textContent = fmt(np); sRes.className = 'kpi-val ' + (np >= 0 ? 'green' : 'red');
      sMar.textContent = `模拟实收 ${{fmt(ns)}} · 利润率 ${{(ns > 0 ? np / ns * 100 : 0).toFixed(2)}}%`;
    }}
    function resetSim() {{ sPrice.value = 0; sFee.value = 0; sLoss.checked = false; updateSim(); }}
    function renderTable() {{
      const rows = getRows();
      tb.innerHTML = rows.length ? rows.map(o => `
        <tr>
          <td style="font-family:monospace">${{o.time}}</td>
          <td style="font-family:monospace;color:var(--muted)">${{o.id}}</td>
          <td>${{o.status}}</td>
          <td><strong>${{o.sku}}</strong></td>
          <td class="center">${{o.qty}}</td>
          <td class="num">${{fmt(o.sales)}}</td>
          <td class="num">${{fmt(o.cost)}}</td>
          <td class="num" style="color:var(--muted)">${{o.ins ? fmt(o.ins) : '—'}}</td>
          <td class="num ${{o.profit<0?'red':(o.profit>0?'green':'')}}"><strong>${{fmt(o.profit)}}</strong></td>
          <td class="num ${{o.profit<0?'red':(o.profit>0?'green':'')}}">${{o.sales > 0 ? o.margin.toFixed(2) + '%' : '—'}}</td>
          <td style="color:var(--muted)">${{o.supplier}}${{o.note ? ' · ' + o.note : ''}}</td>
        </tr>`).join('') : `<tr><td colspan="11" class="center" style="padding:24px;color:var(--muted)">无匹配订单</td></tr>`;
      const sq = rows.reduce((s, o) => s + o.qty, 0), ss = rows.reduce((s, o) => s + o.sales, 0),
            sc = rows.reduce((s, o) => s + o.cost, 0), si = rows.reduce((s, o) => s + o.ins, 0),
            sp = rows.reduce((s, o) => s + o.profit, 0);
      tf.innerHTML = rows.length ? `<tr>
        <td colspan="4">当前筛选合计（${{rows.length}} 笔）</td><td class="center">${{sq}}</td>
        <td class="num">${{fmt(ss)}}</td><td class="num">${{fmt(sc)}}</td><td class="num">${{fmt(si)}}</td>
        <td class="num ${{sp>=0?'green':'red'}}">${{fmt(sp)}}</td><td class="num">${{ss > 0 ? (sp / ss * 100).toFixed(2) + '%' : '—'}}</td><td></td>
      </tr>` : '';
    }}
    function exportCSV() {{
      const rows = getRows();
      const head = ['订单号','下单时间','状态','商品及规格','件数','实付金额','采购成本','运费险','利润','利润率','供应商','备注'];
      const lines = [head.join(',')].concat(rows.map(o => [`\\t${{o.id}}`,`${{META.date}} ${{o.time}}`,o.status,o.sku,o.qty,o.sales.toFixed(2),o.cost.toFixed(2),o.ins.toFixed(2),o.profit.toFixed(2),o.sales>0?o.margin.toFixed(2)+'%':'0%',o.supplier,o.note].map(v=>`"${{String(v).replace(/"/g,'""')}}"`).join(',')));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\\uFEFF' + lines.join('\\r\\n')], {{ type: 'text/csv;charset=utf-8;' }}));
      a.download = `${{META.date}}_抖店订单明细_${{curF}}.csv`; a.click();
    }}
    renderSKU(); renderExposures(); renderTable(); updateSim();
  </script>
</body>
</html>
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate interactive HTML daily report from CSVs")
    parser.add_argument("--date", default=None, help="Target date YYYY-MM-DD (default: latest in daily_summary.csv)")
    parser.add_argument("--shop", default="抱抱玩具屋", help="Shop name shown in dashboard header")
    parser.add_argument("--out", default=None, help="Optional custom HTML output path")
    args = parser.parse_args()

    summary = load_summary(REPORTS_DIR / "daily_summary.csv", args.date)
    date_str = (summary.get("日期") or "").strip()
    orders = load_orders(REPORTS_DIR / f"{date_str}_订单明细.csv")
    watched_map = load_watched_products()
    exposures = load_product_exposure(
        REPORTS_DIR / f"{date_str}_商品曝光.csv",
        DB_PATH,
        date_str,
        watched_map=watched_map,
    )

    html_doc = build_html(summary, orders, shop_name=args.shop, exposures=exposures)
    out_path = Path(args.out) if args.out else (REPORTS_DIR / f"{date_str}_日报.html")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html_doc, encoding="utf-8")
    print(f"HTML_REPORT_GENERATED: {out_path} ({len(orders)} orders, {len(exposures)} exposure rows)")


if __name__ == "__main__":
    main()
