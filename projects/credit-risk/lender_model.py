"""Regularised one-quarter change benchmark for the CreditAccess Grameen disclosure history.

The sole predictor is the preceding quarterly change in reported GNPA (percentage points).
The target is the next quarterly change. The zero-intercept, one-variable ridge regression
shrinks towards persistence. Fixing the penalty in advance avoids tuning on seven test dates.
"""
from forecast import quarter_number

PENALTY=1.0  # one squared percentage point
MIN_HISTORY=8


def rolling_ridge(points, penalty=PENALTY):
    if penalty<=0:
        raise ValueError("A positive pre-specified shrinkage penalty is required")
    obs=sorted(points,key=lambda r:r["period"])
    out=[]
    for end in range(MIN_HISTORY,len(obs)):
        dates=[quarter_number(r["period"]) for r in obs[:end+1]]
        if any(b-a!=1 for a,b in zip(dates,dates[1:])):
            continue
        history=[r["value"] for r in obs[:end]]
        changes=[b-a for a,b in zip(history,history[1:])]
        x,y=changes[:-1],changes[1:]
        coefficient=sum(a*b for a,b in zip(x,y))/(sum(a*a for a in x)+penalty)
        prediction=max(0.0,min(100.0,history[-1]+coefficient*changes[-1]))
        target=obs[end]
        out.append(dict(period=target["period"],training_through=obs[end-1]["period"],
                        history_quarters=end,training_pairs=len(x),coefficient=coefficient,
                        actual=target["value"],ridge=prediction,persistence=history[-1],
                        trailing_mean=sum(history[-4:])/4,source_id=target["source_id"]))
    return out


def evaluate(rows):
    if not rows:return {}
    return {method:sum(100*abs(r["actual"]-r[method]) for r in rows)/len(rows)
            for method in ("ridge","persistence","trailing_mean")}
