/* Base · 04-eventos — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ----- Eventos ----- */
const EV_ST=[['propuesta','Propuesta'],['aprobado','Aprobado'],['produccion','En producción'],['realizado','Realizado'],['cerrado','Cerrado']];
const EVL=Object.fromEntries(EV_ST);
const IT_ST=[['por_cotizar','Por cotizar'],['estimado','Estimado'],['referencia','Referencia'],['cotizado','Cotizado'],['confirmado','Confirmado'],['incluido','Incluido'],['aporte','Aporte del cliente']];
const ITL=Object.fromEntries(IT_ST);
const SOFT=['por_cotizar','estimado','referencia'],FREE=['incluido','aporte'];
const PAY=[['','Sin definir'],['pendiente','Pendiente'],['sena','Seña pagada'],['pagado','Pagado']];
const DEF_SECS=['Exterior y técnica','Interior y experiencias','Hospitality','PR box e invitados','Staff y operativa','Contenido y paid','Campaña y teaser'];
const costOf=id=>byId(S.costos,id)||{id,cost:0,deposit:0,paid:0,payStatus:''};
const itTotal=i=>(+i.qty||0)*(+i.price||0);
const counts=i=>!i.optional&&!(i.alt&&i.pick===false);
const nf=n=>Math.round(Number(n)||0).toLocaleString('es-PY');
/* Montos en Gs. con punto de miles en los campos: se escribe 2000 y se ve 2.000 */
const gsDots=n=>String(Math.abs(Math.round(+n||0))).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const gsF=n=>{n=Math.round(+n||0);return n?(n<0?'-':'')+gsDots(n):''};
const gsP=s=>{s=String(s??'').trim();const neg=s.startsWith('-');const d=s.replace(/[^\d]/g,'');return d?(neg?-1:1)*+d:0};
const gsv=el=>el.dataset&&el.dataset.gs!=null?(el.value.trim()===''?'':String(gsP(el.value))):el.value;
document.addEventListener('input',e=>{const el=e.target;if(!el.dataset||el.dataset.gs==null)return;
  const pos=el.selectionStart||0,before=el.value.slice(0,pos).replace(/\D/g,'').length,neg=el.value.trim().startsWith('-');
  const d=el.value.replace(/\D/g,'').replace(/^0+(?=\d)/,'');const f=(neg?'-':'')+(d?d.replace(/\B(?=(\d{3})+(?!\d))/g,'.'):'');
  if(f===el.value)return;el.value=f;let i=neg?1:0,c=0;while(i<f.length&&c<before){if(/\d/.test(f[i]))c++;i++}try{el.setSelectionRange(i,i)}catch(_){}},true);
