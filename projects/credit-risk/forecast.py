"""Walk forward over complete quarter windows using only lagged observations."""
from datetime import date
from statistics import mean


def quarter_number(period):
    d = date.fromisoformat(period)
    return 4 * d.year + (d.month - 1) // 3


def walk_forward(series, points):
    """Compare last-value persistence with a four-quarter moving average, in percentage units."""
    ordered = sorted(points, key=lambda x: x["period"])
    result = []
    for end in range(4, len(ordered)):
        window = ordered[end-4:end+1]
        quarters = [quarter_number(row["period"]) for row in window]
        if quarters != list(range(quarters[0], quarters[0]+5)):
            continue
        target = window[-1]
        result.append(dict(series=series, period=target["period"], actual_pct=target["value"],
                           last_quarter=window[-2]["value"],
                           trailing_mean=mean(item["value"] for item in window[:-1]),
                           source_id=target["source_id"]))
    return result
