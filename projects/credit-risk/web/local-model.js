
"use strict";
function localModelView(modeSelect){
  const periods=D.lenderForecasts.map(r=>r.period),end=U.value("at",periods,periods.at(-1));
  const rows=D.lenderForecasts.filter(r=>r.period<=end),last=rows.at(-1);
  const names={ridge:"Ridge on quarterly change",persistence:"Repeat last quarter",trailing_mean:"Mean of four quarters"};
  const method=U.value("method",Object.keys(names),"ridge");
  const err=k=>100*rows.reduce((s,r)=>s+Math.abs(r.actual-r[k]),0)/rows.length;
  const delta=err(method)-err("persistence");
  const history=table(["Quarter","Training through","Observed","Ridge","Last value","4Q mean"],rows.slice().reverse().map(r=>[h(dateLabel(r.period)),h(dateLabel(r.training_through)),pct(r.actual),pct(r.ridge),pct(r.persistence),pct(r.trailing_mean)]),true);
  U.tableExport=["creditaccess-model-backtest.csv",rows.map(r=>({...r,source_url:sid.get(r.source_id).url}))];
  const chartHtml=chart("Forecast versus issuer disclosure","Gross NPA as a percentage of loans · forecasts use earlier quarters only",rows.map(r=>dateLabel(r.period)),[{name:"Observed gross NPA",values:rows.map(r=>r.actual)},{name:names[method],values:rows.map(r=>r[method])}]);
  return layout("Audit filters",modeSelect+selectField("method","Forecast method",Object.entries(names),method)+selectField("at","Holdouts through",periods.slice().reverse().map(d=>[d,dateLabel(d)]),end),
    "This model forecasts an Indian lender’s portfolio-level gross NPA. Account-level model errors are available in the repayment benchmark.",
    head("An Indian lender’s next quarter","CreditAccess Grameen · expanding-window backtest","Model estimate","estimated")+metrics(
      metric("Mean absolute error",fmt(err(method),1)+" bp",rows.length+" holdout quarter"+(rows.length===1?"":"s")),
      metric("Difference vs last value",(delta>0?"+":"")+fmt(delta,1)+" bp","Lower error is better"),
      metric("Latest prediction",pct(last[method]),"Observed "+pct(last.actual)))+chartHtml+
    `<div class="gridy stack">${card("Same dates, three methods",table(["Forecast","Error · bp"],Object.keys(names).map(k=>[h(names[k]),fmt(err(k))])))}${card("What did the model learn?",`<p>Last observed gross NPA plus a fitted fraction of the previous quarter’s change. The latest fitted coefficient is <strong>${fmt(last.coefficient,3)}</strong>, using ${last.training_pairs} lagged change pairs through ${h(dateLabel(last.training_through))}.</p><p class="meta">A coefficient of zero reproduces the last-value baseline. ${sourceLink(last.source_id,"Observed outcome")}</p>`)}</div>`+
    details("Walk-forward observations",history)+details("Estimation and limitations",`<p>Ridge regression on quarterly changes uses no intercept and a fixed penalty of 1 squared percentage point. The first eight observations initialise the model. At each origin, all fitting and all three forecasts use only already-ended quarters. Predictions are bounded to 0–100%. The results use reported quarterly outcomes, with publication lag and a small sample. These holdouts cannot establish the value of the model on other lenders.</p>`)+actions());
}
