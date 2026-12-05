"use strict";

const data = window.RESEARCH;
const view = document.getElementById("view");
const hero = document.getElementById("hero");
const byId = (rows, key) => Object.fromEntries(rows.map(row => [row[key], row]));
const projects = byId(data.projects, "project_id");
const sources = byId(data.sources, "source_id");
const memos = byId(data.memos, "memo_id");
const facts = byId(data.facts, "fact_id");
const register = data.projects.filter(row => row.category === "Pipeline");
const filter = {search: "", sector: "", status: "", page: 0};
const controls = {scenario: "Base", delay: 0, fx: 0};
const pageSize = 6;
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function number(value, digits=0) {
  return new Intl.NumberFormat("en-GB",{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(value);
}
function dateText(value, year=true) {
  return value ? new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:year?"numeric":undefined,timeZone:"UTC"}).format(new Date(value+"T00:00:00Z")) : "—";
}
function linkSource(id, label) {
  const s = sources[id];
  return '<a class="linksoft" target="_blank" rel="noopener" href="'+safe(s.url)+'">'+safe(label || s.publisher)+'</a>';
}
function head(kicker,title,description,action="") {
  return '<div class="pagehead"><div><p class="kicker">'+safe(kicker)+'</p><h2>'+safe(title)+'</h2><p>'+safe(description)+'</p></div>'+action+'</div>';
}
function download(path,label,primary=false) {
  return '<a class="action'+(primary?' primary':'')+'" download href="'+safe(path)+'">'+safe(label)+'</a>';
}
function box(title,body) {return '<section class="box"><h3>'+safe(title)+'</h3><p>'+body+'</p></section>';}
function option(value,label,current) {return '<option value="'+safe(value)+'"'+(String(value)===String(current)?' selected':'')+'>'+safe(label)+'</option>';}
function selectField(id,label,options,current) {
  return '<label class="field">'+safe(label)+'<select id="'+id+'">'+options.map(x=>option(x[0],x[1],current)).join("")+'</select></label>';
}
function badge(status) {
  return '<span class="badge'+(status==="Dated notice"?'':' watch')+'">'+safe(status)+'</span>';
}
function valuation(caseId,scenario,delay,fx) {
  return data.valuations.find(v=>v.memo_id===caseId && v.scenario===scenario && v.delay_years===delay && v.fx_shock===fx);
}
function sourceItem(s) {
  return '<div class="sourceitem">'+linkSource(s.source_id,s.title)+'<p>'+safe(s.publisher)+' · '+safe(s.locator)+'</p></div>';
}
function table(headers,rows,classes="") {
  return '<div class="tablewrap"><table class="'+classes+'"><thead><tr>'+headers.map(h=>'<th scope="col">'+safe(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>';
}
function simpleRow(cells) {return '<tr>'+cells.map(c=>'<td>'+c+'</td>').join("")+'</tr>';}
function details(title,body) {return '<details><summary>'+safe(title)+'</summary>'+body+'</details>';}
function initialiseHero() {
  const assumption = data.assumptions.find(a=>a.memo_id==="sify"&&a.parameter==="occupancy").base*100;
  const threshold = valuation("sify","Base",0,0).threshold*100;
  const scale = Math.max(100,assumption,threshold);
  document.getElementById("hero-chart").innerHTML = [["Base occupancy",assumption],["Break-even occupancy",threshold]].map(([label,v])=>
    '<div class="barlabel"><span>'+label+'</span><strong>'+number(v,1)+'%</strong></div><div class="track"><i style="width:'+Math.min(100,v/scale*100)+'%"></i></div>').join("");
  document.getElementById("stamp").textContent=dateText(data.snapshot.as_of);
}
function renderRegister() {
  const dated=register.filter(r=>r.status==="Dated notice").length;
  const sectors=[...new Set(register.map(r=>r.sector))].sort();
  const statuses=[...new Set(register.map(r=>r.status))].sort();
  view.innerHTML=head("Opportunity register","Explore the pipeline",register.length+" opportunities at the research cutoff. "+dated+" had a future submission date and "+(register.length-dated)+" were selected for monitoring.",download("pipeline.csv","Export register"))+
    '<div class="filters"><label class="field">Search opportunities<input type="search" id="search" placeholder="Project, organisation or location" value="'+safe(filter.search)+'"></label>'+
    selectField("sector","Sector",[["","All sectors"],...sectors.map(s=>[s,s])],filter.sector)+selectField("status","Status at cutoff",[["","All statuses"],...statuses.map(s=>[s,s])],filter.status)+'</div><div id="results"></div>';
  for(const key of ["search","sector","status"]) {
    document.getElementById(key).addEventListener(key==="search"?"input":"change",event=>{filter[key]=event.target.value;filter.page=0;renderRows();});
  }
  renderRows();
}
function renderRows() {
  const needle=filter.search.toLowerCase().trim();
  const selected=register.filter(r=>
    (!filter.sector||r.sector===filter.sector)&&(!filter.status||r.status===filter.status)&&
    [r.title,r.publisher,r.geography,r.locator,r.documented_scope].some(v=>v.toLowerCase().includes(needle)))
    .sort((a,b)=>(a.deadline||"9999").localeCompare(b.deadline||"9999")||a.title.localeCompare(b.title));
  const pages=Math.max(1,Math.ceil(selected.length/pageSize));
  filter.page=Math.min(Math.max(0,filter.page),pages-1);
  const start=filter.page*pageSize;
  const rows=selected.slice(start,start+pageSize).map(r=>'<tr><td><a class="rowlink" href="#project/'+safe(r.project_id)+'">'+safe(r.title)+'</a><span class="minor">'+safe(r.publisher)+'</span></td><td class="sectorcol">'+safe(r.sector)+'</td><td class="geocol">'+safe(r.geography)+'</td><td>'+badge(r.status)+'</td><td class="deadline">'+dateText(r.deadline,false)+'</td></tr>');
  const tbody=rows.length?'<div class="tablewrap"><table class="register"><thead><tr><th scope="col">Project / organisation</th><th scope="col" class="sectorcol">Sector</th><th scope="col" class="geocol">Location</th><th scope="col">Status</th><th scope="col">Closes</th></tr></thead><tbody>'+rows.join("")+'</tbody></table></div>':'<p class="empty">No matching opportunities. Change a filter or clear the search.</p>';
  document.getElementById("results").innerHTML='<div class="statsline"><span aria-live="polite">'+selected.length+' matching '+(selected.length===1?'opportunity':'opportunities')+'</span><span>As of '+dateText(data.snapshot.as_of)+'</span></div>'+tbody+'<div class="pager"><span>'+(!selected.length?'0 results':(start+1)+'–'+Math.min(start+pageSize,selected.length)+' of '+selected.length)+'</span><div class="buttons"><button class="btn" id="prev"'+(filter.page===0?' disabled':'')+'>Previous</button><button class="btn" id="next"'+(filter.page===pages-1?' disabled':'')+'>Next</button></div></div>';
  document.getElementById("prev").onclick=()=>{filter.page--;renderRows();};
  document.getElementById("next").onclick=()=>{filter.page++;renderRows();};
}
function actorsFor(id) {
  return data.actors.filter(a=>a.project_id===id).map(a=>'<div class="sourceitem"><strong>'+safe(a.organisation)+'</strong><p>'+safe(a.role)+' · '+linkSource(a.source_id,"Evidence")+'</p></div>').join("");
}
function projectView(row) {
  if(!row){renderRegister();return;}
  const memo=data.memos.find(m=>m.project_id===row.project_id);
  view.innerHTML='<a class="back" href="#pipeline">Back to pipeline</a>'+head(row.sector,row.title,row.geography+' · '+row.stage)+
    '<div class="chips">'+badge(row.status)+'<span class="pill">Evidence '+dateText(row.evidence_date)+'</span>'+(row.deadline?'<span class="pill">Submission '+dateText(row.deadline)+' · India</span>':'')+'</div>'+
    '<div class="grid2">'+box("Documented scope",safe(row.documented_scope))+box("Spanish commercial route",safe(row.spanish_route))+'</div>'+
    '<div class="box spaced"><h3>Next diligence check</h3><p>'+safe(row.next_check)+'</p></div><h3 class="section-title">Evidence</h3>'+
    sourceItem(sources[row.source_id])+'<p class="detailmeta">'+safe(row.locator)+'</p>'+details("Documented institutions",actorsFor(row.project_id))+
    (memo?'<p class="spaced"><a class="action" href="#memos/'+memo.memo_id+'">Open financial memo</a></p>':'');
}
function scenarioChart(caseId) {
  const rows=["Downside","Base","Upside"].map(s=>valuation(caseId,s,controls.delay,controls.fx));
  const scale=Math.max(...rows.map(r=>Math.abs(r.npv_cr)),1);
  return '<section class="box rankchart"><h3>Scenario NPV</h3><p class="quiet">INR crore · selected timing and exchange rate</p>'+rows.map(r=>{
    const v=r.npv_cr,pct=Math.abs(v)/scale*100;
    const bar='<i class="'+(v<0?'neg':'pos')+'" style="width:'+pct+'%"></i>';
    return '<div class="chartrow"><span>'+r.scenario+'</span><div class="diverge" aria-hidden="true"><span>'+(v<0?bar:'')+'</span><span>'+(v>=0?bar:'')+'</span></div><strong>'+number(v,1)+'</strong></div>';
  }).join("")+'</section>';
}
function metric(label,val,note,primary=false) {
  return '<div class="metric'+(primary?' primary':'')+'"><span class="metric-label">'+safe(label)+'</span><strong>'+safe(val)+'</strong><small>'+safe(note)+'</small></div>';
}
function modelTables(id) {
  const published=data.facts.filter(f=>f.memo_id===id).map(f=>'<div class="sourceitem"><span class="factval">'+safe(f.label)+' · '+number(f.value,Number.isInteger(f.value)?0:2)+' '+safe(f.unit)+'</span><p>'+safe(f.period)+' · '+linkSource(f.source_id)+' · '+safe(f.locator)+'</p></div>').join("");
  const assumptions = data.assumptions.filter(a=>a.memo_id===id).map(a=>{
    function fmt(v){return a.unit==="fraction"?number(v*100,Number.isInteger(v*100)?0:2)+"%":number(v,Number.isInteger(v)?0:2);}
    return '<div class="sourceitem"><strong>'+safe(a.label)+'</strong> <span class="quiet">'+safe(a.unit)+'</span><p>Downside '+fmt(a.downside)+' · Base '+fmt(a.base)+' · Upside '+fmt(a.upside)+'</p><p>'+safe(a.basis)+' '+(a.source_id?linkSource(a.source_id,"Source benchmark"):'Analyst assumption.')+'</p></div>';
  }).join("");
  return details("Published figures",published)+details("Model assumptions",assumptions);
}
function caseView(id) {
  const memo=memos[id]||memos.sify;id=memo.memo_id;
  view.innerHTML=head("Financial analysis","Investment memos","Three decisions require three different measures of value.")+'<div class="grid3">'+data.memos.map(m=>
    '<a class="memocard'+(m.memo_id===id?' active':'')+'" href="#memos/'+m.memo_id+'"'+(m.memo_id===id?' aria-current="true"':'')+'><p class="kicker">'+safe(m.lens)+'</p><h3>'+safe(m.title)+'</h3><p>'+safe(projects[m.project_id].geography)+'</p></a>').join("")+'</div>'+
    '<div class="casehead"><p class="kicker">'+safe(memo.lens)+'</p><h3>'+safe(memo.question)+'</h3><p>'+safe(memo.thesis)+'</p></div>'+
    '<div class="controls">'+selectField("scenario","Scenario",["Downside","Base","Upside"].map(s=>[s,s]),controls.scenario)+
    selectField("delay","Operations",[[0,"On time"],[1,"1 year late"]],controls.delay)+selectField("fx","INR per EUR",[[0,"Unchanged"],[10,"+10%"],[20,"+20%"]],controls.fx)+'</div><div id="valuation"></div>'+
    '<div class="grid2 spaced">'+box("What to verify",safe(memo.diligence))+box("Impact to measure",safe(memo.impact))+'</div><div class="box spaced"><h3>Model limits</h3><p>'+safe(memo.limitation)+'</p></div>'+
    '<h3 class="section-title">Evidence and assumptions</h3>'+modelTables(id)+
    '<div class="links spaced">'+download("memos/"+id+".md","Download memo")+download("cashflows.csv","All annual cash flows")+'<a class="action" href="#project/'+safe(memo.project_id)+'">Project record</a></div>';
  for(const key of ["scenario","delay","fx"]){document.getElementById(key).onchange=event=>{controls[key]=key==="scenario"?event.target.value:Number(event.target.value);renderValuation(id);};}
  renderValuation(id);
}
function renderValuation(id) {
  const v=valuation(id,controls.scenario,controls.delay,controls.fx);
  const fx=facts.fx_inr_eur.value*(1+controls.fx/100);
  const threshold=id==="pacs"?"₹"+number(v.threshold):number(v.threshold*100,1)+"%";
  const driver={sify:"Stabilised occupancy",cms:"Incremental cash margin",pacs:"Annual gross benefit / active society"}[id];
  const kind=id==="pacs"?"Economic NPV":"Pre-tax NPV";
  const rr=v.irr===null?"Public appraisal":number(v.irr*100,1)+"%";
  const fxNote='EUR '+number(v.npv_cr*10/fx,2)+' million at '+number(fx,3)+' INR/EUR';
  const flows=data.flows[[id,controls.scenario,controls.delay,controls.fx].join("|")];
  const flowTable=table(["Year","Receipts / benefits","Operating cost","Investment","Δ working capital","Net","Present value"],flows.map(row=>simpleRow(row.map((v,i)=>i===0?String(v):number(v,2)))),"wide-table");
  let interpretation;
  if(id==="sify")interpretation=v.threshold>1?"The required occupancy exceeds physical capacity under these assumptions. Verify lease rates, build cost and residual value.":"The required occupancy is physically attainable. Pre-leasing and build cost determine whether it can be sustained.";
  if(id==="cms")interpretation="Compare the break-even margin with the actual incremental contract margin once the provider discloses its costs.";
  if(id==="pacs")interpretation="This is the annual value of time savings and better services each active society would need to generate. Actual savings have yet to be measured.";
  document.getElementById("valuation").innerHTML='<div class="result-grid" aria-live="polite">'+metric("Break-even",threshold,driver,true)+metric(kind,'₹'+number(v.npv_cr,1)+' cr',fxNote)+metric(v.irr===null?"Valuation method":"Project IRR",rr,v.irr===null?"Economic value to society":"Unlevered model return")+'</div>'+
    '<p class="output-note">Model estimate · '+safe(interpretation)+'</p><div class="spaced">'+scenarioChart(id)+'</div>'+
    '<p class="output-note">Currency base · '+linkSource('ecb_fx','ECB, '+facts.fx_inr_eur.period)+' · '+number(facts.fx_inr_eur.value,3)+' INR per EUR before stress.</p>'+
    details("Inspect annual cash flow ("+controls.scenario.toLowerCase()+")",'<p class="quiet">INR crore. Negative working capital cost is a release of cash.</p>'+flowTable);
}
function partners() {
  const unique=[...new Set(data.actors.map(a=>a.organisation))];
  view.innerHTML=head("Institutions","Partners & financiers","Documented roles in the research and potential routes for Spanish participation.")+
    '<h3 class="section-title">Spanish routes to investigate</h3><div class="grid3">'+data.routes.map(r=>'<section class="box"><p class="kicker">'+safe(r.role)+'</p><h3>'+safe(r.organisation)+'</h3><p>'+safe(r.hypothesis)+'</p><p>'+linkSource(r.source_id,"Published capability")+' · <a href="#project/'+r.project_id+'">Project</a></p></section>').join("")+'</div>'+
    '<h3 class="section-title">Documented institutions</h3><p class="quiet">'+unique.length+' institutions linked to the underlying register and case studies.</p>'+
    unique.map(name=>details(name,data.actors.filter(a=>a.organisation===name).map(a=>'<div class="sourceitem"><a href="#project/'+a.project_id+'">'+safe(a.title)+'</a><p>'+safe(a.role)+' · '+linkSource(a.source_id,"Source")+'</p></div>').join(""))).join("");
}
function sourcesView() {
  view.innerHTML=head("Reproducible research","Sources & code","Rebuild every result locally with Python and SQLite. No account or API key is required.",download("source.zip","Download project ZIP",true))+
    '<div class="grid2">'+box("Reproduce the model",'<code>python build.py</code><br><code>python -m unittest discover -s tests -v</code><br><code>python query.py audit</code>')+
    box("Interview walkthrough",'<a href="defensa.html" lang="es">Guía práctica en español</a>. Trace one figure, change an assumption and explain the result.')+'</div>'+
    '<h3 class="section-title">Model and data</h3><div class="links">'+download("code/valuation.py","Python model")+download("code/sql/analysis.sql","SQL analyses")+download("research.sqlite","SQLite database")+download("pipeline.csv","Pipeline CSV")+download("valuations.csv","Valuations CSV")+download("cashflows.csv","Cash flow CSV")+'</div>'+
    '<h3 class="section-title">Method</h3>'+box("Selection and units","Each opportunity has a named initiative, dated source, commercial route and next diligence check. The sample favours publicly disclosed mandates. One crore is 10 million rupees. Imported-cost exposure and EUR translation are modelled separately.")+
    '<div class="spaced">'+details("Source register ("+data.sources.length+")",data.sources.map(sourceItem).join(""))+'</div>'+download("sources.csv","Export sources");
}
function render(scroll) {
  const [section="pipeline",id]=location.hash.slice(1).split("/");
  const tab=section==="project"?"pipeline":(["pipeline","memos","partners","sources"].includes(section)?section:"pipeline");
  hero.hidden=tab!=="pipeline"||section==="project";
  document.querySelectorAll("[data-tab]").forEach(a=>{if(a.dataset.tab===tab)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
  if(section==="project")projectView(projects[id]);
  else if(tab==="memos")caseView(id);
  else if(tab==="partners")partners();
  else if(tab==="sources")sourcesView();
  else renderRegister();
  if(scroll){window.scrollTo(0,0);document.getElementById("content").focus({preventScroll:true});}
}
initialiseHero();
render(false);
window.addEventListener("hashchange",()=>render(true));
