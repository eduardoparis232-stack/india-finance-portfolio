"""Audit precomputed out-of-sample risk scores at integer probability thresholds."""
from math import sqrt


def confusion(bins, threshold):
    if not isinstance(threshold, int) or not 0 <= threshold <= 100:
        raise ValueError("Threshold must be an integer from 0 to 100")
    count = sum(r["n"] for r in bins)
    events = sum(r["positives"] for r in bins)
    flagged = [r for r in bins if r["bin"] >= threshold]
    reviews = sum(r["n"] for r in flagged)
    tp = sum(r["positives"] for r in flagged)
    fp = reviews - tp
    return dict(n=count, positives=events, reviews=reviews, tp=tp, fp=fp,
                fn=events-tp, tn=count-events-fp)


def choose_threshold(validation_bins, capacity=100, miss_cost=5, false_alarm_cost=1):
    """Optimise on validation data. Capacity is a whole number of reviews per 1,000."""
    if any(r["split"] != "validation" or r["dimension"] != "all" for r in validation_bins):
        raise ValueError("Choose policy on overall validation scores only")
    if not 0 <= capacity <= 1000 or min(miss_cost, false_alarm_cost) < 0:
        raise ValueError("Invalid resource or cost assumption")
    candidates = []
    for t in range(101):
        c = confusion(validation_bins, t)
        if c["n"] and 1000*c["reviews"] <= capacity*c["n"]:
            cost = miss_cost*c["fn"] + false_alarm_cost*c["fp"]
            candidates.append((cost, c["reviews"], -t, t))
    if not candidates:
        raise ValueError("No validation observations")
    return min(candidates)[-1]


def wilson(successes, trials):
    """95% Wilson score interval for a fixed-rule binomial rate."""
    if not trials:
        return None
    z = 1.959963984540054
    p = successes/trials
    denom = 1+z*z/trials
    center = (p+z*z/(2*trials))/denom
    half = z*sqrt(p*(1-p)/trials + z*z/(4*trials*trials))/denom
    return max(0,center-half), min(1,center+half)
