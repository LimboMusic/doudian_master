#!/usr/bin/env python3
"""
Fill a target date's row in the monthly sales Excel workbook
(data/reports/销售日报_2026-12-06_副本.xlsx) using stdlib zipfile + ElementTree,
preserving all existing styles, shared formulas, and workbook structure.
"""

import argparse
import datetime as dt
import os
import shutil
import tempfile
import zipfile
import xml.etree.ElementTree as ET

MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
XML_NS = "http://www.w3.org/XML/1998/namespace"
ET.register_namespace("", MAIN_NS)

DEFAULT_XLSX = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "data",
    "reports",
    "销售日报.xlsx",
)


def date_to_excel_serial(date_str: str) -> int:
    d = dt.date.fromisoformat(date_str)
    epoch = dt.date(1899, 12, 30)
    return (d - epoch).days


def set_numeric_cell(row_elem: ET.Element, col_letter: str, row_num: int, value: float | int) -> None:
    ref = f"{col_letter}{row_num}"
    ns_c = f"{{{MAIN_NS}}}c"
    ns_v = f"{{{MAIN_NS}}}v"
    target = None
    for c in row_elem.findall(ns_c):
        if c.attrib.get("r") == ref:
            target = c
            break
    if target is None:
        target = ET.SubElement(row_elem, ns_c, {"r": ref})
    # Remove string type if present
    if "t" in target.attrib:
        del target.attrib["t"]
    v_elem = target.find(ns_v)
    if v_elem is None:
        v_elem = ET.SubElement(target, ns_v)
    v_elem.text = str(value)


def set_formula_cached_value(row_elem: ET.Element, col_letter: str, row_num: int, value: float | int | None) -> None:
    ref = f"{col_letter}{row_num}"
    ns_c = f"{{{MAIN_NS}}}c"
    ns_f = f"{{{MAIN_NS}}}f"
    ns_v = f"{{{MAIN_NS}}}v"
    for c in row_elem.findall(ns_c):
        if c.attrib.get("r") == ref and c.find(ns_f) is not None:
            v_elem = c.find(ns_v)
            if value is None:
                c.attrib["t"] = "e"
                if v_elem is None:
                    v_elem = ET.SubElement(c, ns_v)
                v_elem.text = "#DIV/0!"
            else:
                if "t" in c.attrib:
                    del c.attrib["t"]
                if v_elem is None:
                    v_elem = ET.SubElement(c, ns_v)
                v_elem.text = str(value)
            break


def update_cached_formula_values(row_elem: ET.Element, row_num: int, values: dict[str, float | int]) -> None:
    """Compute and cache formula results in <v> while preserving <f> tags."""
    exp_pv = float(values.get("E", 0) or 0)
    click_pv = float(values.get("G", 0) or 0)
    total_orders = float(values.get("J", 0) or 0)
    pay_amt = float(values.get("P", 0) or 0)
    dx_amt = float(values.get("Q", 0) or 0)
    subsidy = float(values.get("R", 0) or 0)
    valid_orders = float(values.get("S", 0) or 0)
    refund_amt = float(values.get("U", 0) or 0)
    cost_amt = float(values.get("V", 0) or 0)
    commission = float(values.get("W", 0) or 0)
    platform_fee = float(values.get("X", 0) or 0)
    card_amt = float(values.get("Z", 0) or 0)
    other_amt = float(values.get("AB", 0) or 0)
    non_self_amt = float(values.get("AC", 0) or 0)

    ctr_pv = (click_pv / exp_pv) if exp_pv else None
    cvr_pv = (total_orders / click_pv) if click_pv else None
    net_receipt = pay_amt - dx_amt
    est_service_fee = (pay_amt - refund_amt) * 0.05
    net_profit = net_receipt + subsidy - refund_amt - cost_amt - commission - platform_fee - est_service_fee
    net_margin = (net_profit / (net_receipt - refund_amt)) if abs(net_receipt - refund_amt) > 1e-6 else None
    profit_per_order = (net_profit / valid_orders) if valid_orders else None
    card_net = card_amt - dx_amt
    channel_total = card_net + other_amt + non_self_amt
    card_share = (card_net / channel_total) if channel_total else None
    other_share = (other_amt / channel_total) if channel_total else None
    non_self_share = (non_self_amt / channel_total) if channel_total else None

    cached = {
        "H": ctr_pv,
        "K": cvr_pv,
        "O": net_receipt,
        "Y": est_service_fee,
        "M": net_profit,
        "N": net_margin,
        "T": profit_per_order,
        "AA": card_net,
        "AD": card_share,
        "AE": other_share,
        "AF": non_self_share,
    }
    for col_letter, val in cached.items():
        set_formula_cached_value(row_elem, col_letter, row_num, val)


