"""One-year, performing-book expected loss, in the chosen portfolio currency unit."""
from math import isfinite

PARAMETERS = ("drawn", "undrawn", "ccf", "pd", "lgd")
PRESETS = {
    "Base": (0.0, 0.0, 0.0),
    "Adverse": (1.5, 10.0, 15.0),
    "Severe": (3.5, 20.0, 30.0),
}


def bounded(name, value, low, high):
    if not isinstance(value, (int, float)) or not isfinite(value) or not low <= value <= high:
        raise ValueError(f"{name} must be a finite number between {low} and {high}")
    return float(value)


def clamp_rate(value):
    return min(100.0, max(0.0, value))


def portfolio(book, pd_shock=0, lgd_shock=0, ccf_shock=0, target="All", budget=0):
    """Rates and additive shocks are percentage points. Monetary fields share one unit."""
    if not 1 <= len(book) <= 8:
        raise ValueError("A portfolio must have between one and eight sectors")
    names = [row["sector"] for row in book]
    if len(set(names)) != len(names) or (target != "All" and target not in names):
        raise ValueError("Each sector must be unique and the shock scope must exist")
    for value in (pd_shock, lgd_shock, ccf_shock):
        bounded("shock", value, -100, 100)
    budget = bounded("loss budget", budget, 0, 1_000_000_000)
    rows = []
    for row in book:
        drawn = bounded("drawn", row["drawn"], 0, 1_000_000_000)
        undrawn = bounded("undrawn", row["undrawn"], 0, 1_000_000_000)
        for key in ("pd", "lgd", "ccf"):
            bounded(key, row[key], 0, 100)
        active = target == "All" or row["sector"] == target
        pd = clamp_rate(row["pd"] + (pd_shock if active else 0))
        lgd = clamp_rate(row["lgd"] + (lgd_shock if active else 0))
        ccf = clamp_rate(row["ccf"] + (ccf_shock if active else 0))
        base_ead = drawn + undrawn * row["ccf"] / 100
        ead = drawn + undrawn * ccf / 100
        base_loss = base_ead * row["pd"] * row["lgd"] / 10000
        expected_loss = ead * pd * lgd / 10000
        rows.append(dict(sector=row["sector"], active=active, ead=ead, pd=pd, lgd=lgd,
                         base_loss=base_loss, loss=expected_loss, delta=expected_loss-base_loss))
    total_ead = sum(r["ead"] for r in rows)
    for row in rows:
        row["weight_pct"] = 100 * row["ead"] / total_ead if total_ead else 0
    loss = sum(row["loss"] for row in rows)
    base_loss = sum(row["base_loss"] for row in rows)
    outside = sum(row["loss"] for row in rows if not row["active"])
    severity = sum(row["ead"] * row["lgd"] / 100 for row in rows if row["active"])
    remaining = budget - outside
    if remaining < 0:
        reverse_pd, reverse_status = None, "Other sectors already exceed the budget"
    elif severity == 0:
        reverse_pd, reverse_status = None, "No loss-bearing exposure in scope"
    elif remaining > severity:
        reverse_pd, reverse_status = None, "Budget beyond loss at 100% PD"
    else:
        reverse_pd, reverse_status = 100 * remaining / severity, "Reachable"
    return dict(rows=rows, ead=total_ead, loss=loss, base_loss=base_loss,
                delta=loss-base_loss, reverse_pd=reverse_pd, reverse_status=reverse_status)


def validation_fixtures(books):
    specimens = []
    for book in books:
        for name, defaults in PRESETS.items():
            for target in ("All", book["rows"][0]["sector"]):
                spec = dict(book=book["rows"], pd_shock=defaults[0], lgd_shock=defaults[1],
                            ccf_shock=defaults[2], target=target, budget=book["budget"])
                specimens.append(dict(book=book["key"], preset=name, input=spec,
                                      output=portfolio(**spec)))
    return specimens
