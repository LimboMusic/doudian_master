#!/usr/bin/env python3
"""
抱抱玩具屋 · 竞店每日快照存档 + 自动 Diff 引擎 + L2 真机触发队列生成器

架构：
  - L1（网页端每日全自动）：将蝉妈妈/电商罗盘抓取的当日竞店快照保存至
    `data/competitor_snapshots/<YYYY-MM-DD>/<shop_name>.json`
  - 自动 Diff：对比每家店最近一次历史快照，检测：
      1. 店铺评分变化 / 首页第一屏调位置（first_screen_ids）
      2. 新品上架 / 商品下架 / 改价或换图
      3. 昨日销量跳涨（delta_sales >= 10 或 sales_1d >= 10 或 7日销量翻倍 >= 2x）
         且商品卡占比 >= 20%（自动过滤纯直播脉冲）
  - 自动产出：
      1. `_diff_report.json` & `_l2_trigger_queue.json`（仅把真正有异动的 2~5 个品推给 L2 真机抓精确价/新增评价/详情页厂家）
      2. 自动幂等回写 `data/抱抱玩具屋_竞店日常追踪表.xlsx` 并触发 14天降频/30天移出体检
"""
import argparse
import glob
import json
import os
import re
import sys
import tempfile
from datetime import datetime
from openpyxl import load_workbook

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import competitor_tracker as ct

SNAPSHOT_ROOT = r"d:\Desktop\FMajor\抖店\doudian_master\data\competitor_snapshots"
SALES_DELTA_THRESHOLD = 10
SALES_7D_MULTIPLIER = 2.0
MIN_CARD_RATIO = 20.0  # %


def safe_name(name):
    return re.sub(r'[\\/:*?"<>|\s]+', "_", str(name).strip())


def parse_float(val, default=None):
    if val is None:
        return default
    if isinstance(val, (int, float)):
        return float(val)
    m = re.search(r"-?\d+(?:\.\d+)?", str(val).replace(",", ""))
    return float(m.group(0)) if m else default


def save_snapshot(snapshot_root, date_str, shop_payload):
    day_dir = os.path.join(snapshot_root, date_str)
    os.makedirs(day_dir, exist_ok=True)
    shop_name = shop_payload["shop_name"]
    shop_payload["date"] = date_str
    out_path = os.path.join(day_dir, f"{safe_name(shop_name)}.json")
    with open(out_path, "w", encoding="utf-8") as fp:
        json.dump(shop_payload, fp, ensure_ascii=False, indent=2)
    return out_path


def find_previous_snapshot(snapshot_root, date_str, shop_name):
    fname = f"{safe_name(shop_name)}.json"
    if not os.path.isdir(snapshot_root):
        return None
    dates = sorted(
        d for d in os.listdir(snapshot_root)
        if re.match(r"^\d{4}-\d{2}-\d{2}$", d) and d < date_str
    )
    for prev_d in reversed(dates):
        cand = os.path.join(snapshot_root, prev_d, fname)
        if os.path.exists(cand):
            with open(cand, "r", encoding="utf-8") as fp:
                return json.load(fp)
    return None