function evCalc(e){
  const its=S.items.filter(i=>i.eventId===e.id);
  const base=its.filter(counts);const sub=base.reduce((a,i)=>a+itTotal(i),0);
  const cont=sub*(+e.cont||0)/100,fee=sub*(+e.fee||0)/100,pre=sub+cont+fee,iva=pre*(+e.iva||0)/100,total=pre+iva;
  const opt=its.filter(i=>i.optional).reduce((a,i)=>a+itTotal(i),0);
  const wc=base.filter(i=>+costOf(i.id).cost>0);
  const cost=wc.reduce((a,i)=>a+(+costOf(i.id).cost),0);
  const util=wc.reduce((a,i)=>a+itTotal(i)-(+costOf(i.id).cost),0);
  const noCost=base.filter(i=>itTotal(i)>0&&!(+costOf(i.id).cost));
  const soft=base.filter(i=>SOFT.includes(i.status||'por_cotizar'));
  const noPrice=base.filter(i=>!itTotal(i)&&!FREE.includes(i.status));
  const noSup=base.filter(i=>itTotal(i)>0&&!i.supplier&&!FREE.includes(i.status));
  const paid=base.reduce((a,i)=>a+(+costOf(i.id).paid||0),0);
  const owe=wc.filter(i=>(+costOf(i.id).paid||0)<(+costOf(i.id).cost));
  return{its,base,sub,cont,fee,pre,iva,total,opt,cost,util,noCost,soft,noPrice,noSup,paid,owe,gain:util+fee,pend:soft.length+noPrice.length};
}
function daysTo(d){if(!d)return'';const n=ddiff(TODAY(),d);return n===0?'Es hoy':n>0?`Faltan ${n} día${n>1?'s':''}`:`Hace ${-n} día${n<-1?'s':''}`}
function vEventos(){
  const e=S.ev&&byId(S.eventos,S.ev);if(e)return evDetail(e);S.ev=null;
  const list=S.eventos.slice().sort((a,b)=>(a.date||'9').localeCompare(b.date||'9'));
  return `<div class="head"><div class="grow"><h1>Eventos</h1><p>Presupuestos con precio al cliente, costo real, recargo y lo que falta cerrar.</p></div><div class="tools" data-w><button class="btn pri" data-act="new-event">${I.plus}Nuevo evento</button></div></div>
  ${list.length?`<div class="cards">${list.map(e=>{const c=evCalc(e);const cl=byId(S.clients,e.clientId);return `<button class="panel ccard evcard" data-act="open-event" data-id="${e.id}"><h3>${esc(e.name||'Evento sin nombre')}</h3><div class="sub">${cl?esc(cl.name)+' · ':''}${e.date?fdate(e.date)+' · '+daysTo(e.date):'Sin fecha'}</div><div><span class="tag ${['aprobado','produccion'].includes(e.status)?'on':''}">${EVL[e.status||'propuesta']}</span></div><div class="total">${gs(c.total)}</div><div class="stats"><span><b>${c.base.length-c.soft.length}</b>/${c.base.length} firmes</span><span><b class="${c.pend?'bad':''}">${c.pend}</b>pendientes</span>${S.isOwner?`<span><b>${nf(c.gain/1e6)}M</b>ganancia</span>`:''}</div></button>`}).join('')}</div>`
  :`<div class="panel empty">${loading()?'Cargando…':`<b>Sin eventos</b>Creá el primer evento y cargá sus ítems por rubro.<button class="btn pri" data-w data-act="new-event">${I.plus}Nuevo evento</button>`}</div>`}`;
}
function evDetail(e){
  const ro=S.canWrite===false?'disabled':'';const b=`eventos|${e.id}|`;const c=evCalc(e);const own=S.isOwner;const tab=S.evTab||'ppto';
  const num=(id,f,l,step)=>step==='gs'?`<div class="f"><label for="${id}">${l}</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="${id}" data-bind="${b}${f}" value="${gsF(e[f])}" ${ro}></span></div>`:`<div class="f"><label for="${id}">${l}</label><input type="number" class="in" id="${id}" data-bind="${b}${f}" value="${esc(e[f]??'')}" ${step?`step="${step}"`:''} ${ro}></div>`;
  const tabs=[['ppto','Presupuesto'],['falta',`Qué falta${c.pend?' ('+c.pend+')':''}`]].concat(own?[['pagos','Pagos a proveedores']]:[]).concat([['cliente','Versión cliente']]);
  let body={ppto:evPpto,falta:evFalta,pagos:evPagos,cliente:evCliente}[tab];if(tab==='pagos'&&!own)body=evPpto;
  return `<div class="evtop"><button class="btn ghost" data-act="ev-back">← Eventos</button><input class="ttl-in" id="ev-name" data-bind="${b}name" value="${esc(e.name||'')}" placeholder="Nombre del evento" ${ro}>${sel('ev-st',b+'status',EV_ST,e.status||'propuesta',ro)}
  ${S.confirm==='e:'+e.id?`<div class="confirm">¿Borrar el evento y sus ${c.its.length} ítems?<button class="btn danger" data-act="del-event" data-id="${e.id}">Borrar</button><button class="btn" data-act="cancel-confirm">Cancelar</button></div>`:`<button class="btn ghost" data-w data-act="ask-del" data-k="e:${e.id}">Borrar</button>`}</div>
  <section class="panel params">
   <div class="f"><label for="ev-cl">Cliente</label>${sel('ev-cl',b+'clientId',[['','—']].concat(S.clients.map(x=>[x.id,x.name])),e.clientId||'',ro)}</div>
   <div class="f"><label for="ev-date">Fecha</label><input type="date" class="in" id="ev-date" data-bind="${b}date" value="${esc(e.date||'')}" ${ro}></div>
   <div class="f"><label for="ev-place">Lugar</label><input class="in" id="ev-place" data-bind="${b}place" value="${esc(e.place||'')}" ${ro}></div>
   ${num('ev-gu','guests','Invitados')}${num('ev-at','attendance','Asistencia esp.')}${num('ev-ho','hosp','Hospitality pax')}
   ${num('ev-mk','markup','Recargo %')}${num('ev-fee','fee','Fee agencia %')}${num('ev-ct','cont','Contingencia %')}${num('ev-iva','iva','IVA %')}${num('ev-tc','tc','TC Gs./USD','gs')}
   <div class="f"><label for="ev-con">Concepto</label><input class="in" id="ev-con" data-bind="${b}concept" value="${esc(e.concept||'')}" ${ro}></div>
  </section>
  <div class="kstrip">
   <div class="panel kpi"><span class="n">${gs(c.total)}</span><span class="t">Total al cliente con IVA${e.tc?` · USD ${nf(c.total/(+e.tc))}`:''}</span></div>
   <div class="panel kpi"><span class="n">${c.base.length-c.soft.length}/${c.base.length}</span><span class="t">Ítems con cotización firme</span></div>
   <div class="panel kpi ${c.pend?'bad':''}"><span class="n">${c.pend}</span><span class="t">Pendientes de cotizar o sin precio</span></div>
   <div class="panel kpi">${own?`<span class="n">${gs(c.gain)}</span><span class="t">Ganancia estimada (recargo + fee)</span>`:`<span class="n">${e.date?daysTo(e.date):'—'}</span><span class="t">${e.date?fdate(e.date):'Sin fecha'}</span>`}</div>
  </div>
  <div class="tools" style="margin-bottom:14px"><div class="seg">${tabs.map(([k,l])=>`<button class="${tab===k?'on':''}" data-act="ev-tab" data-t="${k}">${l}</button>`).join('')}</div></div>
  <div class="evgrid"><div class="stack">${body(e,c)}</div>${evSummary(e,c)}</div>`;
}
function secsOf(e){const s=(e.sections||[]).slice();S.items.filter(i=>i.eventId===e.id&&i.sec&&!s.includes(i.sec)).forEach(i=>{if(!s.includes(i.sec))s.push(i.sec)});return s}
const byCode=(a,b)=>String(a.code||'').localeCompare(String(b.code||''),undefined,{numeric:true})||(a.ord||0)-(b.ord||0);
function evPpto(e,c){
  const own=S.isOwner;const mk=+e.markup||0;
  const secs=secsOf(e);
  return secs.map(sec=>{
    const its=c.its.filter(i=>i.sec===sec).sort(byCode);const st=its.filter(counts).reduce((a,i)=>a+itTotal(i),0);
    const sc=own?its.filter(counts).reduce((a,i)=>a+(+costOf(i.id).cost||0),0):0;
    return `<section class="panel"><div class="sech"><h3>${esc(sec)}</h3><button class="btn" data-w data-act="new-item" data-sec="${esc(sec)}">${I.plus}Ítem</button></div>
    ${its.length?`<div class="tbl"><table><thead><tr><th>Cód.</th><th>Concepto</th><th class="n">Cant.</th><th>Unidad</th><th class="n">Precio unit.</th><th class="n">Total cliente</th><th>Estado</th><th>Proveedor</th>${own?'<th class="n">Costo real</th><th class="n">Utilidad</th>':''}</tr></thead><tbody>
    ${its.map(i=>{const co=+costOf(i.id).cost||0,t=itTotal(i);const u=t-co;const pct=co?u/co*100:null;
      return `<tr class="it ${counts(i)?'':'off'}" data-act="open-item" data-id="${i.id}"><td class="mono muted">${esc(i.code||'')}</td><td><span class="cn">${esc(i.name||'Ítem sin nombre')}</span>${i.optional?' <span class="ptag">Opcional</span>':''}${i.alt?` <span class="ptag">${esc(i.alt)}${i.pick===false?' · alternativa':' · elegida'}</span>`:''}${i.scope?`<span class="sc">${esc(i.scope)}</span>`:''}</td><td class="n">${nf(i.qty)}</td><td>${esc(i.unit||'')}</td><td class="n">${nf(i.price)}</td><td class="n">${t?nf(t):'<span class="na">—</span>'}</td><td><span class="ist ist-${i.status||'por_cotizar'}">${ITL[i.status||'por_cotizar']}</span></td><td>${esc(i.supplier||'')}</td>${own?`<td class="n">${co?nf(co):(t?'<span class="due warn">falta</span>':'<span class="na">—</span>')}</td><td class="n">${co?`${nf(u)}<br><span class="mg ${u<0?'neg':pct<mk?'low':'ok'}">${pct>=0?'+':''}${Math.round(pct)}%</span>`:'<span class="na">—</span>'}</td>`:''}</tr>`}).join('')}
    </tbody><tfoot><tr><td></td><td>Subtotal ${esc(sec.toLowerCase())}</td><td></td><td></td><td></td><td class="n">${nf(st)}</td><td></td><td></td>${own?`<td class="n">${nf(sc)}</td><td></td>`:''}</tr></tfoot></table></div>`:'<div class="empty" style="padding:16px">Sin ítems en este rubro.</div>'}</section>`;
  }).join('')+`<div class="addlink" data-w style="grid-template-columns:minmax(0,1fr) auto"><input class="in" id="new-sec" placeholder="Nuevo rubro (ej. Ambientación)"><button class="btn" data-act="add-sec" data-id="${e.id}">${I.plus}Agregar rubro</button></div>`;
}
function evSummary(e,c){
  const own=S.isOwner;const tc=+e.tc||0;
  const l=(k,v,cls)=>`<div class="l ${cls||''}"><span>${k}</span><span>${v}</span></div>`;
  return `<aside class="panel" style="position:sticky;top:12px"><div class="sum"><h3>Cierre presupuestario</h3>
   ${l('Subtotal base',gs(c.sub))}${l(`Contingencia ${+e.cont||0}%`,gs(c.cont))}${l(`Fee agencia ${+e.fee||0}%`,gs(c.fee))}${l('Subtotal antes de IVA',gs(c.pre))}${l(`IVA ${+e.iva||0}%`,gs(c.iva))}${l('Total al cliente',gs(c.total),'t')}${tc?l('Referencia USD','USD '+nf(c.total/tc),'m'):''}${c.opt?l('Opcionales no incluidos',gs(c.opt),'m'):''}</div>
   ${own?`<div class="sum own"><div class="secrow"><h3>Lo que ganás</h3><span class="lock">Solo vos</span></div>
   ${l('Costo real cargado',gs(c.cost))}${l('Utilidad por recargo',gs(c.util))}${l('Fee agencia',gs(c.fee))}${l('Ganancia estimada',gs(c.gain),'t')}${c.cost?l('Recargo real promedio',Math.round(c.util/c.cost*100)+'% (meta '+(+e.markup||0)+'%)','m'):''}${c.cont?l('Contingencia si no se usa',gs(c.cont),'m'):''}
   ${c.noCost.length?`<div class="hint" style="margin-top:6px;color:var(--warn)">${c.noCost.length} ítem${c.noCost.length>1?'s':''} con precio pero sin costo real cargado, por ${gs(c.noCost.reduce((a,i)=>a+itTotal(i),0))}. Su utilidad todavía no está contada.</div>`:''}
   ${l('Pagado a proveedores',gs(c.paid),'m')}${l('Saldo a proveedores',gs(c.cost-c.paid),'m')}</div>`:''}</aside>`;
}
function evFalta(e,c){
  const row=(i,why)=>`<div class="row" data-act="open-item" data-id="${i.id}"><span class="mono muted" style="width:52px">${esc(i.code||'')}</span><div class="main"><div class="ttl">${esc(i.name||'Ítem sin nombre')}</div><div class="sub">${esc(i.sec||'')}${i.supplier?' · '+esc(i.supplier):''}</div></div>${why}${itTotal(i)?`<span class="money muted" style="font-size:12px">${gs(itTotal(i))}</span>`:''}</div>`;
  const blk=(t,h,arr,why)=>`<section class="panel"><div class="ph"><h3>${t} <span class="mono muted" style="font-size:13px;font-weight:500">${arr.length}</span></h3><span class="hint">${h}</span></div><div class="rows">${arr.length?arr.sort(byCode).map(i=>row(i,why(i))).join(''):'<div class="empty" style="padding:14px">Nada pendiente acá.</div>'}</div></section>`;
  let out=blk('Sin cotización firme','Estimados, referencias y por cotizar',c.soft.slice(),i=>`<span class="ist ist-${i.status||'por_cotizar'}">${ITL[i.status||'por_cotizar']}</span>`)
   +blk('Sin precio','Cuentan en el presupuesto pero están en cero',c.noPrice.slice(),()=>'<span class="xtag">Sin precio</span>')
   +blk('Sin proveedor asignado','',c.noSup.slice(),()=>'');
  if(S.isOwner)out+=blk('Sin costo real','Tienen precio al cliente pero no cargaste lo que te cuesta',c.noCost.slice(),()=>'<span class="due warn">Falta costo</span>')
   +blk('Saldo pendiente con proveedores','',c.owe.slice(),i=>`<span class="money" style="font-size:12px">Debés ${gs(+costOf(i.id).cost-(+costOf(i.id).paid||0))}</span>`);
  return out;
}
function evPagos(e,c){
  const groups={};c.base.filter(i=>+costOf(i.id).cost>0).forEach(i=>{const k=i.supplier||'Sin proveedor';(groups[k]=groups[k]||[]).push(i)});
  const keys=Object.keys(groups).sort();
  if(!keys.length)return `<div class="panel empty">Cargá el costo real de cada ítem para ver acá lo que tenés que pagar.</div>`;
  return keys.map(k=>{const its=groups[k];const tc=its.reduce((a,i)=>a+(+costOf(i.id).cost),0),tp=its.reduce((a,i)=>a+(+costOf(i.id).paid||0),0);
   return `<section class="panel"><div class="sech"><h3>${esc(k)}</h3><span class="money ${tc-tp>0?'':'muted'}">${tc-tp>0?'Saldo '+gs(tc-tp):'Pagado'}</span></div><div class="tbl"><table style="min-width:640px"><thead><tr><th>Ítem</th><th class="n">Costo</th><th class="n">Seña</th><th class="n">Pagado</th><th class="n">Saldo</th><th>Estado</th></tr></thead><tbody>${its.sort(byCode).map(i=>{const co=costOf(i.id);return `<tr class="it" data-act="open-item" data-id="${i.id}"><td><span class="cn">${esc(i.name)}</span><span class="sc">${esc(i.code||'')}</span></td><td class="n">${nf(co.cost)}</td><td class="n">${nf(co.deposit)}</td><td class="n">${nf(co.paid)}</td><td class="n">${nf((+co.cost)-(+co.paid||0))}</td><td>${co.payStatus?`<span class="ist ${co.payStatus==='pagado'?'ist-cotizado':co.payStatus==='sena'?'ist-estimado':'ist-por_cotizar'}">${PAY.find(p=>p[0]===co.payStatus)[1]}</span>`:'<span class="na">—</span>'}</td></tr>`}).join('')}</tbody><tfoot><tr><td>Total</td><td class="n">${nf(tc)}</td><td></td><td class="n">${nf(tp)}</td><td class="n">${nf(tc-tp)}</td><td></td></tr></tfoot></table></div></section>`}).join('');
}
function clientRows(e,c){
  const rows=[];secsOf(e).forEach(sec=>{c.its.filter(i=>i.sec===sec&&counts(i)).sort(byCode).forEach(i=>rows.push({sec,i}))});return rows;
}
function evCliente(e,c){
  const val=i=>itTotal(i)?nf(itTotal(i)):FREE.includes(i.status)?ITL[i.status]:'A confirmar';
  const alts={};c.its.filter(i=>i.alt).forEach(i=>{(alts[i.alt]=alts[i.alt]||[]).push(i)});
  const opts=c.its.filter(i=>i.optional).sort(byCode);
  return `<section class="panel"><div class="sech"><h3>Así lo ve el cliente</h3><div class="tools"><button class="btn" data-act="copy-client" data-id="${e.id}">Copiar para Excel</button>${downloads?`<button class="btn" data-act="dl-client" data-id="${e.id}">Descargar CSV</button>`:''}</div></div>
  <p class="hint" style="margin:0 14px 10px">Sin costos reales, utilidad ni proveedores. Los precios ya llevan tu recargo.</p>
  <div class="tbl"><table style="min-width:700px"><thead><tr><th>Cód.</th><th>Concepto</th><th class="n">Cant.</th><th>Unidad</th><th class="n">Precio unit.</th><th class="n">Total Gs.</th></tr></thead><tbody>
  ${secsOf(e).map(sec=>{const its=c.its.filter(i=>i.sec===sec&&counts(i)).sort(byCode);if(!its.length)return'';return `<tr><td colspan="6" style="font-weight:700;background:var(--sunk)">${esc(sec)}</td></tr>`+its.map(i=>`<tr><td class="mono muted">${esc(i.code||'')}</td><td><span class="cn">${esc(i.name)}</span>${i.scope?`<span class="sc">${esc(i.scope)}</span>`:''}</td><td class="n">${nf(i.qty)}</td><td>${esc(i.unit||'')}</td><td class="n">${itTotal(i)?nf(i.price):''}</td><td class="n">${val(i)}</td></tr>`).join('')}).join('')}
  </tbody><tfoot>${[['Subtotal',c.sub],[`Contingencia ${+e.cont||0}%`,c.cont],[`Fee agencia ${+e.fee||0}%`,c.fee],[`IVA ${+e.iva||0}%`,c.iva],['TOTAL GENERAL',c.total]].map(([k,v])=>`<tr><td></td><td>${k}</td><td></td><td></td><td></td><td class="n">${nf(v)}</td></tr>`).join('')}</tfoot></table></div></section>
  ${Object.keys(alts).length?`<section class="panel"><div class="sech"><h3>Opciones para elegir</h3></div><div class="rows">${Object.entries(alts).map(([g,its])=>its.map(i=>`<div class="row" data-act="open-item" data-id="${i.id}"><span class="ptag">${esc(g)}</span><div class="main"><div class="ttl">${esc(i.name)}</div><div class="sub">${esc(i.scope||'')}</div></div>${i.pick!==false?'<span class="tag on">Incluida en el total</span>':''}<span class="money">${gs(itTotal(i))}</span></div>`).join('')).join('')}</div></section>`:''}
  ${opts.length?`<section class="panel"><div class="sech"><h3>Opcionales no incluidos</h3><span class="money">${gs(c.opt)}</span></div><div class="rows">${opts.map(i=>`<div class="row" data-act="open-item" data-id="${i.id}"><div class="main"><div class="ttl">${esc(i.name)}</div><div class="sub">${esc(i.scope||'')}</div></div><span class="money">${itTotal(i)?gs(itTotal(i)):'A confirmar'}</span></div>`).join('')}</div></section>`:''}`;
}
function clientTable(e){
  const c=evCalc(e);const L=[[e.name||'Presupuesto',e.date||''],[],['Rubro','Código','Concepto','Alcance','Cant.','Unidad','Precio unit. Gs.','Total Gs.']];
  clientRows(e,c).forEach(({sec,i})=>L.push([sec,i.code||'',i.name||'',i.scope||'',+i.qty||0,i.unit||'',itTotal(i)?Math.round(+i.price):'',itTotal(i)?Math.round(itTotal(i)):(FREE.includes(i.status)?ITL[i.status]:'A confirmar')]));
  L.push([]);[['Subtotal',c.sub],[`Contingencia ${+e.cont||0}%`,c.cont],[`Fee agencia ${+e.fee||0}%`,c.fee],[`IVA ${+e.iva||0}%`,c.iva],['TOTAL GENERAL',c.total]].forEach(([k,v])=>L.push(['','',k,'','','','',Math.round(v)]));
  const op=c.its.filter(i=>i.optional);if(op.length){L.push([]);L.push(['Opcionales no incluidos']);op.sort(byCode).forEach(i=>L.push([i.sec||'',i.code||'',i.name||'',i.scope||'',+i.qty||0,i.unit||'',Math.round(+i.price||0),Math.round(itTotal(i))]))}
  return L;
}
function itemForm(i){
  const ro=S.canWrite===false?'disabled':'';const b=`items|${i.id}|`;const e=byId(S.eventos,i.eventId)||{};const co=costOf(i.id);const t=itTotal(i);const mk=+e.markup||0;
  const u=t-(+co.cost||0);
  return `<input class="ttl-in" id="i-name" data-bind="${b}name" value="${esc(i.name||'')}" placeholder="Concepto" ${ro}>
  <div class="f"><label for="i-scope">Alcance / descripción</label><input class="in" id="i-scope" data-bind="${b}scope" value="${esc(i.scope||'')}" ${ro}></div>
  <div class="fields2">
   <div class="f"><label for="i-sec">Rubro</label>${sel('i-sec',b+'sec',secsOf(e).map(x=>[x,x]),i.sec||'',ro)}</div>
   <div class="f"><label for="i-code">Código</label><input class="in" id="i-code" data-bind="${b}code" value="${esc(i.code||'')}" ${ro}></div>
   <div class="f"><label for="i-qty">Cantidad</label><input type="number" min="0" class="in" id="i-qty" data-bind="${b}qty" value="${esc(i.qty??1)}" ${ro}></div>
   <div class="f"><label for="i-unit">Unidad</label><input class="in" id="i-unit" data-bind="${b}unit" value="${esc(i.unit||'')}" placeholder="unidad, persona, servicio…" ${ro}></div>
   <div class="f"><label for="i-price">Precio unit. al cliente (Gs.)</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="i-price" data-bind="${b}price" value="${gsF(i.price)}" ${ro}></span></div>
   <div class="f"><span class="lbl">Total al cliente</span><b class="money" style="padding:7px 0">${gs(t)}</b></div>
   <div class="f"><label for="i-st">Estado</label>${sel('i-st',b+'status',IT_ST,i.status||'por_cotizar',ro)}</div>
   <div class="f"><label for="i-sup">Proveedor</label><input class="in" id="i-sup" data-bind="${b}supplier" value="${esc(i.supplier||'')}" ${ro}></div>
   <div class="f"><label for="i-own">Responsable</label>${sel('i-own',b+'owner',[['','—']].concat(S.team.map(p=>[p.id,p.name])),i.owner||'',ro)}</div>
   <div class="f"><label for="i-opt">¿Entra en el total?</label>${sel('i-opt',b+'optional',[['false','Sí, es parte del presupuesto'],['true','No, es opcional']],String(!!i.optional),ro)}</div>
   <div class="f"><label for="i-alt">Grupo de opciones</label><input class="in" id="i-alt" data-bind="${b}alt" value="${esc(i.alt||'')}" placeholder="Ej. Sonido · opción A/B" ${ro}></div>
   ${i.alt?`<div class="f"><label for="i-pick">Esta opción</label>${sel('i-pick',b+'pick',[['true','Es la elegida (suma)'],['false','Es alternativa (no suma)']],String(i.pick!==false),ro)}</div>`:''}
  </div>
  ${S.isOwner?`<div class="fin"><div class="secrow"><span class="lbl">Costo y pagos</span><span class="lock">Solo lo ve dirección</span></div>
   <div class="fields2">
    <div class="f"><label for="k-cost">Costo real total (Gs.)</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="k-cost" data-cost="${i.id}|cost" value="${gsF(co.cost)}"></span></div>
    <div class="f"><span class="lbl">Utilidad</span><b class="money" style="padding:7px 0">${co.cost?`${gs(u)} <span class="mg ${u<0?'neg':u/co.cost*100<mk?'low':'ok'}">(${Math.round(u/co.cost*100)}%)</span>`:'—'}</b></div>
    <div class="f"><label for="k-dep">Seña pagada</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="k-dep" data-cost="${i.id}|deposit" value="${gsF(co.deposit)}"></span></div>
    <div class="f"><label for="k-paid">Total pagado al proveedor</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="k-paid" data-cost="${i.id}|paid" value="${gsF(co.paid)}"></span></div>
    <div class="f"><label for="k-pay">Estado del pago</label><select class="in" id="k-pay" data-cost="${i.id}|payStatus">${PAY.map(([k,l])=>`<option value="${k}" ${(co.payStatus||'')===k?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="f"><span class="lbl">Saldo</span><b class="money" style="padding:7px 0">${gs((+co.cost||0)-(+co.paid||0))}</b></div>
   </div>
   <button class="btn" style="align-self:flex-start" data-act="calc-price" data-id="${i.id}" ${co.cost?'':'disabled'}>Poner precio = costo + ${mk}%${co.cost?` → ${gs(Math.ceil((+co.cost)*(1+mk/100)/Math.max(1,+i.qty||1)/1000)*1000)} c/u`:''}</button></div>`:''}
  <div class="f"><label for="i-notes">Notas</label><textarea class="in" id="i-notes" rows="3" data-bind="${b}notes" data-delay="900" ${ro}>${esc(i.notes||'')}</textarea></div>`;
}
function costPatch(iid,field,val){
  if(!db)return;const it=byId(S.items,iid);const c=costOf(iid);
  const n={eventId:it?it.eventId:'',cost:+c.cost||0,deposit:+c.deposit||0,paid:+c.paid||0,payStatus:c.payStatus||''};
  n[field]=field==='payStatus'?val:(+val||0);
  if(field==='paid'&&n.cost&&n.paid>=n.cost)n.payStatus='pagado';
  const k=S.costos.findIndex(x=>x.id===iid);const o=Object.assign({id:iid},n);if(k<0)S.costos.push(o);else S.costos[k]=o;
  const key='costos/'+iid;clearTimeout(timers[key]);timers[key]=setTimeout(()=>chain(key,()=>db.doc(key).set(Object.assign({},n,{updatedAt:Date.now()}))),500);
}
function nextCode(eid){let m=0;S.items.filter(i=>i.eventId===eid).forEach(i=>{const x=/(\d+)\s*$/.exec(i.code||'');if(x)m=Math.max(m,+x[1])});return 'R-'+String(m+1).padStart(3,'0')}
async function exportCSV(e){
  const rows=clientTable(e);const csv='﻿'+rows.map(r=>r.map(v=>{v=String(v??'');return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(';')).join('\r\n');
  try{await downloads.save({filename:`Presupuesto ${(e.name||'evento').replace(/[\\/:*?"<>|]/g,'')}.csv`,data:csv})}catch(err){if(err&&err.code!=='declined')toast('No se pudo descargar. Usá "Copiar para Excel".',1)}
}
