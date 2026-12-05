"""Train two explainable repayment benchmarks on the public UCI cohort using NumPy.

Run from any directory: python model/train.py. Only the training partition supplies
feature scaling, threshold candidates and model coefficients. A dedicated calibration
partition estimates the two-parameter sigmoid for each fitted model.
"""
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path

import numpy as np

HERE=Path(__file__).resolve().parent
OUT=HERE.parent/"data/model"
INPUT=HERE/"input/uci_credit.csv.gz"
DIGEST="a0f0ab49d6326671d6cd83be5c88dcf18007025fe9a53ecd699119c871176ca1"
FEATURES=("Log credit limit","Latest repayment status","Worst six-month status","Months at least two periods late",
          "Latest utilisation","Mean six-month utilisation","Change in utilisation","Recent payment / credit limit",
          "Mean payment / credit limit","Months with zero payment")
LABELS=("train","calibration","validation","test")


def data():
    binary=gzip.decompress(INPUT.read_bytes())
    if hashlib.sha256(binary).hexdigest()!=DIGEST:raise ValueError("UCI input checksum changed")
    raw=list(csv.DictReader(io.StringIO(binary.decode())))
    if len(raw)!=30000 or len({r["ID"] for r in raw})!=30000:raise ValueError("Invalid cohort")
    def column(k):
        values=np.array([float(r[k]) for r in raw])
        if not np.all(np.isfinite(values)) or not np.all(values==np.trunc(values)):
            raise ValueError(f"{k} is not integer-valued")
        return values.astype(np.int64)
    status=np.column_stack([column(k) for k in ("PAY_0","PAY_2","PAY_3","PAY_4","PAY_5","PAY_6")])
    limit=column("LIMIT_BAL")
    if min(limit)<=0:raise ValueError("Credit limit must be positive for scaling")
    bills=np.column_stack([column("BILL_AMT"+str(i)) for i in range(1,7)])/limit[:,None]
    pays=np.column_stack([column("PAY_AMT"+str(i)) for i in range(1,7)])/limit[:,None]
    X=np.column_stack([np.log1p(limit),status[:,0],status.max(axis=1),(status>=2).sum(axis=1),
        bills[:,0],bills.mean(axis=1),bills[:,0]-bills[:,-1],pays[:,0],pays.mean(axis=1),(pays==0).sum(axis=1)])
    y=column("default.payment.next.month")
    if y.sum()!=6636:raise ValueError("Unexpected event count")
    return X,y,column("ID"),column("SEX"),column("AGE")


def partitions(ids,y):
    # A stable per-ID hash randomises within each outcome, independently of row order or library RNG.
    out=np.empty(len(y),dtype="U12")
    for value in (0,1):
        ordered=sorted(np.flatnonzero(y==value),key=lambda i:hashlib.sha256(
            ("risk-lab-v1/"+str(ids[i])).encode()).digest())
        bounds=[0]+[round(len(ordered)*v) for v in (.6,.7,.85)]+[len(ordered)]
        for label,a,b in zip(LABELS,bounds[:-1],bounds[1:]):
            out[ordered[a:b]]=label
    return out


def sigmoid(z):
    return 1/(1+np.exp(-np.clip(z,-40,40)))


def logit(X,y,l2):
    A=np.column_stack([np.ones(len(X)),X])
    penalty=np.full(A.shape[1],l2);penalty[0]=0
    beta=np.zeros(A.shape[1])
    for _ in range(60):
        prob=sigmoid(A@beta)
        grad=A.T@(prob-y)+penalty*beta
        curvature=(A.T*(prob*(1-prob)))@A+np.diag(penalty)
        step=np.linalg.solve(curvature,grad)
        beta-=step
        if np.max(np.abs(step))<1e-8:break
    return beta


def stumps(X,y,rounds=120,rate=.08,min_leaf=150):
    """Newton updates for binomial loss. Candidate splits are training quantiles."""
    candidates=[np.unique(np.quantile(X[:,j],np.linspace(0,1,25)))[1:-1] for j in range(X.shape[1])]
    coded=[np.searchsorted(q,X[:,j],side="left") for j,q in enumerate(candidates)]
    counts=[np.cumsum(np.bincount(b,minlength=len(q)+1))[:-1] for b,q in zip(coded,candidates)]
    intercept=float(np.log(y.mean()/(1-y.mean())))
    score=np.full(len(y),intercept)
    trees=[]
    for _ in range(rounds):
        p=sigmoid(score)
        grad=y-p
        hessian=p*(1-p)
        G,H=grad.sum(),hessian.sum()
        best_gain=0.0;winner=None
        for j,(b,q,left_n) in enumerate(zip(coded,candidates,counts)):
            if not len(q):continue
            g=np.cumsum(np.bincount(b,weights=grad,minlength=len(q)+1))[:-1]
            v=np.cumsum(np.bincount(b,weights=hessian,minlength=len(q)+1))[:-1]
            gain=g*g/(v+1)+(G-g)**2/(H-v+1)-G*G/(H+1)
            gain[(left_n<min_leaf)|((len(y)-left_n)<min_leaf)]=-np.inf
            split=int(np.argmax(gain))
            if gain[split]>best_gain:
                best_gain=float(gain[split])
                winner=(j,float(q[split]),float(rate*g[split]/(v[split]+1)),
                        float(rate*(G-g[split])/(H-v[split]+1)),best_gain)
        if winner is None:break
        j,t,lo,hi,_=winner
        score+=np.where(X[:,j]<=t,lo,hi)
        trees.append(winner)
    return intercept,trees


