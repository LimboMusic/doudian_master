"""CLI helper for the Antigravity Skill to persist daily metrics and product exposure into SQLite."""

from __future__ import annotations

import argparse
import csv
import sqlite3
from datetime import datetime
from pathlib import Path


def _parse_int(val: str | None, default: int | None = 0) -> int | None:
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


def _parse_float(val: str | None, default: float | None = None) -> float | None:
    s = (val or "").strip().replace("¥", "").replace("%", "").replace(",", "").replace("+", "")
    if not s or s in ("—", "-"):
        return default
    try:
        return float(s)
    except ValueError:
        return default


def _ensure_exposure_table(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS product_daily_exposure (
            date TEXT NOT NULL,
            product_id TEXT NOT NULL,
            product_name TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'top10',
            listed_date TEXT DEFAULT '',
            exposure INTEGER DEFAULT 0,
            exposure_dod_pct REAL,
            exposure_7d INTEGER,
            clicks INTEGER DEFAULT 0,
            ctr REAL,
            orders INTEGER DEFAULT 0,
            gmv REAL DEFAULT 0,
            trend_note TEXT DEFAULT '',
            updated_at TEXT NOT NULL,
            PRIMARY KEY (date, product_id)
        );
        CREATE INDEX IF NOT EXISTS idx_pde_product_date
            ON product_daily_exposure(product_id, date);
        CREATE INDEX IF NOT EXISTS idx_pde_date
            ON product_daily_exposure(date);
        """
    )


def save_exposure_csv(conn: sqlite3.Connection, date_str: str, csv_path: Path) -> int:
    _ensure_exposure_table(conn)
    if not csv_path.exists():
        return 0
    now_iso = datetime.now().isoformat(timespec="seconds")
    merged: dict[str, dict] = {}
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            pid = (row.get("商品ID") or "").strip()
            pname = (row.get("商品名称") or "").strip()
            if not pid and not pname:
                continue
            key = pid or pname
            raw_cat = (row.get("榜单类型") or "").strip().lower()
            if raw_cat in ("新品", "new", "new_product"):
                cat = "new_product"
            elif raw_cat in ("新品&top10", "both", "top10+新品", "新品+top10"):
                cat = "both"
            else:
                cat = "top10"

            if key in merged:
                if merged[key]["category"] != cat:
                    merged[key]["category"] = "both"
                if not merged[key]["listed_date"] and (row.get("上架/创建日期") or "").strip():
                    merged[key]["listed_date"] = (row.get("上架/创建日期") or "").strip()
                continue

            merged[key] = {
                "product_id": pid or pname,
                "product_name": pname or pid,
                "category": cat,
                "listed_date": (row.get("上架/创建日期") or "").strip(),
                "exposure": _parse_int(row.get("当日曝光人数"), 0) or 0,
                "exposure_dod_pct": _parse_float(row.get("较前1日环比(%)"), None),
                "exposure_7d": _parse_int(row.get("近7天曝光人数"), None),
                "clicks": _parse_int(row.get("当日点击人数"), 0) or 0,
                "ctr": _parse_float(row.get("点击率(%)"), None),
                "orders": _parse_int(row.get("成交单数"), 0) or 0,
                "gmv": _parse_float(row.get("成交金额(元)"), 0.0) or 0.0,
                "trend_note": (row.get("趋势判断/备注") or "").strip(),
            }

    for rec in merged.values():
        conn.execute(
            """
            INSERT INTO product_daily_exposure (
                date, product_id, product_name, category, listed_date,
                exposure, exposure_dod_pct, exposure_7d, clicks, ctr,
                orders, gmv, trend_note, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(date, product_id) DO UPDATE SET
                product_name=excluded.product_name,
                category=excluded.category,
                listed_date=CASE WHEN excluded.listed_date != '' THEN excluded.listed_date ELSE product_daily_exposure.listed_date END,
                exposure=excluded.exposure,
                exposure_dod_pct=excluded.exposure_dod_pct,
                exposure_7d=COALESCE(excluded.exposure_7d, product_daily_exposure.exposure_7d),
                clicks=excluded.clicks,
                ctr=excluded.ctr,
                orders=excluded.orders,
                gmv=excluded.gmv,
                trend_note=excluded.trend_note,
                updated_at=excluded.updated_at
            """,
            (
                date_str,
                rec["product_id"],
                rec["product_name"],
                rec["category"],
                rec["listed_date"],
                rec["exposure"],
                rec["exposure_dod_pct"],
                rec["exposure_7d"],
                rec["clicks"],
                rec["ctr"],
                rec["orders"],
                rec["gmv"],
                rec["trend_note"],
                now_iso,
            ),
        )
    return len(merged)


def main() -> None:
    parser = argparse.ArgumentParser(description="Save daily report metrics and product exposure to ops_data.db")
    parser.add_argument("--date", required=True, help="Target date YYYY-MM-DD")
    parser.add_argument("--sales", type=float, default=None, help="Total sales revenue (CNY)")
    parser.add_argument("--ad-cost", type=float, default=None, help="Ad / Qianchuan cost (CNY)")
    parser.add_argument("--product-cost", type=float, default=None, help="Product / COGS cost (CNY)")
    parser.add_argument("--other-cost", type=float, default=None, help="Other cost (CNY)")
    parser.add_argument("--total-cost", type=float, default=None, help="Total cost (CNY)")
    parser.add_argument("--profit", type=float, default=None, help="Estimated profit (CNY)")
    parser.add_argument("--summary", default="", help="Brief summary")
    parser.add_argument("--report-path", default="", help="Path to generated Markdown report")
    parser.add_argument(
        "--exposure-csv",
        default=None,
        help="Optional path to <YYYY-MM-DD>_商品曝光.csv (auto-detected in data/reports/ if omitted)",
    )
    args = parser.parse_args()

    root_dir = Path(__file__).resolve().parent.parent.parent
    db_path = root_dir / "data" / "ops_data.db"
    db_path.parent.mkdir(parents=True, exist_ok=True)
    exposure_csv = (
        Path(args.exposure_csv)
        if args.exposure_csv
        else (root_dir / "data" / "reports" / f"{args.date}_商品曝光.csv")
    )

    conn = sqlite3.connect(db_path)
    with conn:
        conn.execute(
            """
            INSERT INTO daily_metrics (
                date, sales_revenue, ad_cost, product_cost, other_cost,
                total_cost, estimated_profit, summary, report_path, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(date) DO UPDATE SET
                sales_revenue=excluded.sales_revenue,
                ad_cost=excluded.ad_cost,
                product_cost=excluded.product_cost,
                other_cost=excluded.other_cost,
                total_cost=excluded.total_cost,
                estimated_profit=excluded.estimated_profit,
                summary=excluded.summary,
                report_path=excluded.report_path,
                updated_at=excluded.updated_at
            """,
            (
                args.date,
                args.sales,
                args.ad_cost,
                args.product_cost,
                args.other_cost,
                args.total_cost,
                args.profit,
                args.summary,
                args.report_path,
                datetime.now().isoformat(timespec="seconds"),
            ),
        )
        conn.execute(
            "UPDATE recording_sessions SET analyzed = 1 WHERE date = ?",
            (args.date,),
        )
        exp_count = save_exposure_csv(conn, args.date, exposure_csv)
    conn.close()
    print(f"Saved daily metrics for {args.date} into {db_path} (product_exposure={exp_count})")


if __name__ == "__main__":
    main()
