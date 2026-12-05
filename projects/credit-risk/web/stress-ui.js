
"use strict";
const scenarioShocks={Base:[0,0,0],Adverse:[1.5,10,15],Severe:[3.5,20,30]};
function bookInputs(book){
  const copy=book.rows.map(r=>({...r}));
  try{
    const compact=JSON.parse(U.params.get("inputs")||"null");
    if(Array.isArray(compact)&&compact.length===copy.length)
      compact.forEach((v,i)=>{if(!Array.isArray(v)||v.length!==5)return;
        ["drawn","undrawn","ccf","pd","lgd"].forEach((k,j)=>{if(Number.isFinite(v[j])&&v[j]>=0&&v[j]<=(j<2?1e9:100))copy[i][k]=v[j];});});
  }catch{/* An incomplete saved URL opens the default assumptions. */}
  return copy;
}
function stressView(){
  const book=D.books.find(b=>b.key===U.value("book",D.books.map(b=>b.key),"india"));
  const rows=bookInputs(book),presets=Object.keys(scenarioShocks),selected=U.value("preset",[...presets,"Custom"],"Base");
  const shocks=selected==="Custom"?[U.number("p",0,-100,100),U.number("l",0,-100,100),U.number("c",0,-100,100)]:scenarioShocks[selected];
  const target=U.value("scope",["All",...rows.map(r=>r.sector)],"All");
  const budget=U.number("budget",book.budget,0,1e9),limit=U.number("limit",book.limit,0,100);
  const spec={book:rows,pd_shock:shocks[0],lgd_shock:shocks[1],ccf_shock:shocks[2],target,budget};
  const out=Engine.portfolio(spec);
  U.stress={book,rows,shocks};
  const pretty=v=>money(v,book.currency),unit=unitName(book.currency);
  const thresholds=out.rows.filter(r=>r.weight_pct>limit);
  const filter=selectField("book","Portfolio",D.books.map(b=>[b.key,b.label]),book.key)+selectField("preset","Scenario",[...presets,"Custom"],selected)+selectField("scope","Apply shocks to",["All",...rows.map(r=>r.sector)],target)+
    numberField("p","PD shock · pp",shocks[0],-100,100,.1)+numberField("l","LGD shock · pp",shocks[1],-100,100,.1)+numberField("c","CCF shock · pp",shocks[2],-100,100,.1)+numberField("budget","Loss budget · "+unit,budget,0,1e9,.001)+slider("limit","Sector weight limit",limit,0,100,1,"%");
  const input=(i,key,max)=>`<input class="cellinput" aria-label="${h(rows[i].sector+" "+key)}" data-sector-index="${i}" data-column="${key}" type="number" step="any" min="0" max="${max}" required value="${rows[i][key]}">`;
  const editable=table(["Sector","Drawn","Undrawn","CCF %","PD %","LGD %"],rows.map((r,i)=>[h(r.sector),input(i,"drawn",1e9),input(i,"undrawn",1e9),input(i,"ccf",100),input(i,"pd",100),input(i,"lgd",100)]),true);
  const contributions=table(["Activity","Exposure at default","Stressed PD","Stressed LGD","Expected loss","Weight"],out.rows.map(r=>[h(r.sector),pretty(r.ead),pct(r.pd),pct(r.lgd),pretty(r.loss),pct(r.weight_pct)]),true);
  U.tableExport=["stress-scenario.csv",out.rows.map((r,i)=>({portfolio:book.label,scenario:selected,currency_unit:book.currency,scope:target,
    ...Object.fromEntries(Object.entries(rows[i]).map(([k,v])=>["input_"+k,v])),pd_shock_pp:shocks[0],lgd_shock_pp:shocks[1],ccf_shock_pp:shocks[2],
    ...r,loss_budget:budget,concentration_limit_pct:limit,reverse_pd:out.reverse_pd,reverse_status:out.reverse_status}))];
  const highest=out.rows.reduce((a,b)=>a.loss>=b.loss?a:b);
  const body=head("Loss under stress",book.label+" · one-year performing portfolio","Scenario","assumed")+metrics(
    metric("Expected loss",pretty(out.loss),"Baseline "+pretty(out.base_loss)),
    metric("Exposure at default",pretty(out.ead),"Drawn + converted commitments"),
    metric("Break-even PD",pct(out.reverse_pd),out.reverse_pd==null?out.reverse_status:"At the selected loss budget"))+
    `<div class="gridy">${card("Loss budget",`<p>Projected loss is <strong>${pretty(Math.abs(out.loss-budget))} ${out.loss>budget?"above":"below or at"}</strong> the ${pretty(budget)} budget.</p><p class="meta">Break-even PD sets one common PD in scope. Other sectors retain their stressed loss and severity stays fixed.</p>`)}${card("Concentration",`<p>${thresholds.length?thresholds.map(r=>h(r.sector)+" ("+pct(r.weight_pct)+")").join(", ")+" exceed the "+pct(limit)+" limit.":"Every sector is within the "+pct(limit)+" exposure limit."}</p><p class="meta">${h(highest.sector)} contributes ${pretty(highest.loss)} to projected loss.</p>`)}</div>`+
    `<section class="card stack"><h3>Portfolio assumptions</h3><p class="meta">Edit a cell and press Enter or leave the field. Drawn and undrawn are in ${h(unit)}.</p>${editable}</section>`+
    `<section class="card stack"><h3>Sector contributions</h3>${contributions}</section>`+
    details("Formula, shock definitions and interpretation",`<p>Exposure at default (EAD) equals drawn balance plus undrawn commitments × credit conversion factor (CCF). Expected loss is the sum of EAD × probability of default (PD) × loss given default (LGD). Rates are divided by 100. Shocks add percentage points and rates are capped at 0–100%.</p><p class="footnote">These editable books are illustrative. No issuer or regulator supplies the assumed PD, LGD or CCF. This sensitivity omits migration, discounting, recoveries over time and IFRS 9 staging. Reference case: €10m × 2% × 40% = €80,000.</p>`)+actions("Export scenario CSV");
  return layout("Scenario controls",filter,"The three books are editable assumptions. <a href='#portfolio'>View published portfolios</a> for observed ratios and balances.",body);
}
