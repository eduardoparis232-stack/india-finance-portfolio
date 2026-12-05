/* Pure functions shared by the browser and the Python/Node parity check. */
"use strict";
const Engine = (() => {
  function range(value, lo, hi) {
    if (!Number.isFinite(value) || value < lo || value > hi) throw new RangeError("Input outside the supported range");
    return value;
  }
  const clipped = n => Math.max(0, Math.min(100, n));
  const sum = (rows, get) => rows.reduce((a,r) => a+get(r), 0);
  function portfolio(spec) {
    const {book, pd_shock=0, lgd_shock=0, ccf_shock=0, target="All", budget=0} = spec;
    if (!book.length || book.length>8 || new Set(book.map(r=>r.sector)).size!==book.length ||
        (target!=="All" && !book.some(r=>r.sector===target))) throw new RangeError("Invalid portfolio or shock scope");
    range(budget,0,1e9);
    [pd_shock,lgd_shock,ccf_shock].forEach(v=>range(v,-100,100));
    const rows = book.map(r=>{
      [r.drawn,r.undrawn].forEach(v=>range(v,0,1e9));
      [r.pd,r.lgd,r.ccf].forEach(v=>range(v,0,100));
      const active = target==="All" || r.sector===target;
      const pd=clipped(r.pd+(active?pd_shock:0)), lgd=clipped(r.lgd+(active?lgd_shock:0));
      const ccf=clipped(r.ccf+(active?ccf_shock:0));
      const ead=r.drawn+r.undrawn*ccf/100;
      const base_loss=(r.drawn+r.undrawn*r.ccf/100)*r.pd*r.lgd/10000;
      const loss=ead*pd*lgd/10000;
      return {sector:r.sector,active,ead,pd,lgd,base_loss,loss,delta:loss-base_loss};
    });
    const ead=sum(rows,r=>r.ead), loss=sum(rows,r=>r.loss), base_loss=sum(rows,r=>r.base_loss);
    rows.forEach(r=>{r.weight_pct=ead?100*r.ead/ead:0;});
    const remaining = budget-sum(rows.filter(r=>!r.active),r=>r.loss);
    const severity = sum(rows.filter(r=>r.active),r=>r.ead*r.lgd/100);
    let reverse_status="Reachable", reverse_pd=null;
    if (remaining<0) reverse_status="Other sectors already exceed the budget";
    else if (!severity) reverse_status="No loss-bearing exposure in scope";
    else if (remaining>severity) reverse_status="Budget beyond loss at 100% PD";
    else reverse_pd=100*remaining/severity;
    return {rows,ead,loss,base_loss,delta:loss-base_loss,reverse_pd,reverse_status};
  }
  function confusion(bins,t) {
    if (!Number.isInteger(t) || t<0 || t>100) throw new RangeError("Invalid score threshold");
    const count=sum(bins,b=>b.n), positives=sum(bins,b=>b.positives);
    const flagged=bins.filter(b=>b.bin>=t);
    const reviews=sum(flagged,b=>b.n), tp=sum(flagged,b=>b.positives), fp=reviews-tp;
    return {n:count,positives,reviews,tp,fp,fn:positives-tp,tn:count-positives-fp};
  }
  function chooseThreshold(rows,capacity,missCost,alarmCost) {
    if(rows.some(r=>r.split!=="validation"||r.dimension!=="all")) throw new Error("Validation data required");
    let best=null;
    for(let t=0;t<=100;t++){
      const c=confusion(rows,t);
      if(!c.n || c.reviews*1000>capacity*c.n) continue;
      const cost=missCost*c.fn+alarmCost*c.fp;
      if(!best || cost<best.cost || (cost===best.cost && c.reviews<=best.reviews))
        best={t,cost,reviews:c.reviews};
    }
    if(!best) throw new Error("Validation data unavailable");
    return best.t;
  }
  function wilson(k,n) {
    if(!n) return null;
    const z=1.959963984540054,p=k/n,den=1+z*z/n;
    const center=(p+z*z/(2*n))/den,half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/den;
    return [Math.max(0,center-half),Math.min(1,center+half)];
  }
  return {portfolio, confusion, chooseThreshold, wilson};
})();
if (typeof module!=="undefined" && module.exports) module.exports=Engine;