def diff_shop(prev_snap, curr_snap):
    events = []
    l2_queue = []
    shop_name = curr_snap["shop_name"]
    date_str = curr_snap["date"]

    prev_meta = (prev_snap or {}).get("shop_meta") or {}
    curr_meta = curr_snap.get("shop_meta") or {}

    # 1. 店铺评分变化
    p_score = parse_float(prev_meta.get("score"))
    c_score = parse_float(curr_meta.get("score"))
    if p_score is not None and c_score is not None and abs(c_score - p_score) >= 0.05:
        events.append({
            "date": date_str,
            "shop_name": shop_name,
            "action": "评分变动",
            "title": f"店铺口碑分 {p_score:.2f} -> {c_score:.2f}",
            "product_id": f"SHOP_SCORE_{safe_name(shop_name)}",
            "url": curr_meta.get("url", ""),
            "price": "-",
            "sales_info": f"变化 {c_score - p_score:+.2f}",
            "card_ratio": "-",
            "review_info": "-",
            "ip_note": "店铺级指标",
            "decision": "待深查" if c_score < 4.4 else "活跃观察",
            "note": "评分跌破4.4留意品退或售后风险",
        })

    # 2. 首页第一屏调位置信号（老杨提醒的测款前兆）
    prev_fs = set(str(x) for x in (prev_meta.get("first_screen_ids") or []))
    curr_fs = [str(x) for x in (curr_meta.get("first_screen_ids") or [])]
    moved_in = [pid for pid in curr_fs if prev_fs and pid not in prev_fs]

    prev_prods = {str(p.get("product_id")): p for p in ((prev_snap or {}).get("products") or []) if p.get("product_id")}
    curr_prods = {str(p.get("product_id")): p for p in (curr_snap.get("products") or []) if p.get("product_id")}

    for pid in moved_in:
        p = curr_prods.get(pid, {})
        events.append({
            "date": date_str,
            "shop_name": shop_name,
            "action": "首页调位置",
            "title": p.get("title", pid),
            "product_id": pid,
            "url": p.get("cmm_url") or p.get("dy_url") or "",
            "price": str(p.get("price", "-")),
            "sales_info": f"7天:{p.get('sales_7d', '-')}",
            "card_ratio": f"{p.get('card_ratio', '-')}%",
            "review_info": str(p.get("review_info", "-")),
            "ip_note": "待实拍排雷",
            "decision": "待深查",
            "note": "竞店将该品挪至首页第一屏测款，优先盯转化",
        })

    # 3. 商品级 Diff：新品上架 / 昨日爆量 / 调价或改图
    for pid, cp in curr_prods.items():
        pp = prev_prods.get(pid)
        card_ratio = parse_float(cp.get("card_ratio"), default=None)
        card_ok = (card_ratio is None) or (card_ratio >= MIN_CARD_RATIO)
        url = cp.get("cmm_url") or cp.get("dy_url") or ""

        if prev_snap and pp is None:
            ev = {
                "date": date_str,
                "shop_name": shop_name,
                "action": "新品上架",
                "title": cp.get("title", pid),
                "product_id": pid,
                "url": url,
                "price": str(cp.get("price", "-")),
                "sales_info": f"首日:{cp.get('sales_1d', 0)} / 7天:{cp.get('sales_7d', 0)}",
                "card_ratio": f"{card_ratio:.1f}%" if card_ratio is not None else "待核",
                "review_info": str(cp.get("review_info", "新品")),
                "ip_note": cp.get("ip_note", "待图审"),
                "decision": "待深查",
                "note": "L1自动捕获竞店新上架单品，推入L2真机核价与实拍排雷",
            }
            events.append(ev)
            l2_queue.append({
                "reason": "新品上架",
                "shop_name": shop_name,
                "product_id": pid,
                "title": cp.get("title", pid),
                "price": cp.get("price"),
                "cmm_url": url,
                "actions": ["真机精确SKU核价", "肉眼图审防AI/IP", "查详情页生产厂家"],
            })
            continue

        if pp is not None:
            # 昨日销量跳涨 / 7天翻倍
            p_tot = parse_float(pp.get("total_sales"))
            c_tot = parse_float(cp.get("total_sales"))
            delta_tot = (c_tot - p_tot) if (p_tot is not None and c_tot is not None) else None
            s1d = parse_float(cp.get("sales_1d"))
            p_7d = parse_float(pp.get("sales_7d"))
            c_7d = parse_float(cp.get("sales_7d"))
            ratio_7d = (c_7d / p_7d) if (p_7d and p_7d > 0 and c_7d is not None) else None

            spike_by_delta = (delta_tot is not None and delta_tot >= SALES_DELTA_THRESHOLD)
            spike_by_1d = (s1d is not None and s1d >= SALES_DELTA_THRESHOLD)
            spike_by_7d = (ratio_7d is not None and ratio_7d >= SALES_7D_MULTIPLIER and (c_7d or 0) >= 20)

            if spike_by_delta or spike_by_1d or spike_by_7d:
                if card_ok:
                    parts = []
                    if delta_tot is not None:
                        parts.append(f"总销+{delta_tot:.0f}")
                    if s1d is not None:
                        parts.append(f"昨日{s1d:.0f}单")
                    if ratio_7d is not None and ratio_7d >= SALES_7D_MULTIPLIER:
                        parts.append(f"7天×{ratio_7d:.1f}")
                    ev = {
                        "date": date_str,
                        "shop_name": shop_name,
                        "action": "昨日爆量",
                        "title": cp.get("title", pid),
                        "product_id": pid,
                        "url": url,
                        "price": str(cp.get("price", "-")),
                        "sales_info": " / ".join(parts) or f"7天:{cp.get('sales_7d', '-')}",
                        "card_ratio": f"{card_ratio:.1f}%" if card_ratio is not None else "待蝉妈妈归因",
                        "review_info": str(cp.get("review_info", "待抓新增评价")),
                        "ip_note": cp.get("ip_note", "待图审"),
                        "decision": "待深查",
                        "note": "命中销量增量阈值且商品卡达标，触发L2真机查新增评价与厂家",
                    }
                    events.append(ev)
                    l2_queue.append({
                        "reason": f"昨日爆量({ev['sales_info']})",
                        "shop_name": shop_name,
                        "product_id": pid,
                        "title": cp.get("title", pid),
                        "price": cp.get("price"),
                        "card_ratio": card_ratio,
                        "cmm_url": url,
                        "actions": ["蝉妈妈渠道归因确认", "真机抓新增评价快照与评价率", "真机核精确SKU价+底部生产厂家"],
                    })
                else:
                    # 纯直播脉冲不进 L2 队列，仅作低优先跳过记录
                    events.append({
                        "date": date_str,
                        "shop_name": shop_name,
                        "action": "直播脉冲(过滤)",
                        "title": cp.get("title", pid),
                        "product_id": pid,
                        "url": url,
                        "price": str(cp.get("price", "-")),
                        "sales_info": f"昨日{s1d or delta_tot}单(卡占{card_ratio:.1f}%<20%)",
                        "card_ratio": f"{card_ratio:.1f}%",
                        "review_info": "-",
                        "ip_note": "非纯商品卡",
                        "decision": "跳过",
                        "note": "商品卡占比<20%属直播/达人脉冲，自动过滤不浪费真机时间",
                    })

            # 改价检测
            p_price = parse_float(pp.get("price"))
            c_price = parse_float(cp.get("price"))
            if p_price is not None and c_price is not None and abs(c_price - p_price) >= 1.0:
                events.append({
                    "date": date_str,
                    "shop_name": shop_name,
                    "action": "调价或活动",
                    "title": cp.get("title", pid),
                    "product_id": pid,
                    "url": url,
                    "price": f"¥{p_price:.2f} -> ¥{c_price:.2f}",
                    "sales_info": f"7天:{cp.get('sales_7d', '-')}",
                    "card_ratio": f"{card_ratio:.1f}%" if card_ratio is not None else "-",
                    "review_info": str(cp.get("review_info", "-")),
                    "ip_note": "-",
                    "decision": "待深查",
                    "note": "竞店调价≥1元，留意是否报大促或跟风降价",
                })

    # 4. 下架检测
    if prev_snap:
        for pid, pp in prev_prods.items():
            if pid not in curr_prods:
                events.append({
                    "date": date_str,
                    "shop_name": shop_name,
                    "action": "商品下架",
                    "title": pp.get("title", pid),
                    "product_id": pid,
                    "url": pp.get("cmm_url") or "",
                    "price": str(pp.get("price", "-")),
                    "sales_info": f"前日7天:{pp.get('sales_7d', '-')}",
                    "card_ratio": "-",
                    "review_info": "-",
                    "ip_note": "-",
                    "decision": "跳过",
                    "note": "可能断货、违规下架或滞销清理",
                })

    return events, l2_queue


