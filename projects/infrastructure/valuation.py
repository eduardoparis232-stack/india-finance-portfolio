"""Cash-flow screens in INR crore. All public inputs live in data/, not in this module."""

from math import isfinite

CRORE = 10_000_000
SCENARIOS = ("Downside", "Base", "Upside")
THRESHOLD_UNITS = {
    "sify": "stabilised occupancy",
    "cms": "cash margin on incremental sales",
    "pacs": "annual benefit per active society",
}


def present_value(flows, rate):
    """Period zero is today. All other cash flows occur at year end."""
    return sum(amount / (1 + rate) ** year for year, amount in enumerate(flows))


def conventional_irr(flows):
    """Return the unique IRR only for an initial outflow and subsequent inflows."""
    if not flows or flows[0] >= 0 or min(flows[1:], default=0) < 0 or max(flows[1:], default=0) == 0:
        return None
    lower, upper = -0.90, 1.0
    while present_value(flows, upper) > 0 and upper < 1024:
        upper *= 2
    if present_value(flows, lower) * present_value(flows, upper) > 0:
        return None
    for _ in range(85):
        middle = (lower + upper) / 2
        if present_value(flows, middle) > 0:
            lower = middle
        else:
            upper = middle
    return (lower + upper) / 2


def line(year, benefit=0.0, operating=0.0, investment=0.0, working=0.0):
    # Outflows occupy positive cost columns. Release of working capital is negative.
    return {"year": year, "benefit_cr": benefit, "operating_cost_cr": operating,
            "investment_cr": investment, "working_capital_cr": working,
            "net_cr": benefit - operating - investment - working}


def sify_ledger(f, p, delay, fx, driver=None):
    capacity = f["sify_mw"]
    initial_cost = capacity * p["cost_per_mw"]
    initial_fx_cost = initial_cost * (1 + p["import_share"] * fx)
    occupancy = p["occupancy"] if driver is None else driver
    rows = [line(0, investment=initial_fx_cost)]
    for year in range(1, int(p["life"]) + 1):
        operating_year = year - delay
        if operating_year <= 0:
            rows.append(line(year))
            continue
        ramp = (0.60, 0.80)[operating_year - 1] if operating_year <= 2 else 1.0
        billed = capacity * 1000 * occupancy * ramp * p["rent"] * 12 / CRORE
        costs = billed * (1 - p["cash_margin"])
        rows.append(line(year, billed, costs, initial_cost * p["maintenance"]))
    return rows


def cms_ledger(f, p, delay, fx, driver=None):
    years = int(f["cms_years"])
    income = f["cms_incremental"] * p["realisation"] / years
    peer_margin = f["cms_segment_result"] / f["cms_segment_revenue"]
    margin = peer_margin * p["margin_multiplier"] if driver is None else driver
    setup = f["cms_atms"] * p["setup_per_atm"] / CRORE
    setup *= 1 + p["import_share"] * fx
    working = income * p["wc_days"] / 365
    rows = [line(0, investment=setup, working=working)]
    for year in range(1, years + 1):
        billed = income if year > delay else 0
        recovery = -working if year == years else 0
        rows.append(line(year, billed, billed * (1 - margin), working=recovery))
    return rows


def pacs_ledger(f, p, delay, fx, driver=None):
    live_units = min(f["pacs_approved"], f["pacs_live"] * p["coverage_multiplier"])
    benefit_per_unit = p["benefit_per_unit"] if driver is None else driver
    setup = f["pacs_budget"] * (1 + p["import_share"] * fx)
    rows = [line(0, investment=setup)]
    for year in range(1, int(p["life"]) + 1):
        if year <= delay:
            rows.append(line(year))
        else:
            rows.append(line(year, live_units * benefit_per_unit / CRORE,
                             live_units * p["support_per_unit"] / CRORE))
    return rows


CALCULATORS = {"sify": sify_ledger, "cms": cms_ledger, "pacs": pacs_ledger}
PARAMETERS = {
    "sify": {"cost_per_mw", "occupancy", "rent", "cash_margin", "maintenance", "life", "hurdle", "import_share"},
    "cms": {"realisation", "margin_multiplier", "setup_per_atm", "wc_days", "hurdle", "import_share"},
    "pacs": {"coverage_multiplier", "benefit_per_unit", "support_per_unit", "life", "hurdle", "import_share"},
}


def evaluate(memo_id, facts, params, delay=0, fx_shock=0):
    if delay not in (0, 1) or fx_shock not in (0, 10, 20):
        raise ValueError("Choose a supported delay and currency stress")
    if set(params) != PARAMETERS[memo_id]:
        raise ValueError(f"Missing or unexpected assumptions for {memo_id}")
    if any(not isfinite(v) or v < 0 for v in params.values()):
        raise ValueError("Assumptions must be finite and non-negative")
    for key in ("hurdle", "cash_margin", "occupancy", "maintenance", "import_share"):
        if key in params and params[key] > 1:
            raise ValueError(f"{memo_id}: {key} must be a fraction")
    if "life" in params and (not 2 <= params["life"] <= 60 or params["life"] != int(params["life"])):
        raise ValueError("The useful life must be a whole number from 2 to 60")
    calculator = CALCULATORS[memo_id]
    rate, fx = params["hurdle"], fx_shock / 100
    rows = calculator(facts, params, delay, fx)
    for row in rows:
        row["present_cr"] = row["net_cr"] / (1 + rate) ** row["year"]
    flows = [row["net_cr"] for row in rows]
    npv = present_value(flows, rate)

    # Each chosen driver enters its model linearly. Solve NPV(driver) = 0
    # leaving capacity uncapped, so a requirement above 100% stays visible.
    step = 100_000 if memo_id == "pacs" else 1.0
    def value_at(driver):
        ledger = calculator(facts, params, delay, fx, driver)
        return present_value([r["net_cr"] for r in ledger], rate)

    zero_value = value_at(0)
    value_change = value_at(step) - zero_value
    threshold = -zero_value * step / value_change if value_change > 0 else None
    irr = None if memo_id == "pacs" else conventional_irr(flows)
    return {"npv_cr": npv, "irr": irr, "threshold": threshold, "cashflows": rows}
