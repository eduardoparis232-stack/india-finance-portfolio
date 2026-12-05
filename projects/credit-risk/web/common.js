
"use strict";
const D = window.LAB;
const el = selector => document.querySelector(selector);
const h = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const unique = a => [...new Set(a)];
const fmt = (v,places=2) => v==null || !Number.isFinite(Number(v)) ? "—" : Number(v).toLocaleString("en-GB",{minimumFractionDigits:places,maximumFractionDigits:places});
const pct = n => n==null ? "—" : fmt(n)+"%";
const dateLabel = d => new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{month:"short",year:"numeric",timeZone:"UTC"});
const sid = new Map(D.sources.map(r=>[r.source_id,r]));
function sourceLink(id,label) {
  const s=sid.get(id);
  return s?`<a href="${h(s.url)}" target="_blank" rel="noopener" title="${h(s.locator)}">${h(label||s.publisher)} ↗</a>`:"";
}
const unitName = u => u==="INR crore"?"₹ crore":u==="EUR million"?"€ million":u;
const money = (v,u) => v==null?"—":u==="EUR million"?"€"+fmt(v*1e6,0):"₹"+fmt(v,2)+" cr";
const U = {
  params:new URLSearchParams(), chart:null, tableExport:null, fold:true,
  value(k,choices,def) { const x=this.params.get(k);return choices.includes(x)?x:def; },
  number(k,def,min,max) {const v=this.params.get(k);return v!==null && v.trim()!=="" && Number.isFinite(+v) && +v>=min && +v<=max?+v:def;},
  update(values={},replaceAll=false) {
    if(replaceAll)this.params=new URLSearchParams();
    for(const [k,v] of Object.entries(values)) {if(v===null)this.params.delete(k);else this.params.set(k,String(v));}
    const query=this.params.toString(), segment=location.hash.slice(1).split("?")[0]||"portfolio";
    history.replaceState(null,"","#"+segment+(query?"?"+query:""));
    renderApp(false);
  }
};
function selectField(key,label,items,current) {
  const options=items.map(x=>typeof x==="string"?[x,x]:x);
  return `<label class="field">${h(label)}<select data-key="${h(key)}">${options.map(([v,t])=>`<option value="${h(v)}"${String(v)===String(current)?" selected":""}>${h(t)}</option>`).join("")}</select></label>`;
}
function numberField(key,label,val,min,max,step=1) {
  return `<label class="field">${h(label)}<input type="number" data-key="${h(key)}" min="${min}" max="${max}" step="${step}" value="${h(val)}" required></label>`;
}
function slider(key,label,val,min,max,step=1,suffix="") {
  return `<label class="field"><span class="range-label">${h(label)}<output>${h(val)}${h(suffix)}</output></span><input type="range" data-key="${h(key)}" data-suffix="${h(suffix)}" min="${min}" max="${max}" step="${step}" value="${h(val)}"></label>`;
}
function head(title,subtitle,badge="Observed",kind="") {
  return `<div class="section-head"><div><h2>${h(title)}</h2><p>${h(subtitle)}</p></div><span class="badge ${h(kind)}">${h(badge)}</span></div>`;
}
function metric(label,value,detail) {
  return `<div class="metric"><span class="metric-label">${h(label)}</span><strong>${h(value)}</strong><small>${h(detail)}</small></div>`;
}
function metrics(...items){return `<div class="metrics">${items.join("")}</div>`;}
function table(headers,rows,wide=false) {
  return `<div class="scroll"><table class="compact${wide?" wide":""}"><thead><tr>${headers.map(v=>`<th scope="col">${h(v)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
const details = (summary,inside) => `<details><summary>${h(summary)}</summary>${inside}</details>`;
const card = (title,body) => `<section class="card"><h3>${h(title)}</h3>${body}</section>`;
const layout = (title,controls,note,body) => `<div class="layout"><aside><div class="panel"><div class="paneltop"><h2>${h(title)}</h2><button class="subtle" id="fold" type="button" aria-expanded="${!U.fold}">${U.fold?"Show":"Hide"} controls</button></div><div class="controls${U.fold?" folded":""}">${controls}</div></div><p class="side-note">${note}</p></aside><div>${body}</div></div>`;
function actions(label="Download CSV"){
  return `<div class="buttons stack"><button type="button" class="btn" id="csv">${h(label)}</button><button type="button" class="btn" id="share">Copy this view</button><button type="button" class="subtle" id="reset">Reset view</button></div><span class="share-status" role="status" id="status"></span>`;
}
function downloadRows(name,rows){
  if(!rows.length)return;
  const keys=Object.keys(rows[0]);
  const cell=v=>`"${String(v??"").replace(/"/g,'""')}"`;
  const csv=[keys.map(cell).join(","),...rows.map(r=>keys.map(k=>cell(r[k])).join(","))].join("\r\n");
  const url=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function chart(title,subtitle,labels,series,unit="%",zero=true){
  U.chart={labels,series,unit,zero};
  return `<div class="chart-panel"><h3>${h(title)}</h3><p class="meta">${h(subtitle)}</p><div class="legend">${series.map((s,i)=>`<span><i class="${i?"dashed":""}"></i>${h(s.name)}</span>`).join("")}</div><canvas class="plot" role="img" aria-label="${h(title+"; "+subtitle+". Numerical values appear in the data table below.")}"></canvas></div>`;
}
function paint(){
  const c=el("canvas.plot"), spec=U.chart;
  if(!c||!spec)return;
  const g=c.getContext("2d");if(!g)return;
  const box=c.getBoundingClientRect(),width=Math.round(box.width),height=Math.round(box.height);
  if(!width||!height)return;
  const dpi=Math.min(window.devicePixelRatio||1,3);
  c.width=width*dpi;c.height=height*dpi;g.scale(dpi,dpi);
  const values=spec.series.flatMap(s=>s.values).filter(v=>v!=null&&Number.isFinite(v));
  if(!values.length){g.fillStyle="#555";g.font="13px Segoe UI, sans-serif";g.fillText("No published observations in this selection.",8,height/2);return;}
  const formatAxis=v=>Math.abs(v)>=100000?(v/1e6).toFixed(1)+"m":Math.abs(v)>=1000?(v/1e3).toFixed(0)+"k":Number(v.toFixed(2)).toString();
  const max=Math.max(...values),min=spec.zero?Math.min(0,...values):Math.min(...values);
  const top=max===min?max+1:max+0.07*(max-min),bottom=min;
  const left=48,right=width-15,up=14,down=height-29;
  const x=i=>spec.labels.length===1?(left+right)/2:left+i*(right-left)/(spec.labels.length-1);
  const y=v=>down-(v-bottom)/(top-bottom)*(down-up);
  g.font="11px Segoe UI,Arial,sans-serif";g.lineWidth=1;g.setLineDash([]);
  for(let i=0;i<4;i++){const value=bottom+(top-bottom)*i/3,py=y(value);g.strokeStyle="#e1e3e3";g.beginPath();g.moveTo(left,py);g.lineTo(right,py);g.stroke();g.fillStyle="#5c6166";g.textAlign="right";g.fillText(formatAxis(value)+(spec.unit==="%"?"%":""),left-6,py+4);}
  const ticks=unique([0,...(width>460&&spec.labels.length>3?[Math.floor((spec.labels.length-1)/2)]:[]),spec.labels.length-1]);
  for(const i of ticks){g.fillStyle="#555b60";g.textAlign=i===0?"left":i===spec.labels.length-1?"right":"center";g.fillText(String(spec.labels[i]),x(i),height-6);}
  spec.series.forEach((s,j)=>{
    g.strokeStyle=j?"#737b82":"#191c1f";g.fillStyle=g.strokeStyle;g.lineWidth=j?2:2.6;g.setLineDash(j?[6,4]:[]);
    let active=false;g.beginPath();
    s.values.forEach((v,i)=>{if(v==null||!Number.isFinite(v)){active=false;return;}if(active && !(s.breaks||[]).includes(i))g.lineTo(x(i),y(v));else g.moveTo(x(i),y(v));active=true;});g.stroke();
    if(s.values.length<=20){for(let i=0;i<s.values.length;i++){const v=s.values[i];if(v==null)continue;g.beginPath();g.arc(x(i),y(v),2.1,0,Math.PI*2);g.fill();}}
  });
}
function datalist(rows,fields) {return rows.map(r=>Object.fromEntries(fields.map(k=>[k,r[k]])));}
