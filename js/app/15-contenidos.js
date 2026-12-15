/* Base · 15-contenidos — Calendario de contenidos por marca y aprobación del cliente desde el portal.
   Usa las piezas que ya existen (tareas con tipo de pieza y piezas de los planes) en su fecha.
   Aprobación: campo aprob en la pieza ('' sin enviar · pendiente · aprobado · cambios) + aprobNota/aprobBy/aprobAt.
   El cliente responde desde portal.html (función portal: contenidos / contenido_responder). */
'use strict';
S.ct={cli:'',m:'',sel:null};
const CT_AP={'':['Sin enviar','ag-ap0'],pendiente:['Esperando al cliente','ag-ap1'],aprobado:['Aprobado','ag-ap2'],cambios:['Pidió cambios','ag-ap3']};
function ctPiezas(cid,m){
  const out=[];
  S.tasks.forEach(t=>{
    if(t.porConfirmar||(cid&&t.clientId!==cid)||!t.clientId)return;
    if(isPlan(t))t.items.forEach(i=>{if(i.due&&i.due.slice(0,7)===m)out.push({t,i,key:t.id+'#'+i.id,fecha:i.due,type:i.type,title:i.title||PL[i.type]||'Pieza',status:i.status||'pendiente',aprob:i.aprob||'',nota:i.aprobNota||'',link:i.link||'',who:i.assignee})});
    else if(t.type&&t.due&&t.due.slice(0,7)===m)out.push({t,i:null,key:t.id,fecha:t.due,type:t.type,title:t.title||PL[t.type]||'Pieza',status:t.status||'pendiente',aprob:t.aprob||'',nota:t.aprobNota||'',link:t.link||'',who:t.assignee});
  });
  return out.sort((a,b)=>a.fecha.localeCompare(b.fecha));
}
function ctSet(p,data){
  if(p.i){const items=p.t.items.map(x=>x.id===p.i.id?Object.assign({},x,data):x);patch('tasks',p.t.id,{items})}
  else patch('tasks',p.t.id,data);
}
function vContenidos(){
  const t=TODAY();const m=S.ct.m||t.slice(0,7);S.ct.m=m;
  const act=S.clients.filter(c=>c.active!==false);
  const cid=S.ct.cli&&byId(S.clients,S.ct.cli)?S.ct.cli:'';
  const P=ctPiezas(cid,m);const lead=isLead();
  const porEnviar=P.filter(p=>!p.aprob&&p.status!=='pendiente');
  const cnt=k=>P.filter(p=>p.aprob===k).length;
  const [y,mo]=m.split('-').map(Number);const first=new Date(y,mo-1,1);const dim=new Date(y,mo,0).getDate();const off=(first.getDay()+6)%7;
  const by={};P.forEach(p=>(by[p.fecha]=by[p.fecha]||[]).push(p));
  const chip=p=>{const ap=CT_AP[p.aprob]||CT_AP[''];return `<button class="ag-chip ${ap[1]} ${p.status==='hecha'?'ok':''}" data-act="open-task" data-id="${p.t.id}" title="${esc(p.title)} · ${STL[p.status]||''} · ${ap[0]}"><i></i>${!cid?`<b>${esc((byId(S.clients,p.t.clientId)||{}).name||'')}</b> `:''}${esc(PL[p.type]||'Pieza')}${p.title&&p.title!==PL[p.type]?' · '+esc(p.title):''}</button>`};
  let cells='';for(let k=0;k<off;k++)cells+='<div class="ag-day out"></div>';
  for(let d=1;d<=dim;d++){const ds=`${m}-${String(d).padStart(2,'0')}`;const L=by[ds]||[];cells+=`<div class="ag-day ${ds===t?'hoy':''}"><span class="dn">${d}</span>${L.map(chip).join('')}</div>`}
  const lista=Object.keys(by).sort().map(ds=>`<div class="ag-ldia"><div class="lbl">${fdate(ds)}</div>${by[ds].map(chip).join('')}</div>`).join('')||'<div class="hint">No hay piezas con fecha este mes.</div>';
  const resp=P.filter(p=>p.aprob==='cambios'||p.aprob==='aprobado').slice(-12).reverse();
  return `<div class="head"><div class="grow"><h1>Calendario de contenidos</h1><p>Las piezas de cada marca en su fecha. Mandalas al cliente para que las apruebe desde su portal.</p></div>
    <div class="tools"><select class="in" id="ct-cli" data-ctui="cli" style="max-width:220px"><option value="">Todas las marcas</option>${act.map(c=>`<option value="${c.id}" ${cid===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>
     <div class="ag-mnav"><button class="btn ghost" data-act="ct-m" data-n="-1" aria-label="Mes anterior">‹</button><b>${fmonth(m)}</b><button class="btn ghost" data-act="ct-m" data-n="1" aria-label="Mes siguiente">›</button></div></div></div>
    <div class="ag-leg">${Object.entries(CT_AP).map(([k,[l,c]])=>`<span class="${c}"><i></i>${l}${k?` <b class="mono">${cnt(k)}</b>`:''}</span>`).join('')}</div>
    ${lead&&cid&&porEnviar.length?`<div class="al" style="margin-bottom:14px"><b>✓</b><div><div class="ttl">${porEnviar.length} pieza${porEnviar.length>1?'s':''} lista${porEnviar.length>1?'s':''} para mostrarle al cliente</div><div class="hint">Las que ya están en curso o terminadas. Ponele el link de Drive o Canva a cada una antes de mandarlas.</div><button class="btn pri" data-w data-act="ct-enviar" style="margin-top:8px">Enviar al portal para aprobar</button></div></div>`:''}
    ${lead&&!cid?'<div class="hint" style="margin:-4px 0 12px">Elegí una marca para mandarle piezas a aprobar.</div>':''}
    <section class="panel ag-cal"><div class="ag-wk">${['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(x=>`<span>${x}</span>`).join('')}</div><div class="ag-grid">${cells}</div></section>
    <section class="panel ag-list">${lista}</section>
    ${resp.length?`<section class="panel" style="margin-top:16px"><div class="ph"><h3>Respuestas del cliente</h3></div><div class="ag-resp">${resp.map(p=>`<div class="row" data-act="open-task" data-id="${p.t.id}"><span class="${(CT_AP[p.aprob]||[])[1]} ag-dot"><i></i></span><div class="grow"><b>${esc(p.title)}</b> · ${esc((byId(S.clients,p.t.clientId)||{}).name||'')}<div class="hint">${(CT_AP[p.aprob]||[''])[0]}${p.nota?': “'+esc(p.nota)+'”':''}</div></div>${p.aprob==='cambios'&&lead?`<button class="btn" data-act="ct-reenv" data-id="${p.key}">Ya lo corregimos, reenviar</button>`:''}</div>`).join('')}</div></section>`:''}`;
}
AG.views.contenidos=vContenidos;
AG.acts.push((a,el)=>{
  switch(a){
    case 'ct-m':S.ct.m=shiftM(S.ct.m||TODAY().slice(0,7),+el.dataset.n);render();return true;
    case 'ct-enviar':{const P=ctPiezas(S.ct.cli,S.ct.m).filter(p=>!p.aprob&&p.status!=='pendiente');
      const byT={};P.forEach(p=>(byT[p.t.id]=byT[p.t.id]||[]).push(p));
      Object.values(byT).forEach(L=>{const t=L[0].t;if(L[0].i){const ids=new Set(L.map(p=>p.i.id));patch('tasks',t.id,{items:t.items.map(x=>ids.has(x.id)?Object.assign({},x,{aprob:'pendiente',aprobNota:''}):x)})}else patch('tasks',t.id,{aprob:'pendiente',aprobNota:''})});
      toast(`${P.length} pieza${P.length>1?'s':''} enviada${P.length>1?'s':''} al portal del cliente`);render();return true}
    case 'ct-reenv':{const p=ctPiezas('',S.ct.m).find(x=>x.key===el.dataset.id);if(p){ctSet(p,{aprob:'pendiente'});toast('Reenviada al cliente')}render();return true}
  }
  return false;
});
AG.changes.push(el=>{if(el.dataset.ctui!=='cli')return false;S.ct.cli=el.value;render();return true});
AG.counts.push(()=>{const n=S.tasks.reduce((a,t)=>a+(isPlan(t)?t.items.filter(i=>i.aprob==='cambios').length:t.aprob==='cambios'?1:0),0);return{contenidos:n?`<span class="ct bad" title="Piezas con cambios pedidos por el cliente">${n}</span>`:''}});
AG.alerts.push(({lead})=>{
  if(!lead)return [];const L=[];S.tasks.forEach(t=>{if(isPlan(t))t.items.forEach(i=>{if(i.aprob==='cambios')L.push([t,i])});else if(t.aprob==='cambios')L.push([t,null])});
  return L.length?[{id:'ct-'+L.map(([t,i])=>(i||t).aprobAt||'').join('').slice(-24),l:'warn',g:'Contenidos',t:`${L.length} pieza${L.length>1?'s':''} con cambios pedidos por el cliente`,d:L.slice(0,3).map(([t,i])=>esc((byId(S.clients,t.clientId)||{}).name||'')+': '+esc((i?i.title||PL[i.type]:t.title)||'pieza')).join(' · '),go:'contenidos'}]:[];
});
// Avisos de aprobación que manda el portal
{const nt0=notifText;notifText=function(n){if(n.kind==='aprobacion')return `${n.cliente||'El cliente'} ${n.estado==='aprobado'?'aprobó':'pidió cambios en'} «${n.title||'una pieza'}»${n.text?': "'+n.text+'"':''}`;return nt0(n)}}