def run_diff_for_date(snapshot_root, date_str, sync_excel=True):
    day_dir = os.path.join(snapshot_root, date_str)
    if not os.path.isdir(day_dir):
        print(f"No snapshot directory for {date_str}: {day_dir}", file=sys.stderr)
        return [], []

    all_events, all_l2 = [], []
    for path in sorted(glob.glob(os.path.join(day_dir, "*.json"))):
        if os.path.basename(path).startswith("_"):
            continue
        with open(path, "r", encoding="utf-8") as fp:
            curr = json.load(fp)
        prev = find_previous_snapshot(snapshot_root, date_str, curr["shop_name"])
        evs, l2 = diff_shop(prev, curr)
        all_events.extend(evs)
        all_l2.extend(l2)

    with open(os.path.join(day_dir, "_diff_report.json"), "w", encoding="utf-8") as fp:
        json.dump({"date": date_str, "events": all_events}, fp, ensure_ascii=False, indent=2)
    with open(os.path.join(day_dir, "_l2_trigger_queue.json"), "w", encoding="utf-8") as fp:
        json.dump({"date": date_str, "l2_queue": all_l2}, fp, ensure_ascii=False, indent=2)

    if sync_excel and all_events:
        wb = load_workbook(ct.XLSX_PATH)
        log_rows = [
            [
                e["date"], e["shop_name"], e["action"], e["title"], e["product_id"],
                e["url"], e["price"], e["sales_info"], e["card_ratio"],
                e["review_info"], e["ip_note"], e["decision"], e["note"],
            ]
            for e in all_events
        ]
        ct.upsert_rows(wb, "每日动作与上新追踪", log_rows, key_cols=[0, 1, 2, 4])
        # 更新有真实变动的店铺最后变动日期
        changed_shops = {e["shop_name"] for e in all_events if e["action"] not in ("直播脉冲(过滤)",)}
        ws_s = wb["竞店监控名单"]
        for r in range(2, ws_s.max_row + 1):
            sname = str(ws_s.cell(row=r, column=2).value or "").strip()
            ws_s.cell(row=r, column=11, value=date_str)
            if sname in changed_shops:
                ws_s.cell(row=r, column=12, value=date_str)
        stale_info = ct.refresh_stale_days(wb, date_str)
        ct.style_sheet(ws_s, ct.SHEETS_SPEC["竞店监控名单"])
        wb.save(ct.XLSX_PATH)
        print(f"Synced {len(log_rows)} diff events to Excel. Stale check: {stale_info}")

    print(f"[Diff {date_str}] events={len(all_events)}, l2_triggers={len(all_l2)}")
    return all_events, all_l2