def ranking(y,p):
    order=np.argsort(-p,kind="stable")
    s=p[order];labels=y[order]
    ends=np.r_[np.flatnonzero(s[1:]!=s[:-1]),len(s)-1]
    tp=np.cumsum(labels)[ends];fp=ends+1-tp
    tpr=np.r_[0,tp/tp[-1]];fpr=np.r_[0,fp/fp[-1]]
    auc=float(np.sum((tpr[1:]+tpr[:-1])*np.diff(fpr)/2))
    ap=float(np.sum(np.diff(tpr)*tp/(tp+fp)))
    return auc,ap,float(np.mean((p-y)**2))


def save_csv(path,columns,rows):
    with path.open("w",encoding="utf-8",newline="") as out:
        w=csv.writer(out,lineterminator="\n")
        w.writerow(columns);w.writerows(rows)


def main():
    X,y,ids,sex,age=data()
    subset=partitions(ids,y)
    tr=subset=="train";cal=subset=="calibration"
    # Winsorise each feature at train-only 1st/99th percentiles to limit extreme balances.
    lower,upper=np.quantile(X[tr],[.01,.99],axis=0)
    X=np.clip(X,lower,upper)
    mean,std=X[tr].mean(axis=0),X[tr].std(axis=0)
    std[std==0]=1
    Z=(X-mean)/std
    beta=logit(Z[tr],y[tr],l2=8.)
    intercept,trees=stumps(X[tr],y[tr])
    tree_logits=np.full(len(X),intercept)
    gains=np.zeros(X.shape[1])
    for j,t,lo,hi,gain in trees:
        tree_logits+=np.where(X[:,j]<=t,lo,hi)
        gains[j]+=gain
    audit=[("all","all",np.ones(len(y),dtype=bool)),("sex","female",sex==2),("sex","male",sex==1),
           ("age","21-34",age<35),("age","35-49",(age>=35)&(age<50)),("age","50+",age>=50)]
    metrics=[];bins=[];calibrators={}
    for name,predictor in (("logistic",beta[0]+Z@beta[1:]),("boosting",tree_logits)):
        calibration=logit(predictor[cal,None],y[cal],l2=.01)
        calibrators[name]=calibration.tolist()
        p=sigmoid(calibration[0]+calibration[1]*predictor)
        bucket=np.clip(np.floor(100*p).astype(int),0,99)
        for label in ("validation","test"):
            sample=subset==label
            auc,ap,brier=ranking(y[sample],p[sample])
            metrics.append((name,label,int(sample.sum()),int(y[sample].sum()),auc,ap,brier))
            for dim,group,mask in audit:
                select=sample&mask
                n=np.bincount(bucket[select],minlength=100)
                events=np.bincount(bucket[select],weights=y[select],minlength=100)
                probability=np.bincount(bucket[select],weights=p[select],minlength=100)
                for k in range(100):
                    if n[k]:bins.append((name,label,dim,group,k,int(n[k]),int(events[k]),float(probability[k])))
    OUT.mkdir(parents=True,exist_ok=True)
    save_csv(OUT/"model_metrics.csv",("model","split","n","events","roc_auc","average_precision","brier"),metrics)
    save_csv(OUT/"model_histogram.csv",("model","split","dimension","group","bin","n","positives","sum_probability"),bins)
    save_csv(OUT/"model_drivers.csv",("feature","logistic_coefficient","boost_gain_pct"),
             [(name,float(b),float(100*g/gains.sum())) for name,b,g in zip(FEATURES,beta[1:],gains)])
    fit={"features":FEATURES,"clip_low":lower.tolist(),"clip_high":upper.tolist(),
         "train_mean":mean.tolist(),"train_std":std.tolist(),"logistic_coefficients":beta.tolist(),
         "boost_intercept":intercept,"stumps":trees,"sigmoid_calibrators":calibrators,
         "split_counts":{label:{"n":int((subset==label).sum()),"events":int(y[subset==label].sum())} for label in LABELS}}
    (OUT/"fitted_model.json").write_text(json.dumps(fit,indent=2,ensure_ascii=False)+"\n",encoding="utf-8",newline="\n")
    print("Cohort",len(y),"events",y.sum(),"fitted stumps",len(trees))
    for line in metrics:print(*line)


if __name__=="__main__":
    main()
