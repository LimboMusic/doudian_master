"""Render one selection brief to Markdown and HTML. No network calls."""
from collections import Counter
from decimal import Decimal as D, ROUND_FLOOR
from html import escape
from pathlib import Path
from urllib.parse import urlparse
import json
import sys
from markdown_it import MarkdownIt


def badge_cls(decision):
    return {
        '优先找货': 'b-green',
        '看成本': 'b-amber',
        '暂缓': 'b-red',
    }.get(decision, 'b-blue')


def tag_cls(tag):
    return {
        '强': 'b-green',
        '优': 'b-green',
        '稳': 'b-blue',
        '中': 'b-blue',
        '需关注': 'b-amber',
        '风险': 'b-red',
    }.get(str(tag or '').strip(), 'b-blue')


def render_html(data, goods, rejected, rates, folder, md_engine):
    fee, loss, ins, target = [D(rates[k]) for k in ('fee', 'loss', 'insurance', 'target')]
    factor = 1 - fee - loss - target
    counts = Counter(g['decision'] for g in goods)

    def fmt_md_inline(text):
        return md_engine.renderInline(str(text)) if text else ''

    def fmt_md_block(text):
        return md_engine.render(str(text)) if text else ''

    nav_links = [
        f'<a href="#p{i}">{i}. {escape(g["name"])}</a>' for i, g in enumerate(goods, 1)
    ]
    nav_links.extend([
        '<a href="#rejected">淘汰清单</a>',
        '<a href="#process">选品过程</a>',
    ])
    if data.get('ima_review'):
        nav_links.append('<a href="#ima">老杨ima复核</a>')
    nav_links.append('<a href="#next">今晚优先</a>')

    summary_rows = []
    product_cards = []
    for i, g in enumerate(goods, 1):
        name = g['name']
        price = cap = '待核'
        if g.get('price') is not None:
            p = D(g['price'])
            limit = (p * factor - ins).quantize(D('.01'), rounding=ROUND_FLOOR)
            price = f'¥{p:.2f}'
            cap = f'¥{limit:.2f}' if limit > 0 else '无空间'
        bcls = badge_cls(g['decision'])
        summary_rows.append(
            f'<tr>'
            f'<td><a class="sup-link" href="#p{i}">{escape(name)}</a></td>'
            f'<td>{escape(g["sales"])}</td>'
            f'<td>{escape(g["share"])}</td>'
            f'<td class="num">{escape(price)}</td>'
            f'<td class="num">{escape(cap)}</td>'
            f'<td><span class="badge {bcls}">{escape(g["decision"])}</span></td>'
            f'</tr>'
        )

        # 主图（完整无裁切）
        if g.get('image'):
            img_name = escape(g['image'])
            img_html = (
                f'<div class="thumb-card">'
                f'<img src="{img_name}" alt="{escape(name)}" onclick="openBox(this.src)">'
                f'<div class="cap-below">点击放大预览</div></div>'
            )
            mini_img = f'<img src="{img_name}" alt="{escape(name)}" onclick="openBox(this.src)">'
        else:
            img_html = '<div class="no-img">未取得<br>可展示图片</div>'
            mini_img = '<div class="no-img-sm">无图</div>'

        # 直达链接行（蝉妈妈 / 抖音 / 1688货源）
        link_rows = []
        for label, url in (
            ('蝉妈妈对标', g.get('cmm')),
            ('抖音商品页', g.get('dy')),
            ('1688 货源', g.get('supply_url')),
        ):
            if url:
                u = escape(url)
                link_rows.append(
                    f'<div class="link-row">'
                    f'<span class="ltag">{label}</span>'
                    f'<a href="{u}" target="_blank" rel="noopener noreferrer">{u}</a>'
                    f'<button class="btn" data-copy="{u}" onclick="copyBtn(this)">复制</button>'
                    f'</div>'
                )
        for extra in g.get('extra_links') or []:
            if isinstance(extra, dict) and extra.get('url') and extra.get('label'):
                u = escape(extra['url'])
                link_rows.append(
                    f'<div class="link-row">'
                    f'<span class="ltag">{escape(extra["label"])}</span>'
                    f'<a href="{u}" target="_blank" rel="noopener noreferrer">{u}</a>'
                    f'<button class="btn" data-copy="{u}" onclick="copyBtn(this)">复制</button>'
                    f'</div>'
                )
        links_html = ''.join(link_rows) or '<div class="m">暂无可用链接</div>'

        # 7天日表
        days_html = ''
        if g.get('days'):
            drows = ''.join(
                f'<tr><td>{escape(str(d[0]))}</td><td class="num">{escape(str(d[1]))}</td><td>{escape(str(d[2]))}</td></tr>'
                for d in g['days']
            )
            days_html = (
                '<div class="sub-hd">近 7 天数据趋势</div>'
                '<div class="table-wrap"><table>'
                '<thead><tr><th>日期</th><th class="num">浏览量</th><th>销量区间</th></tr></thead>'
                f'<tbody>{drows}</tbody></table></div>'
            )

        # 三端截图网格（可选字段 screenshots，完整无裁切无遮挡）
        shots_html = ''
        shots = g.get('screenshots') or []
        if shots:
            scards = []
            for s in shots:
                if not isinstance(s, dict) or not s.get('src'):
                    continue
                src = escape(s['src'])
                lbl = escape(s.get('label', '界面截图'))
                meta = escape(s.get('meta', ''))
                is_phone = s.get('type') == 'phone'
                cls = 'shot phone' if is_phone else 'shot'
                ext = f' · <a href="{escape(s["url"])}" target="_blank" rel="noopener noreferrer">打开原页 →</a>' if s.get('url') else ''
                scards.append(
                    f'<div class="{cls}">'
                    f'<div class="shot-img" onclick="openBox(this.querySelector(\'img\').src)">'
                    f'<img src="{src}" alt="{lbl}"></div>'
                    f'<div class="shot-cap"><b>{lbl}</b><div class="m">{meta}{ext}</div></div>'
                    f'</div>'
                )
            if scards:
                shots_html = (
                    '<div class="sub-hd">真实界面截图 <span>（完整无遮挡 · 点击放大）</span></div>'
                    f'<div class="web-grid">{"".join(scards)}</div>'
                )

        reconsider_html = (
            f'<div class="kv"><span class="k">改变决定条件</span><span class="v">{fmt_md_inline(g["reconsider"])}</span></div>'
            if g.get('reconsider') else ''
        )

        # 多维度选品理由卡片网格（10+ 维度）
        reasons_html = ''
        reasons = g.get('reasons') or []
        if reasons:
            rcards = []
            for ridx, r in enumerate(reasons, 1):
                if not isinstance(r, dict):
                    continue
                dim = escape(str(r.get('dim', f'维度 {ridx}')))
                tag = str(r.get('tag', '') or '').strip()
                tbadge = f'<span class="badge {tag_cls(tag)}">{escape(tag)}</span>' if tag else ''
                detail = fmt_md_inline(r.get('detail', ''))
                rcards.append(
                    f'<div class="reason-card">'
                    f'<div class="rc-top"><span class="rc-dim">{ridx:02d}. {dim}</span>{tbadge}</div>'
                    f'<div class="rc-body">{detail}</div>'
                    f'</div>'
                )
            if rcards:
                reasons_html = (
                    f'<div class="sub-hd">多维度选品理由 <span>（共 {len(rcards)} 个维度拆解）</span></div>'
                    f'<div class="reasons-grid">{"".join(rcards)}</div>'
                )

        product_cards.append(
            f'<section class="product-section" id="p{i}">'
            f'<div class="ps-header">'
            f'<div class="ps-title">{mini_img}'
            f'<div><h2>{i}. {escape(name)}</h2>'
            f'<div class="ps-meta">{escape(g["shop"])} · 近7天销量 {escape(g["sales"])} · 商品卡占比 {escape(g["share"])}</div></div></div>'
            f'<span class="badge {bcls}">{escape(g["decision"])}</span></div>'
            f'<div class="ps-info">'
            f'<div class="info-box"><h4>核心证据与采购判断</h4>'
            f'<div class="kv"><span class="k">商品卡销量</span><span class="v">{escape(g["cards"])}</span></div>'
            f'<div class="kv"><span class="k">真机售价 / 上限</span><span class="v">{escape(price)} / 含邮上限 {escape(cap)}</span></div>'
            f'<div class="kv"><span class="k">数据证据</span><span class="v">{fmt_md_inline(g["evidence"])}</span></div>'
            f'<div class="kv"><span class="k">跨店对标</span><span class="v">{fmt_md_inline(g["peer"])}</span></div>'
            f'<div class="kv"><span class="k">决策理由与反证</span><span class="v">{fmt_md_inline(g["why"])}</span></div>'
            f'<div class="kv"><span class="k">供应链与成本</span><span class="v">{fmt_md_inline(g["supply"])}</span></div>'
            f'{reconsider_html}</div>'
            f'<div class="info-box"><h4>商品主图与直达链接</h4>'
            f'<div class="media-inline">{img_html}<div class="links-col">{links_html}</div></div>'
            f'</div></div>'
            f'{reasons_html}{days_html}{shots_html}</section>'
        )

    rej_rows = ''.join(
        f'<tr><td>{f"""<a class="sup-link" href="{escape(r["url"])}" target="_blank" rel="noopener noreferrer">{escape(r["name"])} ↗</a>""" if r.get("url") else escape(r["name"])}</td>'
        f'<td>{fmt_md_inline(r["reason"])}</td></tr>'
        for r in rejected
    ) or '<tr><td colspan="2">没有额外淘汰项。</td></tr>'

    steps = data['process']
    if all(isinstance(s, str) for s in steps):
        proc_html = '<ol>' + ''.join(f'<li>{fmt_md_inline(s)}</li>' for s in steps) + '</ol>'
    else:
        prows = ''.join(
            f'<tr><td><b>{idx}.</b> {fmt_md_inline(s["action"])}</td>'
            f'<td>{fmt_md_inline(s["why"])}</td>'
            f'<td>{fmt_md_inline(s["observed"])}</td>'
            f'<td>{fmt_md_inline(s["decision"])}</td></tr>'
            for idx, s in enumerate(steps, 1)
        )
        proc_html = (
            '<div class="table-wrap"><table>'
            '<thead><tr><th>实际动作</th><th>为什么查</th><th>本轮看到什么</th><th>如何取舍</th></tr></thead>'
            f'<tbody>{prows}</tbody></table></div>'
        )

    # 老杨 ima 讨论复核模块（可选）
    ima_html = ''
    ima = data.get('ima_review')
    if isinstance(ima, dict) and (ima.get('rounds') or ima.get('final_adjustments')):
        ima_url = ima.get('url')
        ima_link = (
            f'<a class="sup-link" href="{escape(ima_url)}" target="_blank" rel="noopener noreferrer">打开老杨 ima 知识库 ↗</a>'
            if ima_url else ''
        )
        disc = escape(ima.get('disclaimer') or '老杨 ima 知识库 AI 检索课程原文生成，非讲师本人答复。')
        round_cards = []
        for rd in ima.get('rounds') or []:
            if not isinstance(rd, dict):
                continue
            rtitle = escape(rd.get('title', '讨论轮次'))
            blocks = []
            for lbl, key in (('提交背景/提问', 'ask'), ('ima 核心回复', 'reply'), ('发现的误判/疑点', 'issues'), ('二轮纠偏/修正结论', 'corrections')):
                if rd.get(key):
                    blocks.append(f'<div class="kv"><span class="k">{lbl}</span><span class="v" style="text-align:left">{fmt_md_inline(rd[key])}</span></div>')
            round_cards.append(f'<div class="info-box" style="margin-bottom:12px"><h4>{rtitle}</h4>{"".join(blocks)}</div>')
        adj_items = ''.join(f'<li>{fmt_md_inline(a)}</li>' for a in (ima.get('final_adjustments') or []))
        adj_box = (
            f'<div class="scope-note" style="border-left-color:var(--green);margin-bottom:0">'
            f'<b>复核后的最终调整结论：</b><ul style="margin:6px 0 0;padding-left:18px">{adj_items}</ul></div>'
            if adj_items else ''
        )
        ima_html = (
            f'<section class="product-section" id="ima">'
            f'<div class="ps-header"><div class="ps-title"><div>'
            f'<h2>四（附）、老杨 ima 知识库讨论复核</h2>'
            f'<div class="ps-meta">{disc} {ima_link}</div>'
            f'</div></div><span class="badge b-blue">交叉校验</span></div>'
            f'{"".join(round_cards)}{adj_box}</section>'
        )

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{escape(data['date'])} 抖店选品实战 · 总览看板</title>
  <style>
    :root {{
      --bg:#f4f5f7;--surface:#ffffff;--surface-sub:#f9fafb;--border:#e5e7eb;--border-strong:#d1d5db;
      --ink:#111827;--ink-2:#374151;--muted:#6b7280;--accent:#1d4ed8;--accent-bg:#eff6ff;
      --green:#047857;--green-bg:#ecfdf5;--green-bd:#a7f3d0;
      --amber:#b45309;--amber-bg:#fffbeb;--amber-bd:#fde68a;
      --red:#b91c1c;--red-bg:#fef2f2;--red-bd:#fecaca;
      --shadow:0 1px 2px rgba(15,23,42,.04),0 4px 12px rgba(15,23,42,.03);
    }}
    *{{box-sizing:border-box}}html{{scroll-behavior:smooth}}
    body{{margin:0;background:var(--bg);color:var(--ink);font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}}
    .topbar{{position:sticky;top:0;z-index:100;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--border)}}
    .topbar-inner{{max-width:1360px;margin:0 auto;padding:12px 24px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}}
    .brand{{display:flex;align-items:center;gap:10px}}.brand-dot{{width:10px;height:10px;border-radius:50%;background:linear-gradient(135deg,#1d4ed8,#059669)}}
    .brand h1{{margin:0;font-size:16px;font-weight:700}}.brand span{{color:var(--muted);font-size:12.5px}}
    .nav-pills{{display:flex;flex-wrap:wrap;gap:6px}}.nav-pills a{{padding:5px 12px;border-radius:999px;font-size:12.5px;font-weight:500;color:var(--ink-2);text-decoration:none;background:var(--surface-sub);border:1px solid var(--border)}}
    .nav-pills a:hover{{border-color:var(--accent);color:var(--accent);background:var(--accent-bg)}}
    .wrap{{max-width:1360px;margin:0 auto;padding:24px 24px 64px}}
    .kpi-grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;margin-bottom:20px}}
    .kpi{{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:16px 18px;box-shadow:var(--shadow)}}
    .kpi .k-label{{font-size:12px;color:var(--muted);font-weight:500;margin-bottom:6px}}.kpi .k-val{{font-size:20px;font-weight:700}}.kpi .k-sub{{font-size:12px;color:var(--muted);margin-top:4px}}
    .scope-note{{background:var(--surface);border:1px solid var(--border);border-left:4px solid var(--accent);border-radius:10px;padding:12px 16px;font-size:13px;color:var(--ink-2);margin-bottom:22px;box-shadow:var(--shadow)}}
    .badge{{display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:600;white-space:nowrap;border:1px solid transparent}}
    .b-green{{background:var(--green-bg);color:var(--green);border-color:var(--green-bd)}}.b-amber{{background:var(--amber-bg);color:var(--amber);border-color:var(--amber-bd)}}
    .b-red{{background:var(--red-bg);color:var(--red);border-color:var(--red-bd)}}.b-blue{{background:var(--accent-bg);color:var(--accent);border-color:#bfdbfe}}
    .product-section{{background:var(--surface);border:1px solid var(--border);border-radius:18px;padding:24px;margin-bottom:24px;box-shadow:var(--shadow)}}
    .ps-header{{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--border);margin-bottom:18px}}
    .ps-title{{display:flex;align-items:center;gap:12px}}.ps-title img,.no-img-sm{{width:52px;height:52px;border-radius:12px;object-fit:contain;border:1px solid var(--border);background:var(--surface-sub);cursor:zoom-in;flex-shrink:0}}
    .no-img-sm{{display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--muted);cursor:default}}
    .ps-title h2{{margin:0;font-size:18px;font-weight:700}}.ps-title .ps-meta{{font-size:12.5px;color:var(--muted);margin-top:2px}}
    .ps-info{{display:grid;grid-template-columns:1.15fr 1fr;gap:16px;margin-bottom:18px}}
    .info-box{{background:var(--surface-sub);border:1px solid var(--border);border-radius:12px;padding:14px 16px}}
    .info-box h4{{margin:0 0 10px;font-size:12px;font-weight:700;color:var(--ink-2);letter-spacing:.03em}}
    .kv{{display:flex;justify-content:space-between;gap:12px;font-size:12.5px;padding:6px 0;border-bottom:1px dashed var(--border)}}.kv:last-child{{border-bottom:none}}
    .kv .k{{color:var(--muted);white-space:nowrap;flex-shrink:0}}.kv .v{{text-align:right;color:var(--ink)}}.kv .v a{{color:var(--accent)}}
    .media-inline{{display:grid;grid-template-columns:136px 1fr;gap:14px;align-items:start}}
    .thumb-card{{border-radius:10px;overflow:hidden;border:1px solid var(--border);background:#fff}}
    .thumb-card img{{display:block;width:100%;height:auto;object-fit:contain;cursor:zoom-in}}
    .thumb-card .cap-below{{font-size:11px;color:var(--muted);text-align:center;padding:4px 6px;background:var(--surface-sub);border-top:1px solid var(--border)}}
    .no-img{{width:136px;height:120px;border-radius:10px;border:1px dashed var(--border-strong);background:#fff;color:var(--muted);font-size:11.5px;display:flex;align-items:center;justify-content:center;text-align:center}}
    .links-col{{min-width:0}}.link-row{{display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px dashed var(--border);font-size:12px}}.link-row:last-child{{border-bottom:none}}
    .ltag{{min-width:74px;font-weight:600;color:var(--ink-2);white-space:nowrap}}
    .link-row a{{flex:1;min-width:0;color:var(--accent);text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px}}.link-row a:hover{{text-decoration:underline}}
    .btn{{padding:3px 9px;border-radius:6px;border:1px solid var(--border-strong);background:#fff;color:var(--ink-2);font-size:11.5px;cursor:pointer;white-space:nowrap}}.btn:hover{{border-color:var(--accent);color:var(--accent);background:var(--accent-bg)}}
    .sub-hd{{font-size:13.5px;font-weight:700;color:var(--ink);margin:16px 0 10px}}.sub-hd span{{font-size:12px;font-weight:400;color:var(--muted)}}
    .table-wrap{{overflow-x:auto;border:1px solid var(--border);border-radius:12px;margin-bottom:14px}}
    table{{width:100%;border-collapse:collapse;font-size:13px;background:var(--surface)}}
    th,td{{padding:10px 12px;border-bottom:1px solid var(--border);text-align:left;vertical-align:top}}
    th{{background:var(--surface-sub);color:var(--muted);font-weight:600;font-size:12px;white-space:nowrap}}tr:last-child td{{border-bottom:none}}tbody tr:hover{{background:#f8fafc}}
    .num{{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}}a.sup-link{{color:var(--accent);font-weight:600;text-decoration:none;border-bottom:1px dotted #93c5fd}}a.sup-link:hover{{border-bottom-style:solid}}
    .web-grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px}}
    .reasons-grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin-bottom:16px}}
    .reason-card{{background:var(--surface-sub);border:1px solid var(--border);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}}
    .rc-top{{display:flex;align-items:center;justify-content:space-between;gap:8px}}
    .rc-dim{{font-size:12px;font-weight:700;color:var(--ink)}}
    .rc-body{{font-size:12px;color:var(--ink-2);line-height:1.55}}
    .shot{{border:1px solid var(--border);border-radius:12px;overflow:hidden;background:var(--surface);display:flex;flex-direction:column}}
    .shot-img{{background:#f3f4f6;padding:10px;display:flex;align-items:center;justify-content:center;cursor:zoom-in}}
    .shot-img img{{display:block;width:100%;height:auto;object-fit:contain;border-radius:6px;background:#fff}}.shot.phone .shot-img img{{width:auto;max-width:100%;max-height:540px}}
    .shot-cap{{padding:10px 14px;border-top:1px solid var(--border);font-size:12px}}.shot-cap b{{display:block;margin-bottom:2px}}.shot-cap .m{{color:var(--muted)}}.shot-cap a{{color:var(--accent);text-decoration:none}}
    .lightbox{{display:none;position:fixed;inset:0;background:rgba(15,23,42,.86);z-index:9999;align-items:center;justify-content:center;padding:20px;cursor:zoom-out}}.lightbox.open{{display:flex}}.lightbox img{{max-width:96vw;max-height:94vh;object-fit:contain;border-radius:10px;background:#fff}}
    @media(max-width:900px){{.ps-info,.media-inline{{grid-template-columns:1fr}}.kv{{flex-direction:column;gap:2px}}.kv .v{{text-align:left}}}}
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand"><span class="brand-dot"></span><h1>{escape(data['date'])} 抖店选品实战 · 总览看板</h1><span>现代浅色统一版</span></div>
      <nav class="nav-pills">{''.join(nav_links)}</nav>
    </div>
  </header>
  <main class="wrap">
    <div class="kpi-grid">
      <div class="kpi"><div class="k-label">双榜采集 / 去重</div><div class="k-val">{data['rows']} → {data['unique']}</div><div class="k-sub">深查 {data['deep']} 条独立链接</div></div>
      <div class="kpi"><div class="k-label">优先找货</div><div class="k-val" style="color:var(--green)">{counts.get('优先找货', 0)} 款</div><div class="k-sub">按扣点 {fee:.0%} / 退损 {loss:.0%} / 险 ¥{ins}</div></div>
      <div class="kpi"><div class="k-label">看成本 / 暂缓</div><div class="k-val" style="color:var(--amber)">{counts.get('看成本', 0)} / {counts.get('暂缓', 0)}</div><div class="k-sub">目标净利率 {target:.0%}</div></div>
      <div class="kpi"><div class="k-label">淘汰项</div><div class="k-val" style="color:var(--red)">{len(rejected)} 项</div><div class="k-sub">含 IP/时效/渠道错配</div></div>
    </div>
    <div class="scope-note">{fmt_md_inline(data['scope'])}</div>
    <section class="product-section" id="summary">
      <div class="ps-header"><div class="ps-title"><div><h2>一、我选出来的商品（一屏总览）</h2><div class="ps-meta">蝉妈妈销量为预估区间；含邮成本上限 = 到手价 × {factor:.2f} − ¥{ins}，向下取分</div></div></div></div>
      <div class="table-wrap"><table><thead><tr><th>商品</th><th>近7天销量</th><th>商品卡占比</th><th class="num">真机售价</th><th class="num">含邮成本上限</th><th>决策</th></tr></thead><tbody>{''.join(summary_rows) or '<tr><td colspan="6">无入选款。</td></tr>'}</tbody></table></div>
    </section>
    {''.join(product_cards) or '<div class="product-section">本轮未通过初筛，原因见下表。</div>'}
    <section class="product-section" id="rejected">
      <div class="ps-header"><div class="ps-title"><div><h2>三、被我淘汰的商品</h2></div></div></div>
      <div class="table-wrap"><table><thead><tr><th>商品 / 类目</th><th>淘汰理由</th></tr></thead><tbody>{rej_rows}</tbody></table></div>
    </section>
    <section class="product-section" id="process">
      <div class="ps-header"><div class="ps-title"><div><h2>四、这次我实际采用的选品流程</h2></div></div></div>
      {proc_html}
    </section>
    {ima_html}
    <section class="product-section" id="next">
      <div class="ps-header"><div class="ps-title"><div><h2>五、今晚优先找哪几款 &amp; 缺口说明</h2></div></div></div>
      <div class="scope-note" style="border-left-color:var(--green)">{fmt_md_block(data['next'])}</div>
      <div class="scope-note" style="border-left-color:var(--amber);margin-bottom:0">{fmt_md_block(data['limits'])}</div>
    </section>
  </main>
  <div class="lightbox" id="lightbox" onclick="this.classList.remove('open')"><img id="lightbox-img" src="" alt="放大预览"></div>
  <script>
    function openBox(src){{document.getElementById('lightbox-img').src=src;document.getElementById('lightbox').classList.add('open');}}
    function copyBtn(el){{const t=el.getAttribute('data-copy');navigator.clipboard.writeText(t).then(()=>{{const o=el.textContent;el.textContent='已复制';setTimeout(()=>el.textContent=o,1000);}});}}
  </script>
</body>
</html>
"""


def link(label, url):
    if urlparse(url).scheme != 'https' or not urlparse(url).hostname:
        raise ValueError(f'需要精确 HTTPS 链接 {url}')
    return f'[{label}]({url})'


def cell(s):
    return str(s).replace('|', '\\|').replace('\n', ' ')


def table(headers, rows):
    return '\n'.join('| ' + ' | '.join(map(cell, row)) + ' |'
                     for row in [headers, ['---'] * len(headers), *rows])


def process_section(steps):
    if not steps:
        raise ValueError('请记录实际选品步骤，受阻也需说明')
    if all(isinstance(step, str) for step in steps):
        # Preserve reports written before structured decision records.
        return '\n'.join(f'{i}. {s}' for i, s in enumerate(steps, 1))
    rows = []
    for i, step in enumerate(steps, 1):
        keys = ('action', 'why', 'observed', 'decision')
        if not isinstance(step, dict) or not all(
            isinstance(step.get(k), str) and step[k].strip() for k in keys
        ):
            raise ValueError(f'第{i}步需填写动作、理由、观察、取舍')
        rows.append([f"{i}. {step['action']}", step['why'], step['observed'], step['decision']])
    return table(['实际动作', '为什么查', '本轮看到什么', '如何取舍'], rows)


def render(path):
    data = json.loads(path.read_text(encoding='utf-8-sig'), parse_float=D)
    folder = path.parent
    goods = data['items']
    rejected = data['rejected']
    rates = dict(fee=D('.05'), loss=D('.05'), insurance=D('.5'), target=D('.15'))
    rates.update(data.get('rates', {}))
    fee, loss, ins, target = [D(rates[k]) for k in ('fee','loss','insurance','target')]
    factor = 1 - fee - loss - target
    if min(fee, loss, ins, target) < 0 or factor <= 0:
        raise ValueError('核算参数无效')
    counts = Counter(g['decision'] for g in goods)
    if counts.keys() - {'优先找货', '看成本', '暂缓'}:
        raise ValueError('未知决策')
    if not 0 <= data['deep'] <= data['unique'] <= data['rows']:
        raise ValueError('榜单数量不一致，补搜请另在过程注明')
    result = '、'.join(f'{v} 款{k}' for k,v in counts.items()) or '本轮没有合适的款'
    lead = f"**{data['rows']} 条榜单记录，去重后 {data['unique']} 条，深查 {data['deep']} 条。{result}。**"
    summary, details = [], []
    for i, g in enumerate(goods, 1):
        name = g['name']
        price = cap = '待核'
        if g.get('price') is not None:
            p = D(g['price'])
            limit = (p * factor - ins).quantize(D('.01'), rounding=ROUND_FLOOR)
            if p <= 0:
                raise ValueError(name)
            price = f'¥{p:.2f}'
            cap = f'¥{limit:.2f}' if limit > 0 else '无空间'
        summary.append([name,g['sales'],g['share'],price,cap,g['decision']])
        details.append(f"### {i}. {name} · {g['decision']}")
        if g.get('image'):
            pic = folder / g['image']
            if pic.parent.resolve() != folder.resolve() or not pic.is_file() or pic.suffix.lower() not in ('.jpg','.png','.webp','.jpeg'):
                raise ValueError(f'请检查同目录图片 {pic}')
            details.append(f'![{name}](<{pic.name}>)')
        else:
            details.append('本款未取得可展示图片。')
        details.append((link('蝉妈妈对标',g['cmm']) if g.get('cmm') else '蝉妈妈链接待核') + ' · ' + (link('抖音商品',g['dy']) if g.get('dy') else '抖音链接待核'))
        details.append(f"**{g['shop']}**　近7天销量 {g['sales']}，商品卡占比 {g['share']}，商品卡销量 {g['cards']}。")
        details.append(g['evidence'])
        if g.get('days'):
            details.append(table(['日期','浏览量','销量'],g['days']))
        details.extend([g['peer'],g['why'],f"**采购判断**　实测价 {price}，含邮上限 {cap}。{g['supply']}"])
        if g.get('reconsider'):
            details.append(f"**改变决定的条件**　{g['reconsider']}")
        if g.get('reasons'):
            r_rows = [[f"{idx:02d}. {r.get('dim', '')}", r.get('tag', ''), r.get('detail', '')] for idx, r in enumerate(g['reasons'], 1) if isinstance(r, dict)]
            if r_rows:
                details.append('#### 多维度选品理由\n\n' + table(['维度', '评级', '具体依据'], r_rows))
    reject_rows = [[link(r['name'],r['url']) if r.get('url') else r['name'], r['reason']] for r in rejected]
    ima_md = []
    ima = data.get('ima_review')
    if isinstance(ima, dict) and (ima.get('rounds') or ima.get('final_adjustments')):
        ima_md.append('## 老杨 ima 知识库讨论复核')
        ima_md.append(f"> {ima.get('disclaimer') or '老杨 ima 知识库 AI 检索课程原文生成，非讲师本人答复。'}")
        for rd in ima.get('rounds') or []:
            if not isinstance(rd, dict):
                continue
            ima_md.append(f"### {rd.get('title', '讨论轮次')}")
            for lbl, key in (('提交背景/提问', 'ask'), ('ima 核心回复', 'reply'), ('发现的误判/疑点', 'issues'), ('二轮纠偏/修正结论', 'corrections')):
                if rd.get(key):
                    ima_md.append(f"- **{lbl}**：{rd[key]}")
        if ima.get('final_adjustments'):
            ima_md.append('### 复核后的最终调整结论\n' + '\n'.join(f'- {a}' for a in ima['final_adjustments']))

    report = [f"# {data['date']} 抖店选品实战",lead,data['scope'],'## 一、我选出来的商品',
              table(['商品','近7天销量','商品卡占比','真机售价','含邮成本上限','决策'],summary) if goods else '无入选款。',
              f'蝉妈妈销量为预估区间。按扣点 {fee:.0%}、退损 {loss:.0%}、运费险 ¥{ins}、目标净利率 {target:.0%} 倒推，向下取分。上限不代表实际进货价。',
              '## 二、为什么选这几个品',*(details or ['本轮未通过初筛，原因见下表。']),
              '## 三、被我淘汰的商品',table(['商品','淘汰理由'],reject_rows) if rejected else '没有额外淘汰项。',
              '## 四、这次我实际采用的选品流程',process_section(data['process']),
              *ima_md,
              '## 五、今晚优先找哪几款',data['next'],data['limits']]
    md = '\n\n'.join(report) + '\n'
    md_engine = MarkdownIt('commonmark', {'html':False}).enable('table')
    (folder/'report.md').write_text(md,encoding='utf8')
    (folder/'index.html').write_text(render_html(data, goods, rejected, rates, folder, md_engine),encoding='utf8')
    print(lead)


if __name__ == '__main__':
    render(Path(sys.argv[1]))