def seed_t0_from_excel(snapshot_root, date_str="2026-12-24"):
    wb = load_workbook(ct.XLSX_PATH)
    ws_s = wb["竞店监控名单"]
    ws_l = wb["每日动作与上新追踪"]

    shops = {}
    for r in range(2, ws_s.max_row + 1):
        name = str(ws_s.cell(row=r, column=2).value or "").strip()
        if not name:
            continue
        shops[name] = {
            "shop_name": name,
            "date": date_str,
            "shop_meta": {
                "id": str(ws_s.cell(row=r, column=1).value or ""),
                "score": str(ws_s.cell(row=r, column=3).value or ""),
                "style": str(ws_s.cell(row=r, column=4).value or ""),
                "url": str(ws_s.cell(row=r, column=8).value or ""),
                "status": str(ws_s.cell(row=r, column=9).value or ""),
                "first_screen_ids": [],
            },
            "products": [],
            "reviews_delta": [],
        }

    for r in range(2, ws_l.max_row + 1):
        sname = str(ws_l.cell(row=r, column=2).value or "").strip()
        if sname not in shops:
            continue
        pid = str(ws_l.cell(row=r, column=5).value or "").strip()
        shops[sname]["products"].append({
            "product_id": pid,
            "title": str(ws_l.cell(row=r, column=4).value or ""),
            "cmm_url": str(ws_l.cell(row=r, column=6).value or ""),
            "price": parse_float(ws_l.cell(row=r, column=7).value),
            "sales_raw": str(ws_l.cell(row=r, column=8).value or ""),
            "card_ratio": parse_float(ws_l.cell(row=r, column=9).value),
            "review_info": str(ws_l.cell(row=r, column=10).value or ""),
            "ip_note": str(ws_l.cell(row=r, column=11).value or ""),
        })

    saved = 0
    for payload in shops.values():
        save_snapshot(snapshot_root, date_str, payload)
        saved += 1
    print(f"Seeded T0 snapshots for {saved} shops in {os.path.join(snapshot_root, date_str)}")