def update_excel(xlsx_path: str, date_str: str, values: dict[str, float | int]) -> int:
    serial = str(date_to_excel_serial(date_str))
    ns_row = f"{{{MAIN_NS}}}row"
    ns_c = f"{{{MAIN_NS}}}c"
    ns_v = f"{{{MAIN_NS}}}v"

    with zipfile.ZipFile(xlsx_path, "r") as zin:
        sheet_xml = zin.read("xl/worksheets/sheet1.xml")
        root = ET.fromstring(sheet_xml)

        target_row = None
        target_row_num = None
        for row in root.iter(ns_row):
            r_num = int(row.attrib["r"])
            for c in row.findall(ns_c):
                if c.attrib.get("r") == f"A{r_num}":
                    v = c.find(ns_v)
                    if v is not None and v.text == serial:
                        target_row = row
                        target_row_num = r_num
                        break
            if target_row is not None:
                break

        if target_row is None or target_row_num is None:
            raise RuntimeError(f"Could not find row for date {date_str} (serial {serial}) in {xlsx_path}")

        for col_letter, val in values.items():
            set_numeric_cell(target_row, col_letter, target_row_num, val)

        update_cached_formula_values(target_row, target_row_num, values)

        new_sheet_xml = ET.tostring(root, encoding="utf-8", xml_declaration=True)

        fd, tmp_path = tempfile.mkstemp(suffix=".xlsx")
        os.close(fd)
        try:
            with zipfile.ZipFile(tmp_path, "w", zipfile.ZIP_DEFLATED) as zout:
                for item in zin.infolist():
                    if item.filename == "xl/worksheets/sheet1.xml":
                        zout.writestr(item, new_sheet_xml)
                    else:
                        zout.writestr(item, zin.read(item.filename))
            shutil.move(tmp_path, xlsx_path)
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    return target_row_num


def main() -> None:
    parser = argparse.ArgumentParser(description="Update monthly sales Excel row for a given date.")
    parser.add_argument("--xlsx", default=DEFAULT_XLSX, help="Path to the Excel file.")
    parser.add_argument("--date", required=True, help="Target date YYYY-MM-DD.")
    parser.add_argument("--score", type=float, required=True, help="C: 体验分")
    parser.add_argument("--exp-uv", type=int, required=True, help="D: 曝光人数")
    parser.add_argument("--exp-pv", type=int, required=True, help="E: 曝光次数")
    parser.add_argument("--click-uv", type=int, required=True, help="F: 点击人数")
    parser.add_argument("--click-pv", type=int, required=True, help="G: 点击次数")
    parser.add_argument("--pay-uv", type=int, required=True, help="I: 成交人数")
    parser.add_argument("--total-orders", type=int, required=True, help="J: 总订单数")
    parser.add_argument("--aov", type=float, required=True, help="L: 客单价")
    parser.add_argument("--pay-amt", type=float, required=True, help="P: 实付金额(小店实收+平台费用)")
    parser.add_argument("--dx-amt", type=float, required=True, help="Q: 动销实收")
    parser.add_argument("--subsidy", type=float, default=0.0, help="R: 平台补贴/收款/补差")
    parser.add_argument("--valid-orders", type=int, required=True, help="S: 有效订单数(真实自然单)")
    parser.add_argument("--refund-amt", type=float, default=0.0, help="U: 退款金额")
    parser.add_argument("--cost-amt", type=float, required=True, help="V: 采购实付")
    parser.add_argument("--commission", type=float, default=0.0, help="W: 达人佣金")
    parser.add_argument("--platform-fee", type=float, default=0.0, help="X: 平台费用(运费险等)")
    parser.add_argument("--card-amt", type=float, required=True, help="Z: 商品卡成交金额")
    parser.add_argument("--other-amt", type=float, default=0.0, help="AB: 其他-金额")
    parser.add_argument("--non-self-amt", type=float, default=0.0, help="AC: 非自营-成交金额")

    args = parser.parse_args()
    values = {
        "C": args.score,
        "D": args.exp_uv,
        "E": args.exp_pv,
        "F": args.click_uv,
        "G": args.click_pv,
        "I": args.pay_uv,
        "J": args.total_orders,
        "L": args.aov,
        "P": args.pay_amt,
        "Q": args.dx_amt,
        "R": args.subsidy,
        "S": args.valid_orders,
        "U": args.refund_amt,
        "V": args.cost_amt,
        "W": args.commission,
        "X": args.platform_fee,
        "Z": args.card_amt,
        "AB": args.other_amt,
        "AC": args.non_self_amt,
    }
    row_num = update_excel(args.xlsx, args.date, values)
    net_receipt = args.pay_amt - args.dx_amt
    est_service_fee = (args.pay_amt - args.refund_amt) * 0.05
    net_profit = (
        net_receipt
        + args.subsidy
        - args.refund_amt
        - args.cost_amt
        - args.commission
        - args.platform_fee
        - est_service_fee
    )
    denom = net_receipt - args.refund_amt
    net_margin = (net_profit / denom * 100.0) if abs(denom) > 1e-6 else None
    margin_str = f"{net_margin:.2f}%" if net_margin is not None else "#DIV/0!"

    print(f"EXCEL_UPDATED: {args.xlsx} (date={args.date}, row={row_num})")
    print(
        f"EXCEL_AUDIT: P(实付)={args.pay_amt:.2f} | Q(动销)={args.dx_amt:.2f} | "
        f"O(实收=P-Q)={net_receipt:.2f} | U(退款)={args.refund_amt:.2f} | "
        f"V(采购)={args.cost_amt:.2f} | Y(5%佣金)={est_service_fee:.2f} | "
        f"M(净毛利)={net_profit:.2f} | N(净毛利率)={margin_str}"
    )
    if args.pay_amt + 0.01 < args.dx_amt or net_receipt + 0.01 < args.refund_amt:
        print(
            "AUDIT_WARNING: P(实付金额) 小于 Q(动销实收)+U(退款金额)，"
            "可能导致 O 列或 M 列重复扣减！请确认 --pay-amt 传入的是含动销与退款的全店总实付。"
        )


if __name__ == "__main__":
    main()
