"""Render the public dashboard from validated SQLite results."""

import json
from datetime import date
from html import escape
from math import ceil
from string import Template

MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def month_label(period, year=True):
    value = date.fromisoformat(period + "-01")
    label = MONTHS[value.month - 1]
    return f"{label} {value.year}" if year else label


def compact(value):
    for divisor, unit in ((1_000_000_000, "B"), (1_000_000, "M"), (1_000, "K")):
        if value >= divisor:
            return f"{value / divisor:.2f}{unit}"
    return f"{value:,.0f}"


def link(source, label):
    return f'<a href="{escape(source["url"], quote=True)}">{escape(label)}</a>'


def quarter_context(row):
    quarter, year = row["quarter"], row["year"]
    if quarter == 1:
        return f"Q1 {year} vs Q4 {year - 1}"
    return f"Q{quarter} vs Q{quarter - 1} {year}"


def chart_series(snapshot):
    result = []
    for series in snapshot["series"]:
        sid = series["series_id"]
        changes = [r for r in snapshot["quarterly_changes"] if r["series_id"] == sid]
        context = "Two complete quarters needed"
        change = None
        if changes:
            context = quarter_context(changes[-1])
            change = changes[-1]["change_pct"]
        points = [
            {"date": r["month"], "label": month_label(r["month"]), "short": month_label(r["month"], False),
             "total": r["transactions"], "daily": r["daily_average"], "days": r["days"]}
            for r in snapshot["monthly"] if r["series_id"] == sid
        ]
        result.append({
            "id": sid, "name": series["short_label"], "scope": series["scope_label"],
            "definition": series["description"], "source": snapshot["sources"][series["source_id"]],
            "context": context, "change": change, "points": points,
        })
    return result


def entity_row(entity):
    name, region, theme, role, evidence = (
        escape(entity[key]) for key in ("name", "region", "theme", "role", "evidence")
    )
    source = link({"url": entity["source_url"]}, "Primary source")
    return f"""<li data-entity data-region="{region}" data-theme="{theme}">
      <details><summary><strong>{name}</strong><span class="list-region">{region}</span>
        <span class="list-theme">{theme}</span><i class="expand" aria-hidden="true"></i></summary>
        <div class="entity-body"><p><b>{role}.</b> {evidence}</p>{source}</div></details></li>"""


def euro(value):
    precision = 0 if abs(value - round(value)) < 0.00001 else 2
    return f"{'−' if value < 0 else ''}€{abs(value):,.{precision}f}"


def assumptions(case_id, row):
    if case_id == "reconciliation":
        drivers = (f'{row["exception_share"]:.1%} manual exceptions, '
                   f'{row["minutes_per_exception"]:g} minutes each, {euro(row["hourly_cost_eur"])}/hour, '
                   f'{row["automation_share"]:.0%} of handling time recovered')
        recurring = row["monthly_operating_cost_eur"]
    elif case_id == "checkout":
        drivers = (f'{row["lift"] * 100:g} percentage points of additional conversion, '
                   f'{euro(row["basket_eur"])} per order, {row["margin_share"]:.0%} gross margin, '
                   f'{euro(row["fee_per_incremental_sale_eur"])} cost per additional sale')
        recurring = row["monthly_cost_eur"]
    else:
        drivers = (f'{row["usable_share"]:.0%} of files usable with consent, '
                   f'{row["minutes_saved"]:g} minutes saved per usable file and {euro(row["hourly_eur"])}/hour')
        recurring = row["monthly_cost_eur"]
    return f'{drivers}. Setup {euro(row["setup_eur"])} and recurring cost {euro(recurring)}/month.'


def opportunity_card(case, snapshot):
    cid = case["case_id"]
    rows = [r for r in snapshot["economics"] if r["case_id"] == cid]
    base = next(r for r in rows if r["scenario"] == "Base")
    options, outcomes = [], []
    for row in rows:
        name = row["scenario"]
        payback = row["payback_months"]
        threshold = row["units_for_12m"]
        payback_text = f"{payback:.1f} months" if payback is not None else "No payback"
        threshold_text = (f'{ceil(round(threshold, 8)):,} {case["units"]}/month' if threshold is not None
                          else "Unreachable at this margin")
        options.append(f'<option{" selected" if name == "Base" else ""}>{escape(name)}</option>')
        outcomes.append(f"""<div data-outcome="{escape(name)}"><h4 class="fallback-only">{escape(name)}</h4>
          <dl class="case-kpis"><div><dt>Net per month</dt><dd>{euro(row["net_eur"])}</dd></div>
          <div><dt>Simple payback</dt><dd>{payback_text}</dd></div></dl>
          <p><b>Twelve-month payback</b> · {escape(threshold_text)}</p>
          <p><b>Assumptions</b> · {row["units_month"]:,} {escape(case["units"])}/month.
          {escape(assumptions(cid, snapshot["assumptions"][cid][name]))}</p></div>""")
    source = link(snapshot["sources"][case["source_id"]], "Source")
    return f"""<details class="case" data-case="{escape(cid)}"><summary>
      <span><small>{escape(case["buyer"])}</small><strong>{escape(case["title"])}</strong></span>
      <span class="case-base">{euro(base["net_eur"])}<small>base / month</small></span>
      <i class="expand" aria-hidden="true"></i></summary><div class="case-body">
      <p class="question">{escape(case["question"])}</p>
      <p>{escape(case["evidence"])} {source}</p>
      <label class="case-select js-only">Illustrative scenario <select>{''.join(options)}</select></label>
      {''.join(outcomes)}<p class="decision"><b>What would justify a pilot?</b> {escape(case["decision"])}</p>
      </div></details>"""