def run_self_test():
    with tempfile.TemporaryDirectory() as tmp:
        # T0 snapshot
        save_snapshot(tmp, "2026-12-24", {
            "shop_name": "测试白牌小店",
            "shop_meta": {"score": "4.70", "first_screen_ids": ["P1", "P2"]},
            "products": [
                {"product_id": "P1", "title": "老品苹果", "price": 35.0, "total_sales": 100, "sales_7d": 30, "card_ratio": 55.0},
                {"product_id": "P2", "title": "直播款雪人", "price": 49.9, "total_sales": 200, "sales_7d": 80, "card_ratio": 8.0},
            ],
        })
        # T1 snapshot: P1 spikes +18 (card 55% -> L2!), P2 spikes +30 (card 8% -> filtered!), P3 new listing (-> L2!), P1 price drops to 32.9
        save_snapshot(tmp, "2026-12-25", {
            "shop_name": "测试白牌小店",
            "shop_meta": {"score": "4.60", "first_screen_ids": ["P3", "P1"]},
            "products": [
                {"product_id": "P1", "title": "老品苹果", "price": 32.9, "total_sales": 118, "sales_1d": 18, "sales_7d": 48, "card_ratio": 55.0},
                {"product_id": "P2", "title": "直播款雪人", "price": 49.9, "total_sales": 230, "sales_1d": 30, "sales_7d": 110, "card_ratio": 8.0},
                {"product_id": "P3", "title": "新款大头菜解压玩偶", "price": 40.0, "total_sales": 2, "sales_1d": 2, "sales_7d": 2, "card_ratio": 80.0},
            ],
        })
        evs, l2 = run_diff_for_date(tmp, "2026-12-25", sync_excel=False)
        actions = [e["action"] for e in evs]
        assert "评分变动" in actions, actions
        assert "首页调位置" in actions, actions
        assert "昨日爆量" in actions, actions
        assert "直播脉冲(过滤)" in actions, actions
        assert "调价或活动" in actions, actions
        assert "新品上架" in actions, actions
        assert len(l2) == 2 and {x["product_id"] for x in l2} == {"P1", "P3"}, l2
        print("SELF-TEST PASSED! Events:", actions, "| L2 queue IDs:", [x["product_id"] for x in l2])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed-t0", action="store_true", help="Seed 2026-12-24 T0 JSON snapshots from Excel")
    parser.add_argument("--save-snapshot", help="Save a shop snapshot JSON file into date folder")
    parser.add_argument("--diff", action="store_true", help="Run diff against previous snapshot date")
    parser.add_argument("--date", default=datetime.now().strftime("%Y-%m-%d"), help="Target date YYYY-MM-DD")
    parser.add_argument("--no-excel", action="store_true", help="Skip syncing diff results to Excel")
    parser.add_argument("--self-test", action="store_true", help="Run built-in unit test")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        return
    if args.seed_t0:
        seed_t0_from_excel(SNAPSHOT_ROOT, args.date)
    if args.save_snapshot:
        with open(args.save_snapshot, "r", encoding="utf-8") as fp:
            data = json.load(fp)
        items = data if isinstance(data, list) else [data]
        for item in items:
            p = save_snapshot(SNAPSHOT_ROOT, args.date, item)
            print("Saved snapshot:", p)
    if args.diff:
        run_diff_for_date(SNAPSHOT_ROOT, args.date, sync_excel=not args.no_excel)


if __name__ == "__main__":
    main()
