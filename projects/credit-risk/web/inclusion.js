
"use strict";
const dimLabels={total:"All adults",sex:"Sex",age:"Age",income:"Income",education:"Education",labour_force:"Labour force",residence:"Residence"};
const groupLabels={all:"All adults aged 15+",women:"Women",men:"Men","15_24":"Ages 15–24","25_plus":"Ages 25+",poorest_40:"Poorest 40%",richest_60:"Richest 60%",primary_or_less:"Primary or less",secondary_or_more:"Secondary or more",inside:"In the labour force",outside:"Outside the labour force",rural:"Rural",urban:"Urban"};
const indicatorLabels={account:"Account ownership",borrowed_formally:"Formal borrowing"};
function findexView(switcher){
  const indicator=U.value("indicator",Object.keys(indicatorLabels),"account"),dimension=U.value("dimension",Object.keys(dimLabels),"total");
  const subset=D.inclusion.filter(r=>r.indicator===indicator && r.dimension===dimension);
  const groups=unique(subset.map(r=>r.subgroup)),g=U.value("group",groups,groups.includes("women")?"women":groups[0]);
  const years=unique(subset.map(r=>String(r.year))).sort(),year=U.value("year",years,years.at(-1)),waves=years.filter(y=>y<=year);
  const cell=(c,y,group=g)=>subset.find(r=>r.country===c&&String(r.year)===y&&r.subgroup===group)?.value_pct??null;
  const india=cell("India",year),spain=cell("Spain",year),gap=india==null||spain==null?null:india-spain;
  const rows=["India","Spain"].flatMap(c=>waves.map(y=>({country:c,year:y,indicator,dimension,subgroup:g,percent_of_adults:cell(c,y),source_url:sid.get("FINDEX").url})));
  U.tableExport=["financial-inclusion.csv",rows];
  const filters=switcher+selectField("indicator","Indicator",Object.entries(indicatorLabels),indicator)+selectField("dimension","Breakdown",Object.entries(dimLabels),dimension)+selectField("group","Population",groups.map(k=>[k,groupLabels[k]||k]),g)+selectField("year","Survey wave",years.slice().reverse(),year);
  const description=indicator==="account"?"Share of adults with an account at a financial institution or a mobile-money account.":"Share of adults who borrowed formally, including through financial institutions, credit cards or mobile money, as measured in the relevant wave.";
  const values=table(["Survey wave","India","Spain"],waves.slice().reverse().map(y=>[y,cell("India",y)==null?"Unavailable":pct(cell("India",y)),cell("Spain",y)==null?"Unavailable":pct(cell("Spain",y))]));
  const body=head(indicatorLabels[indicator],"World Bank Global Findex · survey-weighted estimates","Survey estimate","estimated")+metrics(
    metric("India",pct(india),india==null?"Unavailable for this cell":year+" · "+groupLabels[g]),
    metric("Spain",pct(spain),spain==null?"Unavailable for this cell":year+" · "+groupLabels[g]),
    metric("India minus Spain",gap==null?"—":(gap>0?"+":"")+fmt(gap)+" pp",gap==null?"Both observations required":"Descriptive difference"))+
    chart("Survey waves",groupLabels[g]+" · % of adults in the selected group",waves,["India","Spain"].map(c=>({name:c,values:waves.map(y=>cell(c,y))})))+
    `<div class="gridy stack">${card("Survey definition",`<p>${h(description)}</p><p class="meta">Rates use the selected subgroup as denominator. No national credit scores or default outcomes are present.</p>`)}${card("Reading gaps",`<p>Some waves and populations have no comparable cell. Spain’s 2024 short questionnaire omits the formal-borrowing measure. Descriptive differences alone do not establish an effect.</p><p class="meta">${sourceLink("FINDEX","World Bank data and questionnaire")}</p>`)}</div>`+
    details("All plotted values",values)+actions();
  return layout("Inclusion filters",filters,"Compare national access or explore a local change in repayment terms.",body);
}
function kolkataView(switcher){
  const options=D.micro.map(r=>String(r.weeks)),weeks=U.value("weeks",options,"24"),adjust=U.value("adj",["strata","covariates"],"strata");
  const rows=D.micro.map(r=>{
    const effect=adjust==="strata"?r.effect_pp:r.adjusted_pp,se=adjust==="strata"?r.se_pp:r.adjusted_se;
    return {weeks:r.weeks,control:r.control_pct,effect,se,low:effect-1.96*se,high:effect+1.96*se,source_url:sid.get(r.source_id).url};
  });
  const point=rows.find(r=>String(r.weeks)===weeks);
  U.tableExport=["kolkata-term-experiment.csv",rows.map(r=>({...r,specification:adjust}))];
  const filters=switcher+selectField("weeks","Weeks after final due date",options,weeks)+selectField("adj","Specification",[["strata","Randomisation strata"],["covariates","Strata + controls"]],adjust);
  const detail=table(["Weeks","Control rate","Effect","Clustered SE","Approx. 95% CI"],rows.map(r=>[String(r.weeks),pct(r.control),fmt(r.effect)+" pp",fmt(r.se)+" pp",fmt(r.low)+" to "+fmt(r.high)+" pp"]),true);
  const body=head("A grace period in Kolkata","Microfinance field experiment · published Table 3","Trial estimate","estimated")+metrics(
    metric("Change in default","+"+fmt(point.effect)+" pp",weeks+" weeks after final due date"),metric("Control mean",pct(point.control),"Weekly repayment group"),metric("Randomised groups","169","845 women · Kolkata"))+
    card("What changed?",`<p>Borrowing groups were randomly assigned to begin repayments after two weeks (85 groups) or after a two-month grace period (84). The outcome counts clients who had still not repaid the full loan at the selected horizon after its final due date.</p><p class="note">Estimated intention-to-treat effect: <strong>+${fmt(point.effect)} pp</strong>. Approximate 95% interval: <strong>${fmt(point.low)} to ${fmt(point.high)} pp</strong>, using the published group-clustered standard error.</p>`)+
    `<div class="stack">${card("Horizon sensitivity",detail)}</div>`+
    details("Study design and reproducibility",`<p>The controls-adjusted and strata-only regressions are published estimates. The average for the observed treatment arm is a different estimand from a regression contrast plus the control mean. Generalisation is limited to comparable borrowers and loan contracts. ${D.trialReplication?h(D.trialReplication):"The release reconstructs the table and confidence intervals from the published article."}</p><p class="footnote">${sourceLink("KOLKATA","Field et al. · American Economic Review")} · <a href="https://doi.org/10.3886/E112672V1" target="_blank" rel="noopener">Replication deposit ↗</a></p>`)+actions();
  return layout("Study filters",filters,"Experimental evidence describes this sample and contract. The national survey uses a different population.",body);
}
function inclusionView(){
  const study=U.value("study",["findex","kolkata"],"findex");
  const switcher=selectField("study","Evidence",[["findex","Global Findex"],["kolkata","Kolkata loan trial"]],study);
  return study==="kolkata"?kolkataView(switcher):findexView(switcher);
}
