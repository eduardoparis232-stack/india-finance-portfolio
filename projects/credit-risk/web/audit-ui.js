
"use strict";
const modelNames={logistic:"Logistic regression",boosting:"Boosted trees"};
function santanderView(modeSelect){
  const portfolios=unique(D.bands.map(r=>r.portfolio)).sort();
  const ledger=U.value("ledger",portfolios,portfolios[0]);
  const rows=D.bands.filter(r=>r.portfolio===ledger).sort((a,b)=>a.band_order-b.band_order);
  const band=U.value("band",rows.map(r=>r.band),rows[1].band),v=rows.find(r=>r.band===band);
  const gap=v.average_pd!=null&&v.observed_rate!=null?v.observed_rate-v.average_pd:null;
  U.tableExport=["santander-pd-backtest.csv",rows.map(r=>({...r,source_url:sid.get(r.source_id).url}))];
  const body=head("Santander · PD backtest","2025 Pillar 3 · global prudential group · 12 non-overlapping bands")+metrics(
    metric("Average predicted PD",pct(v.average_pd),v.band+" bucket"),metric("Observed default",pct(v.observed_rate),fmt(v.defaults,0)+" of "+fmt(v.obligors,0)+" obligors"),metric("Observed minus PD",gap==null?"—":(gap>0?"+":"")+fmt(gap)+" pp","Selected band, one year"))+
    chart("Predicted and realised default","PD bands ordered from lowest to highest risk",rows.map(r=>r.band),[{name:"Average PD",values:rows.map(r=>r.average_pd)},{name:"Observed default",values:rows.map(r=>r.observed_rate)}])+
    `<div class="stack">${card("How to read the backtest",`<p>EU CR9 compares one year’s realised defaults with a rating system calibrated over a longer cycle. The table uses the published average PD. These retail memo classes represent the consolidated group and span several countries.</p><p class="meta">${sourceLink("SAN_CR9","Pillar 3 · retail CR9 rows")}</p>`)}</div>`+
    details("All 12 bands and counts",table(["PD band","Obligors","Defaults","Average PD","Observed"],rows.map(r=>[h(r.band),fmt(r.obligors,0),fmt(r.defaults,0),pct(r.average_pd),pct(r.observed_rate)]),true))+actions();
  return layout("Audit filters",modeSelect+selectField("ledger","Retail exposure class",portfolios,ledger)+selectField("band","PD band",rows.map(r=>r.band),band),"Reported counts and PDs are supplied by the bank.",body);
}
function calibrationBins(rows){
  const result=Array.from({length:10},(_,i)=>({label:(10*i)+"–"+(10*i+10)+"%",n:0,events:0,totalP:0}));
  for(const r of rows){const decile=result[Math.floor(r.bin/10)];decile.n+=r.n;decile.events+=r.positives;decile.totalP+=r.sum_probability;}
  return result.filter(r=>r.n).map(r=>({...r,expected:100*r.totalP/r.n,observed:100*r.events/r.n}));
}
function auditView(){
  const mode=U.value("mode",["india","benchmark","santander"],"india");
  const modeSelect=selectField("mode","Evidence",[["india","India · lender forecast"],["benchmark","Taiwan · repayment models"],["santander","Santander · Pillar 3"]],mode);
  if(mode==="india")return localModelView(modeSelect);
  if(mode==="santander")return santanderView(modeSelect);
  const model=U.value("model",Object.keys(modelNames),"boosting");
  const split=U.value("split",["validation","test"],"test");
  const defPolicy={cap:100,miss:5,alarm:1};
  const cap=split==="test"?defPolicy.cap:U.number("cap",100,0,1000);
  const miss=split==="test"?defPolicy.miss:U.number("miss",5,0,100);
  const alarm=split==="test"?defPolicy.alarm:U.number("alarm",1,0,100);
  const all=D.bins.filter(r=>r.model===model),valid=all.filter(r=>r.split==="validation"&&r.dimension==="all");
  const best=Engine.chooseThreshold(valid,cap,miss,alarm),manual=split==="validation"&&U.params.get("policy")==="manual";
  const t=manual?Math.round(U.number("cut",best,0,100)):best;
  const full=all.filter(r=>r.split===split),overall=full.filter(r=>r.dimension==="all");
  const dim=U.value("group",["sex","age"],"sex");
  const c=Engine.confusion(overall,t),rate=(k,n)=>n?100*k/n:null;
  const reviewPer1000=1000*c.reviews/c.n,fpPer1000=1000*c.fp/c.n;
  const groupNames=unique(full.filter(r=>r.dimension===dim).map(r=>r.subgroup)).sort();
  const sub=groupNames.map(name=>({name,...Engine.confusion(full.filter(r=>r.dimension===dim&&r.subgroup===name),t)}));
  const subtitle=split==="test"?"Locked test · policy fixed on validation":"Validation sandbox · explore cost and capacity";
  const controls=modeSelect+selectField("model","Model",Object.entries(modelNames),model)+selectField("split","Sample",[["test","Locked test"],["validation","Validation sandbox"]],split)+selectField("group","Audit breakdown",[["sex","Recorded sex"],["age","Age bands"]],dim)+(split==="validation"?(
    selectField("policy","Decision rule",[["optimise","Minimise error cost"],["manual","Choose a cutoff"]],manual?"manual":"optimise")+(manual?slider("cut","Flag scores ≥",t,0,100,1,"%"):
    numberField("cap","Review capacity / 1,000",cap,0,1000,1)+numberField("miss","Missed event cost",miss,0,100,1)+numberField("alarm","False flag cost",alarm,0,100,1))):"");
  const calibration=calibrationBins(overall);
  const candidates=D.modelMetrics.filter(r=>r.split===split);
  const scores=table(["Model","ROC AUC","Average precision","Brier score"],candidates.map(r=>[h(modelNames[r.model]||r.model),fmt(r.auc,3),fmt(r.ap,3),fmt(r.brier,3)]));
  const rates=table(["Group","Accounts","Flag rate","False-positive rate","Miss rate","95% CI · miss rate"],sub.map(r=>{
    const ci=Engine.wilson(r.fn,r.positives);
    return [h(r.name),fmt(r.n,0),pct(rate(r.reviews,r.n)),pct(rate(r.fp,r.n-r.positives)),pct(rate(r.fn,r.positives)),ci?fmt(100*ci[0],1)+"–"+fmt(100*ci[1],1)+"%":"—"];
  }),true);
  const exports=[{name:"All",...c},...sub].map(r=>({...r,model,split,threshold_pct:t,review_capacity_per_1000:cap,miss_cost:miss,false_alarm_cost:alarm,dimension:r.name==="All"?"all":dim,
     false_positive_rate_pct:rate(r.fp,r.n-r.positives),miss_rate_pct:rate(r.fn,r.positives),source_url:sid.get("UCI").url}));
  U.tableExport=["model-audit.csv",exports];
  const policyText=split==="test"?"The locked policy allows 100 reviews per 1,000 on validation, with costs of 5 for a missed event and 1 for a false flag. Realised test workload can differ.":manual?"A manual rule flags scores at or above the selected cutoff.":"The rule minimises missed-event and false-flag costs under the selected validation review capacity.";
  const featureNote=D.modelNotes||"The logistic and boosted-tree benchmarks use repayment and billing history. The model pipeline, feature list and numerical outputs ship with the source.";
  const ranking=D.drivers.slice().sort((a,b)=>model==="boosting"?b.gain-a.gain:Math.abs(b.coefficient)-Math.abs(a.coefficient));
  const drivers=table(["Feature",model==="boosting"?"Share of split gain":"Coefficient · standardised"],ranking.map(r=>[h(r.feature),model==="boosting"?pct(r.gain):fmt(r.coefficient,3)]));
  const body=head("Credit model audit",modelNames[model]+" · "+subtitle,"Model estimate","estimated")+metrics(
    metric("Reviews / 1,000",fmt(reviewPer1000,1),c.reviews+" accounts flagged"),
    metric("False flags / 1,000",fmt(fpPer1000,1),c.fp+" flagged without default"),
    metric("Defaults detected",pct(rate(c.tp,c.positives)),c.tp+" of "+c.positives+" events"))+
    chart("Do predicted probabilities match outcomes?","Average prediction and observed default grouped by fixed 10-point probability bands",calibration.map(r=>r.label),[{name:"Mean predicted",values:calibration.map(r=>r.expected)},{name:"Observed",values:calibration.map(r=>r.observed)}])+
    `<div class="gridy stack">${card("Decision at "+t+"%",`<p>${h(policyText)}</p><p class="meta">${fmt(c.n,0)} accounts · ${fmt(c.fn,0)} missed events · ${fmt(c.tn,0)} true negatives.</p>`)}${card("Model comparison",scores)}</div>`+
    `<section class="card stack"><h3>Error rates by ${dim==="sex"?"recorded sex":"age"}</h3>${rates}<p class="meta">Rates use their own denominators. Intervals use Wilson’s binomial method at the displayed rule. Small groups have wider intervals.</p></section>`+
    details("What drives the model?",drivers+'<p class="meta">Training-only summaries. Coefficients refer to pre-calibration log odds per training standard deviation. Gain measures reduction in training loss across fitted splits. Correlated variables may share attribution.</p>')+
    details("Calibration values",table(["Score band","Cases","Predicted","Observed"],calibration.map(r=>[r.label,fmt(r.n,0),pct(r.expected),pct(r.observed)])))+
    details("Model design and geographical scope",`<p>${h(featureNote)}</p><p class="footnote">Target: default on the following monthly payment. A single historical Taiwan cohort cannot establish performance in current Indian or Spanish underwriting. The public interface uses aggregated predictions. ${sourceLink("UCI","UCI dataset and licence")}</p>`)+actions();
  return layout("Audit filters",controls,"Research population: Taiwanese credit-card clients, 2005. Indian portfolios and the Kolkata trial are in their own consoles.",body);
}
