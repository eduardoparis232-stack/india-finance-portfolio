
"use strict";
function sourcesView(){
  const sourceRows=D.sources.map(s=>`<div class="detailrow"><strong>${h(s.publisher)}</strong> · ${sourceLink(s.source_id,s.title)}<p class="meta">${h(s.locator)}</p></div>`).join("");
  const map=table(["Market","Provider","Role and documented use","Evidence"],D.providers.map(r=>[h(r.market),h(r.name),h(r.role)+". "+h(r.capability),sourceLink(r.source_id,"Provider")]),true);
  return head("Methods & data","Independent research by Eduardo Paris González · release 1.0, 1 December 2026","Research notes","estimated")+
    `<div class="buttons"><a class="inkbtn" download href="source.zip">Full source &amp; GitHub package</a><a class="btn" download href="research.sqlite">SQLite database</a><a class="btn" href="defensa.html" lang="es">Guía de entrevista</a></div>`+
    `<div class="gridy stack">${card("Three cases to defend",`<p><a href="#portfolio?book=CreditAccess+Grameen">01 · A lender’s repayment cycle</a><br>Trace the deterioration and recovery at CreditAccess Grameen, then compare two one-quarter forecasts.</p><p><a href="#models?mode=santander">02 · A bank’s default backtest</a><br>Compare forecast and realised default within a published Santander retail PD band.</p><p><a href="#inclusion?study=kolkata">03 · Repayment flexibility</a><br>Read a randomised contract experiment alongside national access indicators.</p>`)}${card("Research boundaries",`<p>Country, institution, portfolio, observation date and units are recorded with every financial series. One crore is ten million rupees.</p><p>Asset quality is a stock measure, expected loss is a scenario and repayment scores estimate a next-month outcome. Each answers a different question.</p><p class="meta">Data cut: 1 December 2026. A dated snapshot keeps the results reproducible.</p>`)}</div>`+
    `<section class="card stack"><h3>Risk and inclusion providers</h3>${map}<p class="meta">Four examples selected for documented capabilities. The evidence folder also records a second capability for each provider.</p></section>`+
    details("Governance and regulatory context",`<p>The EU AI Act lists certain systems used to evaluate a natural person’s creditworthiness or establish a credit score in Annex III 5(b), with an exception for detecting financial fraud. GDPR Article 22 addresses decisions based solely on automated processing with legal or similarly significant effects and provides exceptions and safeguards. ${sourceLink("AI_ACT","EU AI Act")} · ${sourceLink("GDPR","GDPR, Article 22")}</p><p class="footnote">India’s Digital Lending Directions address creditworthiness assessment and need-based collection of borrower data with consent by covered regulated lenders. A live deployment would require a local outcome study, assessment of the use case, access controls and review of affected customers’ rights. ${sourceLink("RBI_DL","RBI directions")}</p>`)+
    details("Attribution and reuse",`<p>Fuente: Elaboración propia con datos extraídos del sitio web del Banco de España (www.bde.es). Ediciones del Boletín Estadístico de septiembre de 2020, marzo de 2023 y octubre de 2026. ${sourceLink("BDE_TERMS","Reuse terms")}</p><p class="footnote">World Bank Global Findex and the UCI dataset are attributed under CC BY 4.0. Issuer figures and paper estimates are factual extracts with table or page references. The accompanying source includes attribution and the terms for each input.</p>`)+
    details("Source register · "+D.sources.length+" records",sourceRows);
}
const pages={portfolio:portfolioView,stress:stressView,models:auditView,inclusion:inclusionView,sources:sourcesView};
function renderApp(fromHash=true){
  const [route,raw=""]=location.hash.slice(1).split("?");
  const page=Object.hasOwn(pages,route)?route:"portfolio";
  if(fromHash)U.params=new URLSearchParams(raw);
  U.chart=null;U.tableExport=null;
  U.drawing=true;
  try { el("#view").innerHTML=pages[page](); }
  finally { U.drawing=false; }
  document.querySelectorAll(".tabs a").forEach(a=>{if(a.dataset.tab===page)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
  document.title=({portfolio:"Portfolio",stress:"Stress tests",models:"Model audit",inclusion:"Inclusion",sources:"Methods & data"}[page])+" · Financial Risk & Inclusion Lab";
  requestAnimationFrame(paint);
}
function changeInput(e){
  const node=e.target;if(U.drawing||!el("#view").contains(node))return;
  if(node.type==="number"&&(!node.value.trim()||!node.validity.valid)){node.reportValidity();return;}
  if(node.type==="number"&&Number(node.value)===Number(node.defaultValue))return;
  const page=(location.hash.slice(1).split("?")[0]||"portfolio");
  if(node.dataset.column){
    const rows=U.stress.rows.map(r=>({...r}));
    rows[Number(node.dataset.sectorIndex)][node.dataset.column]=Number(node.value);
    const compact=rows.map(r=>[r.drawn,r.undrawn,r.ccf,r.pd,r.lgd]);
    U.update({inputs:JSON.stringify(compact)});
  }else if(node.dataset.key){
    const k=node.dataset.key,v=node.value;
    if(page==="stress"&&k==="book")U.update({book:v},true);
    else if(page==="stress"&&["p","l","c"].includes(k)){
      const [p,l,c]=U.stress.shocks;U.update({preset:"Custom",p,l,c,[k]:v});
    }else if(page==="stress"&&k==="preset"){
      const [p,l,c]=U.stress.shocks;U.update({preset:v,p:v==="Custom"?p:null,l:v==="Custom"?l:null,c:v==="Custom"?c:null});
    }else if(page==="portfolio"&&k==="book")U.update({book:v},true);
    else if(page==="portfolio"&&(k==="sector"||k==="measure"))U.update({[k]:v,at:null});
    else if(page==="inclusion"&&k==="dimension")U.update({dimension:v,group:null});
    else U.update({[k]:v});
  }
  const q=node.dataset.column?`[data-sector-index="${node.dataset.sectorIndex}"][data-column="${node.dataset.column}"]`:node.dataset.key?`[data-key="${node.dataset.key}"]`:null;
  if(q&&node.type!=="number")el(q)?.focus({preventScroll:true});
}
document.addEventListener("change",changeInput);
document.addEventListener("focusout",e=>{if(e.target.type==="number")changeInput(e);});
document.addEventListener("input",e=>{if(e.target.type==="range")e.target.closest("label").querySelector("output").textContent=e.target.value+(e.target.dataset.suffix||"");});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.type==="number"){e.preventDefault();changeInput(e);}});
document.addEventListener("click",async e=>{
  const id=e.target.closest("button")?.id;
  if(id==="fold"){U.fold=!U.fold;el(".controls").classList.toggle("folded",U.fold);el("#fold").textContent=U.fold?"Show controls":"Hide controls";el("#fold").setAttribute("aria-expanded",String(!U.fold));}
  if(id==="csv"&&U.tableExport)downloadRows(...U.tableExport);
  if(id==="reset")U.update({},true);
  if(id==="share"){
    try{await navigator.clipboard.writeText(location.href);el("#status").textContent="Link copied with your current settings.";}
    catch{el("#status").innerHTML='<label>Copy this view link<input class="copyinput" readonly></label>';el(".copyinput").value=location.href;el(".copyinput").select();}
  }
});
window.addEventListener("hashchange",()=>renderApp(true));
window.addEventListener("resize",()=>requestAnimationFrame(paint));
renderApp();