def render_dashboard(snapshot, web_root):
    series = chart_series(snapshot)
    first = series[0]
    point = first["points"][-1]
    controls, tables, quarter_rows = [], [], []
    for item in series:
        sid, name = escape(item["id"]), escape(item["name"])
        controls.append(f'<label><input type="radio" name="rail" value="{sid}"'
                        f'{" checked" if item is first else ""}><span>{name}</span></label>')
        body = "".join(
            f'<tr><th scope="row">{p["label"]}</th><td>{p["total"]:,}</td>'
            f'<td>{p["days"]}</td><td>{p["daily"]:,.0f}</td></tr>' for p in item["points"]
        )
        tables.append(f"""<div data-month-table="{sid}"><h3>{name}</h3>
          <p class="definition">{escape(item["definition"])} {link(item["source"], "Source")}</p>
          <div class="scroll-table" tabindex="0" role="region" aria-label="{name} monthly data">
          <table><thead><tr><th>Month</th><th>Transactions</th><th>Days</th><th>Daily average</th></tr></thead>
          <tbody>{body}</tbody></table></div></div>""")
        if item["change"] is not None:
            quarter_rows.append(f'<li><span>{name} · {escape(item["context"])}</span>'
                                f'<b>{item["change"]:+.2f}%</b></li>')
    refs = snapshot["sources"]
    checked_date = date.fromisoformat(max(v["checked_on"] for v in refs.values()))
    source_list = "".join(
        f'<li><span>{escape(s["organization"])}</span>{link(s, s["title"])}</li>'
        for s in sorted(refs.values(), key=lambda item: (item["organization"], item["title"]))
    )
    chart_json = json.dumps(series, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    # A source label containing markup must stay text inside the embedded JSON script.
    chart_json = chart_json.replace("&", "\\u0026").replace("<", "\\u003c").replace(">", "\\u003e")
    template = Template((web_root / "index.template.html").read_text(encoding="utf-8"))
    return template.substitute(
        styles=(web_root / "styles.css").read_text(encoding="utf-8"),
        script=(web_root / "dashboard.js").read_text(encoding="utf-8"),
        chart_json=chart_json, rail_controls="".join(controls), tables="".join(tables),
        latest_number=compact(point["total"]), latest_date=escape(point["label"]),
        initial_rail=escape(first["name"]), source_code="code.html",
        latest_scope=escape(first["scope"]), period_start=month_label(snapshot["first_month"]),
        period_end=month_label(snapshot["last_month"]), checked_on=checked_date.isoformat(),
        checked_display=f"{checked_date.day} {MONTHS[checked_date.month - 1]} {checked_date.year}",
        quarter_rows="".join(quarter_rows), release=escape(snapshot["release"]),
        entities="".join(entity_row(r) for r in sorted(snapshot["entities"], key=lambda e: e["name"].casefold())),
        cases="".join(opportunity_card(c, snapshot) for c in snapshot["cases"]),
        case_count=len(snapshot["cases"]), entity_count=len(snapshot["entities"]),
        source_count=len(refs), sources=source_list, ecb_link=link(refs["ecb_nov"], "ECB briefing"),
    )


def render_code(root):
    files = (
        ("sql/analysis.sql", "Analytical SQL"),
        ("build.py", "Python data pipeline"),
        ("sql/schema.sql", "Database schema"),
        ("tests/test_analysis.py", "Reproducibility tests"),
    )
    blocks = []
    for path, title in files:
        code = escape((root / path).read_text(encoding="utf-8"))
        blocks.append(f'<details class="source-file"><summary>{title}<small>{path}</small></summary>'
                      f'<pre tabindex="0"><code>{code}</code></pre></details>')
    template = Template((root / "web" / "code.template.html").read_text(encoding="utf-8"))
    return template.substitute(
        styles=(root / "web" / "styles.css").read_text(encoding="utf-8"), blocks="".join(blocks)
    )
