
"use strict";
function historyStats(series,cutoff){
  const forecasts=D.forecasts.filter(r=>r.series===series && r.period<=cutoff);
  if(!forecasts.length)return "";
  const mae=field=>forecasts.reduce((a,r)=>a+100*Math.abs(r.actual_pct-r[field]),0)/forecasts.length;
  return card("Would a simple forecast have worked?",
    `<p>One quarter ahead, using the four preceding observations available at each origin.</p>${table(["Method","Mean absolute error"],[["Repeat last quarter",fmt(mae("last_quarter"))+" bp"],["Mean of last four quarters",fmt(mae("trailing_mean"))+" bp"]])}<p class="meta">${forecasts.length} holdout quarters through ${h(dateLabel(cutoff))}. One basis point is 0.01 percentage points.</p>`);
}
function companyView(issuer){
  const rows=D.companies.filter(r=>r.issuer===issuer), periods=unique(rows.map(r=>r.period)).sort();
  const period=U.value("at",periods,periods.at(-1)), window=periods.filter(d=>d<=period);
  const point=(d,m)=>rows.find(r=>r.period===d&&r.measure===m);
  const now=point(period,"Gross NPA ratio"),prev=point(window.at(-2),"Gross NPA ratio");
  const micro=issuer==="CreditAccess Grameen",alt=micro?point(period,"Portfolio at risk >90 days"):point(period,"Gross NPA balance");
  const book=micro?(point(period,"GLP")||point(period,"AUM")):point(period,"Gross advances");
  const chartSeries=[{name:"Gross NPA",values:window.map(d=>point(d,"Gross NPA ratio").value)}];
  if(micro)chartSeries.push({name:"Portfolio at risk >90 days",values:window.map(d=>point(d,"Portfolio at risk >90 days").value)});
  const loc=micro?"India · listed microfinance lender · consolidated disclosures":"India-headquartered bank · standalone, including overseas branches";
  const delta=prev?Math.round((now.value-prev.value)*100):null;
  const exportRows=rows.filter(r=>r.period<=period).map(r=>({...r,source_url:sid.get(r.source_id).url}));
  U.tableExport=["company-history.csv",exportRows];
  const chartHtml=chart("Asset quality over time",micro?"Quarter-end, as disclosed by the issuer":"Financial year ending 31 March",window.map(dateLabel),chartSeries);
  const numericTable=table(["Period","Gross NPA",micro?"PAR >90 days":"Gross NPA · ₹ crore",micro?"GLP / AUM · ₹ crore":"Gross advances · ₹ crore","Filing"],window.slice().reverse().map(d=>{
    const a=point(d,"Gross NPA ratio"),b=point(d,micro?"Portfolio at risk >90 days":"Gross NPA balance");
    const c=micro?(point(d,"GLP")||point(d,"AUM")):point(d,"Gross advances");
    return [h(dateLabel(d)),pct(a.value),micro?pct(b.value):fmt(b.value,2),fmt(c.value,0)+(micro?" "+h(c.measure):""),sourceLink(a.source_id,"Report")+(c.source_id!==a.source_id?" · "+sourceLink(c.source_id,"Balances"):"")];
  }),true);
  const note=micro?"The lender reports gross Stage III and portfolio at risk over 90 days on different definitions. Gross loan portfolio (GLP) changes to assets under management (AUM) in March 2026. AUM can include assigned assets.":"Gross NPA is a stock as a share of gross advances. HDFC’s March 2026 gross advances are rounded at source. The raw schedule records the published precision.";
  const page=head(issuer,loc)+metrics(metric("Gross NPA",pct(now.value),"At "+dateLabel(period)),
    metric(micro?"PAR >90 days":"Gross NPA balance",micro?pct(alt.value):"₹"+fmt(alt.value,0)+(alt.unit==="INR crore"?" cr":""),micro?"Issuer’s 90-day measure":"Stock in ₹ crore"),
    metric("Change in gross NPA",delta===null?"—":(delta>0?"+":"")+delta+" bp",micro?"From previous quarter":"From previous annual close"))+chartHtml+
    `<div class="gridy stack">${card("Reporting perimeter",`<p>${h(note)}</p><p class="meta">Selected filing · ${sourceLink(now.source_id,period)}</p>`)}${micro?historyStats(issuer,period)||card("Forecast sample","At least five consecutive quarters are required."):card("Balance sheet",`<p>Gross advances of <strong>₹${fmt(book.value,0)} crore</strong> at the selected date.</p><p class="meta">${sourceLink(book.source_id,"Asset quality schedule")}</p>`)}</div>`+
    details("Observations and source documents",numericTable)+actions();
  return {page,filters:selectField("at","Observation date",periods.slice().reverse().map(d=>[d,dateLabel(d)]),period)};
}
function sectorView(country){
  const base=D.sectors.filter(r=>r.country===country),india=country==="India";
  const measure=india?U.value("measure",["ratio","balance"],"ratio"):"ratio";
  const scope=base.filter(r=>measure==="balance"?r.credit!==null:r.npl_pct!==null);
  const labels=unique(scope.map(r=>r.sector)).sort(), def=india?"Agriculture":"All productive activities";
  const selected=U.value("sector",labels,def), rows=scope.filter(r=>r.sector===selected).sort((a,b)=>a.period.localeCompare(b.period));
  const options=rows.map(r=>r.period),period=U.value("at",options,options.at(-1)),v=rows.find(r=>r.period===period);
  const window=rows.filter(r=>r.period<=period),balance=measure==="balance", val=r=>balance?r.credit:r.npl_pct, src=r=>balance?r.balance_source:r.risk_source;
  const sibling=scope.filter(r=>r.period===period),total=sibling.find(r=>r.sector==="All productive activities");
  const share=total?.credit?100*v.credit/total.credit:null;
  U.tableExport=["sector-history.csv",window.map(r=>({...r,source_url:sid.get(src(r)).url}))];
  const chartHtml=chart(balance?"Outstanding credit":"Reported problem loans",balance?"Reporting dates and original units · ₹ crore":"Share of outstanding credit · %",window.map(r=>dateLabel(r.period)),[{name:balance?"Credit outstanding":india?"Gross NPA ratio":"Doubtful credit ratio",values:window.map(val),breaks:india&&!balance?[window.findIndex(r=>r.period==="2023-09-30")]:[]}],balance?"INR crore":"%");
  const note=india?(balance?"RBI sectoral deployment of bank credit covers selected reporting banks. Reporting dates can fall before calendar month-end. Outstanding balances and the Financial Stability Report use different populations.":"The RBI’s GNPA series changes coverage in September 2023 when the source includes small finance banks. The chart breaks at that point. The March 2026 observation is provisional."):
    "Banco de España table 4.18 covers resident businesses and sole proprietors. Trade & repairs sits within Services. The ratio is 100 × doubtful credit / outstanding credit. Figures use € millions.";
  const breakdown=sibling.filter(r=>r.sector!=="All productive activities").sort((a,b)=>val(b)-val(a));
  const max=Math.max(...breakdown.map(val),1);
  const bars=`<div class="flatbars">${breakdown.map(r=>`<div class="bar-row"><span>${h(r.sector)}</span><div class="bar-track"><i style="width:${100*val(r)/max}%"></i></div><strong>${balance?fmt(val(r),0):pct(val(r))}</strong></div>`).join("")}</div>`;
  const result=head(country+" · "+selected,india?"Reserve Bank of India · sector disclosures":"Banco de España · credit by activity")+metrics(
    metric(balance?"Outstanding credit":india?"Gross NPA":"Doubtful ratio",balance?fmt(v.credit/100000,2)+"L cr":pct(v.npl_pct),balance?"1 lakh crore = 100,000 crore":dateLabel(period)),
    metric(india?"Reporting points":"Outstanding",india?String(window.length):"€"+fmt(v.credit/1000,1)+"bn",india?"In the selected history":"Billions of euros"),
    metric(india?"Activity coverage":"Share of productive credit",india?String(sibling.length):pct(share),india?"Activities at selected date":"Within table 4.18"))+chartHtml+
    `<div class="gridy stack">${card("Sector comparison",bars)}${card("Interpretation",`<p>${h(note)}</p><p class="meta">${sourceLink(src(v),"Primary source")} · ${h(v.period)}</p>`)}</div>`+
    (!india?`<div class="stack">${historyStats("Spain · "+selected,period)}</div>`:"")+
    details("Values and original disclosure",table(["Observation","Ratio","Outstanding","Doubtful","Source"],window.slice().reverse().map(r=>[h(r.period),pct(r.npl_pct),r.credit==null?"—":fmt(r.credit,0)+" "+h(unitName(r.balance_unit)),r.doubtful==null?"—":fmt(r.doubtful,0),sourceLink(src(r),"Open")]),true))+actions();
  return {page:result,filters:(india?selectField("measure","Series",[["ratio","Gross NPA ratio"],["balance","Credit outstanding"]],measure):"")+selectField("sector","Activity",labels,selected)+selectField("at","Observation date",options.slice().reverse().map(d=>[d,d]),period)};
}
function portfolioView(){
  const names=["CreditAccess Grameen","HDFC Bank","ICICI Bank","India · sectors","Spain · sectors"];
  const selection=U.value("book",names,names[0]);
  const {page,filters}=selection.endsWith("· sectors")?sectorView(selection.split(" ·")[0]):companyView(selection);
  return layout("Portfolio filters",selectField("book","Institution or market",names,selection)+filters,
    "Stock measures are taken from public filings. For Santander’s PD backtest, open <a href='#models?mode=santander'>Model audit</a>.",page);
}
