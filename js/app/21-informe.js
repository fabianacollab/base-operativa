/* Base · 21-informe — Informe mensual único por cliente: pauta + contenidos + audiovisual (+ redes si está prendido).
   Se arma en una pestaña nueva lista para imprimir o guardar como PDF. El texto de resumen se puede editar antes. */
'use strict';
S.inf={m:''};
const infNum=n=>Math.round(+n||0).toLocaleString('es-PY');
AG.ficha.push((c,sec)=>{
  if(!isLead()&&curRole()!=='pauta')return '';
  const m=S.inf.m||shiftM(TODAY().slice(0,7),TODAY().slice(8)<'08'?-1:0);
  return sec('Informe mensual',`<div class="ag-form" style="padding-bottom:14px"><div class="hint">Un solo informe con pauta, contenidos y videos del mes, listo para mandar al cliente en PDF.</div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><div class="ag-mnav"><button class="btn ghost" data-act="inf-m" data-n="-1" aria-label="Mes anterior">‹</button><b>${fmonth(m)}</b><button class="btn ghost" data-act="inf-m" data-n="1" aria-label="Mes siguiente">›</button></div>
   <button class="btn pri" data-act="inf-abrir" data-id="${c.id}">Armar informe</button></div></div>`);
});
async function infAbrir(cid){
  const c=byId(S.clients,cid);if(!c)return;const m=S.inf.m||shiftM(TODAY().slice(0,7),TODAY().slice(8)<'08'?-1:0);
  const w=window.open('','_blank');if(!w){toast('El navegador bloqueó la pestaña nueva. Permití ventanas emergentes para Base.',1);return}
  w.document.write('<p style="font:16px system-ui;padding:40px">Armando el informe…</p>');
  const desde=m+'-01',hasta=iso(new Date(+m.slice(0,4),+m.slice(5),0));
  // Pauta
  let pauta=[];
  try{if(!S.mx.pz&&window.BO&&BO.pauta){const r=await BO.pauta.resumen();S.mx.pz=r.cuentas||[]}
    const cs=(S.mx.pz||[]).filter(k=>k.client_id===cid&&k.activo!==false);
    pauta=await Promise.all(cs.map(k=>BO.pauta.informe(k.cuenta_id,desde,hasta>TODAY()?TODAY():hasta,cid).then(d=>({k,d})).catch(e=>({k,err:(e&&e.message)||'sin datos'}))));
  }catch(e){}
  // Contenidos del mes
  const P=typeof ctPiezas==='function'?ctPiezas(cid,m):[];
  const porTipo={};P.forEach(p=>{const t=PL[p.type]||'Pieza';porTipo[t]=porTipo[t]||{n:0,ok:0};porTipo[t].n++;if(p.status==='hecha')porTipo[t].ok++});
  const aprob=P.filter(p=>p.aprob==='aprobado').length;
  const vids=S.videos.filter(v=>v.clientId===cid&&(v.mesAlcance===m||(v.doneAt&&iso(new Date(v.doneAt)).slice(0,7)===m))&&v.status==='publicado');
  const prox=typeof ctPiezas==='function'?ctPiezas(cid,shiftM(m,1)).length:0;
  const redes=AG.on('redes')&&typeof rdResumen==='function'?await rdResumen(cid,desde,hasta).catch(()=>null):null;
  const TT=typeof PZ_TIPO!=='undefined'?PZ_TIPO:{};
  const pzHtml=pauta.map(({k,d,err})=>{if(err||!d||!d.total)return `<div class="blk"><h3>${esc(k.cliente||c.name)} · ${esc(k.red||'Meta')}</h3><p class="muted">No hay datos de pauta para este mes.</p></div>`;
    const t=d.total,a=d.anterior||{},pr=t.principal||{};const tl=(TT[pr.tipo]||['resultado','resultados'])[1];
    const dl=(x,y,inv)=>{if(!y||x==null)return '';const v=(x-y)/y*100;const good=inv?v<0:v>0;return `<small class="${good?'up':'down'}">${v>0?'▲':'▼'} ${Math.abs(Math.round(v))}% vs. mes anterior</small>`};
    const pa=a.principal||{};
    return `<div class="blk"><h3>Publicidad${pauta.length>1?' · '+esc(k.red||'')+' '+esc(k.cuenta_id):''}</h3><div class="kp">
      <div><b>${gs(t.gasto)}</b><span>Inversión</span>${dl(t.gasto,a.gasto)}</div>
      <div><b>${infNum(t.alcance)}</b><span>Personas alcanzadas</span>${dl(t.alcance,a.alcance)}</div>
      <div><b>${infNum(pr.n)}</b><span>${esc(tl)}</span>${dl(pr.n,pa.n)}</div>
      <div><b>${pr.costo?gs(pr.costo):'—'}</b><span>Costo por ${esc((TT[pr.tipo]||['resultado'])[0])}</span>${dl(pr.costo,pa.costo,true)}</div></div>
      ${(d.campanas||[]).filter(x=>x.gasto).slice(0,6).length?`<table><tr><th>Campaña</th><th>Inversión</th><th>Resultados</th></tr>${(d.campanas||[]).filter(x=>x.gasto).sort((x,y)=>y.gasto-x.gasto).slice(0,6).map(x=>`<tr><td>${esc(x.nombre)}</td><td>${gs(x.gasto)}</td><td>${infNum((x.principal||{}).n)}</td></tr>`).join('')}</table>`:''}
      ${d.ventas_portal&&d.ventas_portal.length?`<p>Ventas que cargaron en el portal: <b>${infNum(d.ventas_portal.reduce((s,v)=>s+(+v.ventas||0),0))}</b>${t.gasto?` · costo por venta <b>${gs(t.gasto/Math.max(1,d.ventas_portal.reduce((s,v)=>s+(+v.ventas||0),0)))}</b>`:''}</p>`:''}</div>`}).join('');
  const ctHtml=P.length?`<div class="blk"><h3>Contenidos</h3><div class="kp"><div><b>${P.filter(p=>p.status==='hecha').length}/${P.length}</b><span>Piezas terminadas</span></div><div><b>${aprob}</b><span>Aprobadas por ustedes</span></div><div><b>${vids.length}</b><span>Videos publicados</span></div><div><b>${prox}</b><span>Piezas planificadas para ${fmonth(shiftM(m,1)).toLowerCase()}</span></div></div>
    <table><tr><th>Tipo</th><th>Planificadas</th><th>Terminadas</th></tr>${Object.entries(porTipo).map(([t,x])=>`<tr><td>${esc(t)}</td><td>${x.n}</td><td>${x.ok}</td></tr>`).join('')}</table></div>`:'';
  const rdHtml=redes?`<div class="blk"><h3>Redes (orgánico)</h3><div class="kp">${redes.map(r=>`<div><b>${infNum(r.v)}</b><span>${esc(r.l)}</span></div>`).join('')}</div></div>`:'';
  const resumen=[pauta.some(p=>p.d&&p.d.total)?'La publicidad de este mes trajo '+pauta.filter(p=>p.d&&p.d.total).map(p=>infNum((p.d.total.principal||{}).n)+' '+((TT[(p.d.total.principal||{}).tipo]||['','resultados'])[1])).join(' y ')+'.':'',P.length?`Terminamos ${P.filter(p=>p.status==='hecha').length} de ${P.length} piezas planificadas.`:''].filter(Boolean).join(' ');
  const html=`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Informe ${esc(c.name)} · ${fmonth(m)}</title><style>
  body{font:14.5px/1.5 Inter,system-ui,sans-serif;color:#1c1b22;margin:0;background:#f4f3f6}.pg{max-width:820px;margin:24px auto;background:#fff;padding:40px 44px;border-radius:12px}
  header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #c4244d;padding-bottom:14px;margin-bottom:22px}header b{font-size:26px;letter-spacing:-.5px}header b i{color:#c4244d;font-style:normal}
  h1{font-size:24px;margin:0}h3{font-size:16px;margin:0 0 10px;color:#c4244d}.muted{color:#777}.blk{margin:0 0 26px;break-inside:avoid}
  .kp{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:12px}.kp div{background:#f6f5f8;border-radius:8px;padding:10px 12px}.kp b{display:block;font-size:19px}.kp span{font-size:12.5px;color:#666}.kp small{display:block;font-size:11.5px;margin-top:2px}.up{color:#18794e}.down{color:#b4261c}
  table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #eee}th{color:#777;font-weight:600;font-size:12px}
  .res{background:#fdf0f3;border-radius:8px;padding:14px 16px;margin-bottom:24px;outline:none}.res:focus{box-shadow:0 0 0 2px #c4244d}
  .bar{max-width:820px;margin:16px auto 0;display:flex;gap:8px;justify-content:flex-end}.bar button{font:600 14px system-ui;padding:9px 16px;border-radius:8px;border:1px solid #ccc;background:#fff;cursor:pointer}.bar .p{background:#c4244d;color:#fff;border-color:#c4244d}
  footer{font-size:12px;color:#888;border-top:1px solid #eee;padding-top:10px;margin-top:10px}
  @media print{body{background:#fff}.pg{margin:0;padding:0}.bar{display:none}}@media(max-width:640px){.pg{padding:22px;margin:0;border-radius:0}.kp{grid-template-columns:1fr 1fr}}
  </style></head><body><div class="bar"><span class="muted" style="margin-right:auto;align-self:center">Podés editar el resumen antes de imprimir.</span><button class="p" onclick="print()">Imprimir o guardar PDF</button></div><div class="pg">
  <header><div><b>Collab<i>.</i></b><div class="muted">Informe mensual</div></div><div style="text-align:right"><h1>${esc(c.name)}</h1><div class="muted">${fmonth(m)}</div></div></header>
  <div class="res" contenteditable="true"><b>Resumen del mes.</b> ${esc(resumen||'Escribí acá lo más importante del mes y lo que sigue.')}</div>
  ${pzHtml}${ctHtml}${rdHtml}${!pzHtml&&!ctHtml&&!rdHtml?'<p class="muted">No hay datos cargados para este mes.</p>':''}
  <footer>Collab · informe generado el ${fdate(TODAY())}</footer></div></body></html>`;
  w.document.open();w.document.write(html);w.document.close();
}
AG.acts.push((a,el)=>{
  if(a==='inf-m'){S.inf.m=shiftM(S.inf.m||shiftM(TODAY().slice(0,7),TODAY().slice(8)<'08'?-1:0),+el.dataset.n);render();return true}
  if(a==='inf-abrir'){infAbrir(el.dataset.id);return true}
  return false;
});
