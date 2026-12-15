/* Base · 06-administracion — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ----- Administración ----- */
const COB=[['por_facturar','Por facturar'],['facturado','Facturado'],['cobrado','Cobrado']];
const COBL=Object.fromEntries(COB);
function incomeLines(m){
  const L=[];
  S.clients.forEach(c=>{if(c.active===false)return;const f=+finOf(c.id).fee||0;if(f)L.push({id:`fee__${c.id}__${m}`,kind:'Fee mensual',clientId:c.id,concept:'Fee de '+MESL[+m.slice(5)-1].toLowerCase(),amount:f});
    const x=clientMonth(c.id,m);if(x.amount)L.push({id:`ext__${c.id}__${m}`,kind:'Extras de alcance',clientId:c.id,concept:`${x.count} pieza${x.count>1?'s':''} fuera de alcance`,amount:x.amount})});
  S.campanas.forEach(cp=>{if(!(cp.months||[]).includes(m))return;const a=S.contrataciones.filter(x=>x.campaignId===cp.id).reduce((s,x)=>s+(+x.price||0),0);if(a)L.push({id:`inf__${cp.id}__${m}`,kind:'Influencers',clientId:cp.clientId,concept:cp.name,amount:a})});
  S.eventos.forEach(e=>{if((e.status||'propuesta')==='propuesta')return;const em=e.billMonth||(e.date||'').slice(0,7);if(em!==m)return;L.push({id:`ev__${e.id}`,kind:'Evento',clientId:e.clientId,concept:e.name||'Evento',amount:evCalc(e).total})});
  avExtrasIncome(m).forEach(x=>{if(x.amount)L.push({id:`avx__${x.cid}__${m}`,kind:'Extras audiovisual',clientId:x.cid,concept:`${x.n} reel${x.n>1?'s':''} extra de audiovisual`,amount:x.amount})});
  S.cobros.filter(x=>x.manual&&x.month===m).forEach(x=>L.push({id:x.id,kind:'Otro ingreso',clientId:x.clientId,concept:x.concept,amount:+x.amount||0,manual:true}));
  return admOv(L.map(l=>{const st=byId(S.cobros,l.id)||{};return Object.assign(l,{st,status:st.status||'por_facturar'})}),'cobros');
}
// Ajustes a mano de dirección sobre cualquier línea (también las automáticas): monto, concepto, detalle o quitarla del mes.
// Se guardan en el mismo documento de la línea (cobros/pagos con su id): amountOv, conceptOv, detailOv, hidden.
function admOv(L,coll){
  return L.map(l=>{const st=l.st||byId(S[coll],l.id)||{};const o=Object.assign(l,{st,coll,auto:{amount:l.amount,concept:l.concept,detail:l.detail}});
    if(!l.manual){if(st.amountOv!=null&&st.amountOv!=='')o.amount=+st.amountOv||0;if(st.conceptOv)o.concept=st.conceptOv;if(st.detailOv!=null&&st.detailOv!=='')o.detail=st.detailOv;
      o.edited=(st.amountOv!=null&&st.amountOv!=='')||!!st.conceptOv||(st.detailOv!=null&&st.detailOv!=='');o.hidden=!!st.hidden}
    return o}).filter(l=>!l.hidden||S.admShowHidden);
}
function expenseLines(m){
  const L=[];
  S.team.forEach(p=>{const n=byId(S.nomina,p.id);if(n&&+n.amount)L.push({id:`nom__${p.id}__${m}`,kind:'Equipo',concept:p.name,detail:p.role||'',amount:+n.amount})});
  S.contrataciones.forEach(ct=>{const cp=byId(S.campanas,ct.campaignId);if(!cp||!(cp.months||[]).includes(m))return;const ci=ciOf(ct.id);if(!+ci.cost)return;L.push({id:`infp__${ct.id}__${m}`,kind:'Influencers',concept:infName(ct.influencerId),detail:cp.name,amount:+ci.cost,inf:{ct:ct.id,m},status:((ci.pays||{})[m]||{}).status==='pagado'?'pagado':'pendiente'})});
  S.eventos.forEach(e=>{if((e.status||'propuesta')==='propuesta'||(e.date||'').slice(0,7)!==m)return;const g={};evCalc(e).base.forEach(i=>{const co=costOf(i.id);if(!+co.cost)return;const k=i.supplier||'Sin proveedor';g[k]=g[k]||{cost:0,paid:0};g[k].cost+=+co.cost;g[k].paid+=+co.paid||0});
    Object.entries(g).forEach(([k,v])=>L.push({id:`evp__${e.id}__${k}`,kind:'Proveedores de eventos',concept:k,detail:e.name,amount:v.cost,paid:v.paid,ev:e.id,status:v.paid>=v.cost?'pagado':'pendiente'}))});
  {const g={};avCostLines(m).forEach(l=>{const k=l.prov||'_';g[k]=g[k]||{a:0,n:0};g[k].a+=l.amount;g[k].n+=l.qty});Object.entries(g).forEach(([p,v])=>{if(v.a)L.push({id:`av__${p}__${m}`,kind:'Audiovisual',concept:provName(p),detail:`${v.n} servicio${v.n>1?'s':''} del mes`,amount:v.a})})}
  S.pagos.filter(x=>x.manual&&x.month===m).forEach(x=>L.push({id:x.id,kind:x.category||'Otro gasto',concept:x.concept,detail:x.detail||'',amount:+x.amount||0,manual:true}));
  return admOv(L.map(l=>{if(l.inf||l.ev)return l;const st=byId(S.pagos,l.id)||{};return Object.assign(l,{st,status:st.status||'pendiente'})}),'pagos');
}
// Celdas de concepto/detalle/monto: texto normal o, en modo edición, campos para corregir
function admCell(x,f,cls){
  const ed=S.admEd===x.id;const v=f==='amount'?x.amount:(x[f]||'');
  if(!ed)return f==='amount'?`${nf(v)}${x.edited&&x.auto.amount!==x.amount?`<br><span class="hint">calculado ${nf(x.auto.amount)}</span>`:''}`:esc(v);
  return f==='amount'?`<span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" style="text-align:right;width:150px" id="ae-${f}-${x.id}" data-admed="${x.coll}|${x.id}|${f}" value="${gsF(v)}" aria-label="Monto"></span>`
    :`<input class="in" id="ae-${f}-${x.id}" data-admed="${x.coll}|${x.id}|${f}" value="${esc(v)}" aria-label="${f==='concept'?'Concepto':'Detalle'}">`;
}
function admBtns(x){
  if(x.hidden)return `<button class="btn ghost" data-act="adm-restore" data-c="${x.coll}" data-id="${x.id}">Restaurar</button>`;
  const ed=S.admEd===x.id,del=S.admDel===x.id;
  return `<span style="white-space:nowrap">${ed?`<button class="btn" data-act="adm-ed" data-id="">Listo</button>${x.edited?` <button class="btn ghost" data-act="adm-reset" data-c="${x.coll}" data-id="${x.id}" title="Volver al monto calculado">Deshacer cambios</button>`:''}`:`<button class="btn ghost" data-act="adm-ed" data-id="${x.id}" aria-label="Editar">✎</button>`}
    <button class="btn ghost danger" data-act="adm-del" data-c="${x.coll}" data-id="${x.id}" aria-label="Eliminar">${del?'¿Eliminar?':'×'}</button></span>`;
}
function admPatch(coll,id,data){
  if(!db)return;const cur=byId(S[coll],id)||{};const o=Object.assign({},cur,data);delete o.id;
  const k=S[coll].findIndex(x=>x.id===id);const lo=Object.assign({id},o);if(k<0)S[coll].push(lo);else S[coll][k]=lo;
  const key=coll+'/'+id;clearTimeout(timers[key]);timers[key]=setTimeout(()=>chain(key,()=>db.doc(key).set(Object.assign({},o,{updatedAt:Date.now()}))),400);
}
function vAdmin(){
  if(!S.isOwner)return `<div class="head"><div class="grow"><h1>Administración</h1></div></div><div class="panel empty"><b>Sección reservada a dirección</b>Acá se manejan cobros, pagos y nómina. Solo la ve dirección (Fabi y Angie).</div>`;
  const m=S.admMonth||(S.admMonth=TODAY().slice(0,7));const tab=S.admTab||'res';admMemo={};
  const inc=incomeLines(m),exp=expenseLines(m);const meta=+finCfg().meta||30;
  const sum=(a,f)=>a.reduce((s,x)=>s+(f?f(x):x.amount),0);
  const I_tot=sum(inc),I_cob=sum(inc.filter(x=>x.status==='cobrado')),I_fac=sum(inc.filter(x=>x.status==='facturado')),I_pf=sum(inc.filter(x=>x.status==='por_facturar'));
  const E_tot=sum(exp),E_pag=sum(exp,x=>x.ev?Math.min(x.paid,x.amount):x.status==='pagado'?x.amount:0);
  const late=[1,2,3].flatMap(k=>{const pm=shiftM(m,-k);return incomeLines(pm).filter(x=>x.status!=='cobrado').map(x=>Object.assign(x,{month:pm}))});
  const tabs=[['res','Resumen'],['anual','Anual'],['cob',`Cobros${inc.filter(x=>x.status!=='cobrado').length?' ('+inc.filter(x=>x.status!=='cobrado').length+')':''}`],['pag','Pagos'],['nom','Nómina'],['tc','Tarjetas'],['ppto','Presupuestos']];
  const cl=id=>{const c=byId(S.clients,id);return c?esc(c.name):'<span class="hint">Sin cliente</span>'};
  let body='';
  if(tab==='res'){
    const byC={};inc.forEach(x=>{const k=x.clientId||'_';byC[k]=byC[k]||{t:0,c:0};byC[k].t+=x.amount;if(x.status==='cobrado')byC[k].c+=x.amount});
    const rows=Object.entries(byC).sort((a,b)=>b[1].t-a[1].t);const mx=Math.max(1,...rows.map(r=>r[1].t));
    const byK={};exp.forEach(x=>{byK[x.kind]=(byK[x.kind]||0)+x.amount});
    body=admSalud(m)+`<div class="grid2"><section class="panel"><div class="ph"><h3>Ingresos por cliente</h3><span class="hint">Verde: cobrado</span></div><div class="bars">${rows.map(([k,v])=>`<div class="brow"><span class="nm">${k==='_'?'Sin cliente':esc((byId(S.clients,k)||{}).name||'Cliente')}</span><div class="bar"><i class="ok" style="width:${v.c/mx*100}%"></i><i style="width:${(v.t-v.c)/mx*100}%"></i></div><span class="money">${gs(v.t)}</span></div>`).join('')||'<span class="hint">Sin ingresos este mes.</span>'}</div></section>
    <div class="stack"><section class="panel"><div class="ph"><h3>Egresos por tipo</h3></div><div class="rows">${Object.entries(byK).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="row" style="cursor:default"><div class="main"><div class="ttl">${esc(k)}</div></div><span class="money">${gs(v)}</span></div>`).join('')||'<div class="empty">Sin egresos cargados.</div>'}</div></section>
    <section class="panel"><div class="ph"><h3>Cobros atrasados</h3><span class="hint">Últimos 3 meses</span></div><div class="rows">${late.length?late.map(x=>`<div class="row" data-act="adm-goto" data-m="${x.month}"><div class="main"><div class="ttl">${cl(x.clientId)} · ${esc(x.concept)}</div><div class="sub">${fmonth(x.month)} · ${COBL[x.status]}</div></div><span class="money" style="color:var(--bad)">${gs(x.amount)}</span></div>`).join(''):'<div class="empty" style="padding:16px">Nada atrasado.</div>'}</div></section></div></div>`+admCaja();
  }else if(tab==='anual'){body=admAnual(m);
  }else if(tab==='tc'){body=admTarjetas();
  }else if(tab==='ppto'){body=admPresupuestos();
  }else if(tab==='cob'){
    body=`<section class="panel tbl adm"><table><thead><tr><th>Cliente</th><th>Concepto</th><th>Tipo</th><th class="n">Monto Gs.</th><th>Estado</th><th>Nº factura</th><th>Cobrado el</th><th></th></tr></thead><tbody>
    ${inc.sort((a,b)=>((byId(S.clients,a.clientId)||{}).name||'').localeCompare((byId(S.clients,b.clientId)||{}).name||'')).map(x=>`<tr ${x.hidden?'style="opacity:.45"':''}><td class="cn">${cl(x.clientId)}</td><td>${admCell(x,'concept')}${x.edited?' <span class="ptag">editado</span>':''}</td><td><span class="ptag">${esc(x.kind)}</span></td><td class="n">${admCell(x,'amount')}</td>
    <td><select class="in" id="cb-s-${x.id}" data-cob="${x.id}|status">${COB.map(([k,l])=>`<option value="${k}" ${x.status===k?'selected':''}>${l}</option>`).join('')}</select></td>
    <td><input class="in inv" id="cb-i-${x.id}" data-cob="${x.id}|invoice" value="${esc(x.st.invoice||'')}" placeholder="001-001-…"></td>
    <td>${x.status==='cobrado'?`<input type="date" class="in" id="cb-d-${x.id}" data-cob="${x.id}|paidDate" value="${esc(x.st.paidDate||'')}">`:'<span class="na">—</span>'}</td>
    <td>${admBtns(x)}</td></tr>`).join('')||'<tr><td colspan="8" class="hint">No hay nada para cobrar en este mes.</td></tr>'}
    </tbody><tfoot><tr><td>Total</td><td></td><td></td><td class="n">${nf(I_tot)}</td><td colspan="4"></td></tr></tfoot></table>
    <div class="addrow"><input class="in" id="nc-concept" placeholder="Otro ingreso (ej. Producción de video extra)"><select class="in" id="nc-client"><option value="">Cliente</option>${S.clients.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="nc-amount" placeholder="Monto"></span><button class="btn" data-act="add-cob">${I.plus}Agregar</button></div></section>
    <p class="hint" style="margin-top:10px">Los fees salen de la ficha de cada cliente; los extras, de Alcance; influencers, del precio mensual de cada campaña; los eventos aprobados, del total con IVA en el mes de su fecha.</p>`;
  }else if(tab==='pag'){
    body=`<section class="panel tbl adm"><table><thead><tr><th>Concepto</th><th>Tipo</th><th>Detalle</th><th class="n">Monto Gs.</th><th>Estado</th><th></th></tr></thead><tbody>
    ${exp.map(x=>`<tr ${x.hidden?'style="opacity:.45"':''}><td class="cn">${admCell(x,'concept')}${x.edited?' <span class="ptag">editado</span>':''}</td><td><span class="ptag">${esc(x.kind)}</span></td><td class="hint">${admCell(x,'detail')}</td><td class="n">${admCell(x,'amount')}${x.ev&&x.paid?`<br><span class="hint">pagado ${nf(x.paid)}</span>`:''}</td>
    <td>${x.ev?`<button class="btn ghost" data-act="adm-ev" data-id="${x.ev}">${x.status==='pagado'?'Pagado':'Saldo '+nf(x.amount-x.paid)} · ver evento →</button>`:x.inf?`<select class="in" id="pg-${x.id}" data-pay="${x.inf.ct}|${x.inf.m}"><option value="pendiente" ${x.status!=='pagado'?'selected':''}>Pendiente</option><option value="pagado" ${x.status==='pagado'?'selected':''}>Pagado</option></select>`:`<select class="in" id="pg-${x.id}" data-pag="${x.id}|status"><option value="pendiente" ${x.status!=='pagado'?'selected':''}>Pendiente</option><option value="pagado" ${x.status==='pagado'?'selected':''}>Pagado</option></select>`}</td>
    <td>${admBtns(x)}</td></tr>`).join('')||'<tr><td colspan="6" class="hint">Sin pagos este mes.</td></tr>'}
    </tbody><tfoot><tr><td>Total</td><td></td><td></td><td class="n">${nf(E_tot)}</td><td colspan="2"></td></tr></tfoot></table>
    <div class="addrow"><input class="in" id="np-concept" placeholder="Otro gasto (ej. Software, alquiler, viáticos CDE)"><select class="in" id="np-cat">${['Gastos fijos','Viáticos','Herramientas','Producción','Impuestos','Otro gasto'].map(k=>`<option>${k}</option>`).join('')}</select><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="np-amount" placeholder="Monto"></span><button class="btn" data-act="add-pag">${I.plus}Agregar</button></div></section>`;
  }else{
    const tot=S.team.reduce((a,p)=>a+(+((byId(S.nomina,p.id)||{}).amount)||0),0);
    body=`<section class="panel tbl adm"><table style="min-width:560px"><thead><tr><th>Persona</th><th>Rol</th><th>Tipo</th><th class="n">Pago mensual Gs.</th></tr></thead><tbody>
    ${S.team.map(p=>`<tr><td class="cn">${esc(p.name)}</td><td class="hint">${esc(p.role||'')}</td><td>${p.kind==='freelancer'?'Freelancer':'Interno'}</td><td class="n"><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" style="text-align:right;width:160px" id="nm-${p.id}" data-nom="${p.id}" value="${gsF((byId(S.nomina,p.id)||{}).amount)}" placeholder="0"></span></td></tr>`).join('')}
    </tbody><tfoot><tr><td>Total mensual</td><td></td><td></td><td class="n">${nf(tot)}</td></tr></tfoot></table></section><p class="hint" style="margin-top:10px">Cada monto se suma como pago pendiente en todos los meses. Solo lo ve dirección.</p>`;
  }
  return `<div class="head"><div class="grow"><h1>Administración</h1><p>Cobros, pagos, resultado del mes y del año, tarjetas y presupuestos. Solo lo ve dirección.</p></div>
  <div class="tools"><div class="month"><button class="btn ghost" data-act="adm-month" data-n="-1" aria-label="Mes anterior">‹</button><b>${fmonth(m)}</b><button class="btn ghost" data-act="adm-month" data-n="1" aria-label="Mes siguiente">›</button></div></div></div>
  <div class="kstrip">
   <div class="panel kpi"><span class="n">${gs(I_tot)}</span><span class="t">A cobrar en el mes · cobrado ${gs(I_cob)}</span></div>
   <div class="panel kpi ${I_pf?'warn':''}"><span class="n">${gs(I_pf+I_fac)}</span><span class="t">Pendiente: ${gs(I_pf)} sin facturar, ${gs(I_fac)} facturado</span></div>
   <div class="panel kpi"><span class="n">${gs(E_tot)}</span><span class="t">Egresos del mes · pagado ${gs(E_pag)}</span></div>
   <div class="panel kpi ${I_tot-E_tot<0||(I_tot&&(I_tot-E_tot)/I_tot*100<meta)?'bad':''}"><span class="n">${gs(I_tot-E_tot)}</span><span class="t">Resultado del mes${I_tot?` · ${Math.round((I_tot-E_tot)/I_tot*100)}% de margen${(I_tot-E_tot)/I_tot*100<meta?` <b style="color:var(--bad)">· bajo la meta del ${meta}%</b>`:''}`:''}</span></div>
  </div>
  <div class="tools" style="margin-bottom:14px"><div class="seg">${tabs.map(([k,l])=>`<button class="${tab===k?'on':''}" data-act="adm-tab" data-t="${k}">${l}</button>`).join('')}</div>${tab==='cob'||tab==='pag'?`<button class="btn ghost" data-act="adm-hid">${S.admShowHidden?'Ocultar eliminados':'Ver eliminados'}</button><span class="hint">Tocá ✎ para corregir concepto o monto, × para eliminar. Los cambios valen solo para este mes (el sueldo fijo se cambia en Nómina).</span>`:''}</div>
  ${body}`;
}

/* ===== Administración: salud financiera, año, tarjetas y presupuestos =====
   Todo se guarda en la colección privada "finanzas" (solo dirección la lee), con prefijos:
   _cfg (saldo de caja y meta de margen), tc_ (tarjetas), srv_ (servicios), cmb_ (combos), ppt_ (presupuestos). */
const FD=pre=>S.fin.filter(x=>String(x.id).startsWith(pre));
const finCfg=()=>Object.assign({saldoIni:0,saldoDesde:'',meta:30,nomMax:50},byId(S.fin,'_cfg')||{});
function fdPatch(id,data,delay){
  if(!db)return;const cur=byId(S.fin,id)||{};const o=Object.assign({},cur,data);delete o.id;
  const k=S.fin.findIndex(x=>x.id===id);const lo=Object.assign({id},o);if(k<0)S.fin.push(lo);else S.fin[k]=lo;
  const key='finanzas/'+id;clearTimeout(timers[key]);timers[key]=setTimeout(()=>chain(key,()=>db.doc(key).set(Object.assign({},o,{updatedAt:Date.now()}))),delay??400);
}
function fdDel(id){S.fin=S.fin.filter(x=>x.id!==id);clearTimeout(timers['finanzas/'+id]);chain('finanzas/'+id,()=>db.doc('finanzas/'+id).delete())}
const fdId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const pct=n=>(isFinite(n)?Math.round(n):0)+'%';
// Campo de monto en Gs. con punto de miles, ligado a un documento de finanzas
const fdGs=(id,f,v,attrs)=>`<span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="fd-${id}-${f}" data-fd="${id}|${f}|gs" value="${gsF(v)}" placeholder="0" ${attrs||''}></span>`;
const fdTx=(id,f,v,attrs)=>`<input class="in" id="fd-${id}-${f}" data-fd="${id}|${f}|tx" value="${esc(v??'')}" ${attrs||''}>`;
const fdNum=(id,f,v,attrs)=>`<input type="number" class="in" id="fd-${id}-${f}" data-fd="${id}|${f}|num" value="${v==null||v===''?'':esc(v)}" ${attrs||''}>`;

/* ----- Resumen de un mes (con memoria por dibujo, para no recalcular) ----- */
let admMemo={};
function admSum(m){
  if(admMemo[m])return admMemo[m];
  const inc=incomeLines(m).filter(x=>!x.hidden),exp=expenseLines(m).filter(x=>!x.hidden);
  const s=(a,f)=>a.reduce((t,x)=>t+(f?f(x):x.amount),0);
  const r={inc,exp,I:s(inc),Ic:s(inc.filter(x=>x.status==='cobrado')),E:s(exp),Ep:s(exp,x=>x.ev?Math.min(x.paid,x.amount):x.status==='pagado'?x.amount:0),
    nom:s(exp.filter(x=>x.kind==='Equipo'))};
  r.R=r.I-r.E;r.mg=r.I?r.R/r.I*100:null;
  return admMemo[m]=r;
}
// Saldo de caja: saldo inicial + lo cobrado − lo pagado, mes a mes, desde el mes del saldo inicial hasta hoy
function cajaSaldo(){
  const c=finCfg(),hoy=TODAY().slice(0,7);let m=c.saldoDesde||hoy,t=+c.saldoIni||0,n=0;
  while(m<=hoy&&n<48){const r=admSum(m);t+=r.Ic-r.Ep;m=shiftM(m,1);n++}
  return t;
}
/* ----- Tarjetas de crédito ----- */
const tcList=()=>FD('tc_').sort((a,b)=>(a.name||'').localeCompare(b.name||''));
function tcNext(day){
  day=+day;if(!day)return null;const t=pzD(TODAY());
  const mk=(y,mo)=>new Date(y,mo,Math.min(day,new Date(y,mo+1,0).getDate()));
  let d=mk(t.getFullYear(),t.getMonth());if(d<t)d=mk(t.getFullYear(),t.getMonth()+1);
  return {d,dias:Math.round((d-t)/864e5)};
}
const fdia=d=>`${d.getDate()} de ${MESL[d.getMonth()].toLowerCase()}`;

/* ----- Alertas de salud financiera ----- */
function admAlerts(m){
  const c=finCfg(),r=admSum(m),A=[],meta=+c.meta||30;
  if(r.I){
    if(r.mg<meta){const falta=r.E-r.I*(1-meta/100);A.push({l:r.mg<0?'bad':'bad',t:`Margen de ${fmonth(m).toLowerCase()}: ${pct(r.mg)} (meta ${meta}%)`,d:`Para llegar al ${meta}% hay que bajar gastos en ${gs(falta)} o sumar ${gs(falta/(1-meta/100))} de ingresos con los mismos gastos.`})}
    else A.push({l:'ok',t:`Margen de ${fmonth(m).toLowerCase()}: ${pct(r.mg)}`,d:`Arriba de la meta del ${meta}%. Ganancia del mes ${gs(r.R)}.`});
    const np=r.nom/r.I*100;if(np>(+c.nomMax||50))A.push({l:'warn',t:`El equipo se lleva el ${pct(np)} de lo facturado`,d:`En agencias sanas la nómina suele quedar por debajo del ${+c.nomMax||50}% de los ingresos. Revisá precios o carga de trabajo.`});
    const byC={};r.inc.forEach(x=>{const k=x.clientId||'_';byC[k]=(byC[k]||0)+x.amount});
    const top=Object.entries(byC).sort((a,b)=>b[1]-a[1])[0];if(top&&top[0]!=='_'&&top[1]/r.I>.3)A.push({l:'warn',t:`${esc((byId(S.clients,top[0])||{}).name||'Un cliente')} es el ${pct(top[1]/r.I*100)} de los ingresos`,d:'Mucha dependencia de un solo cliente: si se va, el mes queda en rojo. Lo ideal es que ninguno pase del 30%.'});
  }else A.push({l:'warn',t:`Sin ingresos cargados en ${fmonth(m).toLowerCase()}`,d:'Revisá los fees de cada cliente en Clientes o agregá ingresos en Cobros.'});
  const late=[1,2,3].reduce((t,k)=>t+admSum(shiftM(m,-k)).inc.filter(x=>x.status!=='cobrado').reduce((a,x)=>a+x.amount,0),0);
  if(late)A.push({l:'bad',t:`${gs(late)} sin cobrar de los últimos 3 meses`,d:'Están en "Cobros atrasados", más abajo. Cobrar eso es la forma más rápida de mejorar la caja.'});
  tcList().forEach(t=>{const n=tcNext(t.vence);if(n&&+t.deuda>0&&n.dias<=7)A.push({l:n.dias<=2?'bad':'warn',t:`Tarjeta ${esc(t.name||'')}: vence ${n.dias===0?'hoy':n.dias===1?'mañana':'en '+n.dias+' días'} (${fdia(n.d)})`,d:`Deuda ${gs(t.deuda)}${+t.pagoMin?` · pago mínimo ${gs(t.pagoMin)}`:''}. Pagar solo el mínimo genera intereses altos.`});
    if(+t.limite&&+t.deuda/+t.limite>.7)A.push({l:'warn',t:`Tarjeta ${esc(t.name||'')} usada al ${pct(t.deuda/t.limite*100)}`,d:'Arriba del 70% del límite baja tu margen de maniobra y tu calificación en el banco.'})});
  const saldo=cajaSaldo(),gm=admSum(TODAY().slice(0,7)).E;
  if(c.saldoDesde&&gm){const mc=saldo/gm;if(mc<1)A.push({l:'bad',t:`La caja cubre ${mc<0?'0':mc.toFixed(1).replace('.',',')} meses de gastos`,d:'Lo sano es tener al menos 3 meses de gastos guardados como colchón.'});else if(mc<3)A.push({l:'warn',t:`La caja cubre ${mc.toFixed(1).replace('.',',')} meses de gastos`,d:'Lo sano es al menos 3 meses. Separá un % de cada cobro para el colchón.'})}
  return A;
}
const alHtml=A=>`<div class="als">${A.map(a=>`<div class="al ${a.l}"><b>${a.l==='ok'?'✓':a.l==='bad'?'!':'•'}</b><div><div class="ttl">${a.t}</div><div class="hint">${a.d}</div></div></div>`).join('')}</div>`;

/* ----- Pestaña Resumen: salud + caja ----- */
function admSalud(m){
  const c=finCfg(),A=admAlerts(m),saldo=cajaSaldo(),tcs=tcList(),deuda=tcs.reduce((t,x)=>t+(+x.deuda||0),0);
  const y=m.slice(0,4),ys=Array.from({length:12},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}`).filter(p=>p<=TODAY().slice(0,7));
  const yI=ys.reduce((t,p)=>t+admSum(p).I,0),yR=ys.reduce((t,p)=>t+admSum(p).R,0);
  const gm=admSum(TODAY().slice(0,7)).E;const porC=[0,1,2,3].reduce((t,k)=>t+admSum(shiftM(m,-k)).inc.filter(x=>x.status!=='cobrado').reduce((a,x)=>a+x.amount,0),0);
  return `<div class="kstrip">
   <div class="panel kpi ${saldo<0?'bad':''}"><span class="n">${c.saldoDesde?gs(saldo):'—'}</span><span class="t">${c.saldoDesde?`Saldo en caja hoy${gm?` · cubre ${(saldo/gm).toFixed(1).replace('.',',')} meses`:''}`:'Saldo en caja: cargá el saldo inicial abajo'}</span></div>
   <div class="panel kpi ${porC?'warn':''}"><span class="n">${gs(porC)}</span><span class="t">Por cobrar (este mes y 3 anteriores)</span></div>
   <div class="panel kpi ${deuda?'warn':''}" data-act="adm-tab" data-t="tc" style="cursor:pointer"><span class="n">${gs(deuda)}</span><span class="t">Deuda en tarjetas${tcs.length?` · ${tcs.length} tarjeta${tcs.length>1?'s':''}`:''}</span></div>
   <div class="panel kpi ${yI&&yR/yI*100<(+c.meta||30)?'bad':''}" data-act="adm-tab" data-t="anual" style="cursor:pointer"><span class="n">${yI?pct(yR/yI*100):'—'}</span><span class="t">Margen ${y} hasta hoy · ganancia ${gs(yR)}</span></div>
  </div>
  <section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Salud financiera</h3><span class="hint">Meta de margen: ${+c.meta||30}%</span></div>${alHtml(A)}</section>`;
}
function admCaja(){
  const c=finCfg();
  return `<section class="panel" style="margin-top:16px"><div class="ph"><h3>Caja y metas</h3><span class="hint">Con esto se calcula el saldo en caja de hoy</span></div>
  <div class="fields2" style="padding:0 16px 14px;grid-template-columns:repeat(4,minmax(0,1fr))">
   <div class="f"><label for="fd-_cfg-saldoIni">Saldo en banco y efectivo al empezar el mes</label>${fdGs('_cfg','saldoIni',c.saldoIni)}</div>
   <div class="f"><label for="fd-_cfg-saldoDesde">Mes de ese saldo</label><input type="month" class="in" id="fd-_cfg-saldoDesde" data-fd="_cfg|saldoDesde|tx" value="${esc(c.saldoDesde||'')}"></div>
   <div class="f"><label for="fd-_cfg-meta">Meta de margen (%)</label>${fdNum('_cfg','meta',c.meta,'min="0" max="90"')}</div>
   <div class="f"><label for="fd-_cfg-nomMax">Tope de nómina (% de ingresos)</label>${fdNum('_cfg','nomMax',c.nomMax,'min="0" max="100"')}</div>
  </div><p class="hint" style="padding:0 16px 14px;margin:0">Desde ese mes, la caja suma todo lo marcado como <b>cobrado</b> y resta todo lo marcado como <b>pagado</b>. Para que el saldo sea real, mantené al día los estados en Cobros y Pagos.</p></section>`;
}

/* ----- Pestaña Anual ----- */
function admAnual(m){
  const c=finCfg(),meta=+c.meta||30,y=+m.slice(0,4),hoy=TODAY().slice(0,7);
  const ms=Array.from({length:12},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}`),R=ms.map(p=>Object.assign({p},admSum(p)));
  const real=R.filter(r=>r.p<=hoy),T=k=>real.reduce((t,r)=>t+r[k],0);
  const tI=T('I'),tE=T('E'),tR=tI-tE,mx=Math.max(1,...R.map(r=>Math.max(r.I,r.E)));
  const bajo=real.filter(r=>r.I&&r.mg<meta),best=real.filter(r=>r.I).sort((a,b)=>b.R-a.R)[0];
  const byK={},byC={};real.forEach(r=>{r.exp.forEach(x=>byK[x.kind]=(byK[x.kind]||0)+x.amount);r.inc.forEach(x=>{const k=x.clientId||'_';byC[k]=(byC[k]||0)+x.amount})});
  const kmx=Math.max(1,...Object.values(byK)),cmx=Math.max(1,...Object.values(byC));
  return `<div class="tools" style="margin-bottom:12px"><div class="month"><button class="btn ghost" data-act="adm-year" data-n="-1" aria-label="Año anterior">‹</button><b>${y}</b><button class="btn ghost" data-act="adm-year" data-n="1" aria-label="Año siguiente">›</button></div><span class="hint">Los totales cuentan hasta ${fmonth(hoy).toLowerCase()}; los meses que vienen son proyección con los fees y la nómina de hoy.</span></div>
  <div class="kstrip">
   <div class="panel kpi"><span class="n">${gs(tI)}</span><span class="t">Ingresos ${y}</span></div>
   <div class="panel kpi"><span class="n">${gs(tE)}</span><span class="t">Egresos ${y}</span></div>
   <div class="panel kpi ${tR<0?'bad':''}"><span class="n">${gs(tR)}</span><span class="t">Ganancia ${y}${tI?` · ${pct(tR/tI*100)} de margen`:''}</span></div>
   <div class="panel kpi ${bajo.length?'warn':''}"><span class="n">${bajo.length} de ${real.filter(r=>r.I).length}</span><span class="t">Meses bajo el ${meta}%${best?` · mejor: ${fmonth(best.p).split(' ')[0].toLowerCase()}`:''}</span></div>
  </div>
  <section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Mes a mes</h3><span class="hint"><i class="lg in"></i>Ingresos <i class="lg eg"></i>Egresos</span></div>
   <div class="ychart">${R.map(r=>`<button class="yc ${r.p>hoy?'fut':''} ${r.p===m?'on':''}" data-act="adm-goto-m" data-m="${r.p}" title="${fmonth(r.p)}: ingresos ${gs(r.I)}, egresos ${gs(r.E)}"><div class="yb"><i class="in" style="height:${r.I/mx*100}%"></i><i class="eg" style="height:${r.E/mx*100}%"></i></div><span class="ym">${MESL[+r.p.slice(5)-1].slice(0,3)}</span><span class="yp ${r.I&&r.mg<meta?'bad':r.I?'ok':''}">${r.I?pct(r.mg):'—'}</span></button>`).join('')}</div></section>
  <section class="panel tbl adm" style="margin-bottom:16px"><table><thead><tr><th>Mes</th><th class="n">Ingresos</th><th class="n">Cobrado</th><th class="n">Egresos</th><th class="n">Pagado</th><th class="n">Resultado</th><th class="n">Margen</th></tr></thead><tbody>
   ${R.map(r=>`<tr class="it ${r.p>hoy?'off':''}" data-act="adm-goto-m" data-m="${r.p}"><td class="cn">${fmonth(r.p).split(' ')[0]}${r.p>hoy?' <span class="ptag">proyección</span>':''}</td><td class="n money">${nf(r.I)}</td><td class="n money">${nf(r.Ic)}</td><td class="n money">${nf(r.E)}</td><td class="n money">${nf(r.Ep)}</td><td class="n money" ${r.R<0?'style="color:var(--bad)"':''}>${nf(r.R)}</td><td class="n"><span class="mg mgt ${r.I?(r.mg<meta?'bad':'ok'):''}">${r.I?pct(r.mg):'—'}</span></td></tr>`).join('')}
  </tbody><tfoot><tr><td>Total hasta hoy</td><td class="n">${nf(tI)}</td><td class="n">${nf(T('Ic'))}</td><td class="n">${nf(tE)}</td><td class="n">${nf(T('Ep'))}</td><td class="n">${nf(tR)}</td><td class="n">${tI?pct(tR/tI*100):'—'}</td></tr></tfoot></table></section>
  <div class="grid2"><section class="panel"><div class="ph"><h3>Ingresos del año por cliente</h3></div><div class="bars">${Object.entries(byC).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="brow"><span class="nm">${k==='_'?'Sin cliente':esc((byId(S.clients,k)||{}).name||'Cliente')}</span><div class="bar"><i class="ok" style="width:${v/cmx*100}%"></i></div><span class="money">${gs(v)}</span></div>`).join('')||'<span class="hint">Sin ingresos.</span>'}</div></section>
  <section class="panel"><div class="ph"><h3>Egresos del año por tipo</h3></div><div class="bars">${Object.entries(byK).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="brow"><span class="nm">${esc(k)}</span><div class="bar"><i class="b" style="width:${v/kmx*100}%"></i></div><span class="money">${gs(v)}</span></div>`).join('')||'<span class="hint">Sin egresos.</span>'}</div></section></div>`;
}

/* ----- Pestaña Tarjetas ----- */
function admTarjetas(){
  const L=tcList(),deuda=L.reduce((t,x)=>t+(+x.deuda||0),0),lim=L.reduce((t,x)=>t+(+x.limite||0),0),min=L.reduce((t,x)=>t+(+x.pagoMin||0),0);
  const prox=L.map(t=>Object.assign({t},tcNext(t.vence)||{})).filter(x=>x.d&&+x.t.deuda>0).sort((a,b)=>a.d-b.d)[0];
  return `<div class="kstrip">
   <div class="panel kpi ${deuda?'warn':''}"><span class="n">${gs(deuda)}</span><span class="t">Deuda total en tarjetas</span></div>
   <div class="panel kpi"><span class="n">${gs(Math.max(0,lim-deuda))}</span><span class="t">Disponible${lim?` · usado ${pct(deuda/lim*100)}`:''}</span></div>
   <div class="panel kpi"><span class="n">${gs(min)}</span><span class="t">Suma de pagos mínimos</span></div>
   <div class="panel kpi ${prox&&prox.dias<=3?'bad':prox&&prox.dias<=7?'warn':''}"><span class="n">${prox?(prox.dias===0?'Hoy':prox.dias===1?'Mañana':prox.dias+' días'):'—'}</span><span class="t">${prox?`Próximo vencimiento: ${esc(prox.t.name||'')} · ${fdia(prox.d)}`:'Sin vencimientos con deuda'}</span></div>
  </div>
  ${L.map(t=>{const n=tcNext(t.vence),ci=tcNext(t.cierre),u=+t.limite?+t.deuda/+t.limite:0,pays=(t.pagos||[]).slice(-4).reverse();
   return `<section class="panel tc" style="margin-bottom:14px"><div class="ph"><input class="ttl-in" style="font-size:17px" id="fd-${t.id}-name" data-fd="${t.id}|name|tx" value="${esc(t.name||'')}" placeholder="Nombre (ej. Visa Itaú)">
    ${n&&+t.deuda>0?`<span class="pz-s ${n.dias<=2?'bad':n.dias<=7?'warn':'ok'}" style="white-space:nowrap">Vence ${n.dias===0?'hoy':n.dias===1?'mañana':'en '+n.dias+' días'} · ${fdia(n.d)}</span>`:''}</div>
    <div class="tcgrid">
     <div class="f"><label for="fd-${t.id}-deuda">Deuda actual</label>${fdGs(t.id,'deuda',t.deuda)}</div>
     <div class="f"><label for="fd-${t.id}-limite">Límite</label>${fdGs(t.id,'limite',t.limite)}</div>
     <div class="f"><label for="fd-${t.id}-pagoMin">Pago mínimo</label>${fdGs(t.id,'pagoMin',t.pagoMin)}</div>
     <div class="f"><label for="fd-${t.id}-cierre">Día de cierre</label>${fdNum(t.id,'cierre',t.cierre,'min="1" max="31" placeholder="ej. 25"')}</div>
     <div class="f"><label for="fd-${t.id}-vence">Día de vencimiento</label>${fdNum(t.id,'vence',t.vence,'min="1" max="31" placeholder="ej. 10"')}</div>
     <div class="f"><label for="fd-${t.id}-tasa">Interés mensual (%)</label>${fdNum(t.id,'tasa',t.tasa,'min="0" step="0.1" placeholder="ej. 3,5"')}</div>
    </div>
    ${+t.limite?`<div style="padding:0 16px 10px"><div class="bar" style="height:8px"><i style="width:${Math.min(100,u*100)}%;background:${u>.7?'var(--bad)':u>.5?'var(--warn)':'var(--ok)'}"></i></div><span class="hint">Usado ${pct(u*100)} del límite${ci?` · próximo cierre ${fdia(ci.d)}`:''}${+t.tasa&&+t.deuda?` · si no pagás el total, el interés del mes ronda ${gs(t.deuda*t.tasa/100)}`:''}</span></div>`:''}
    <div class="tcpay"><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="tcp-${t.id}" placeholder="Monto que pagaste" aria-label="Monto pagado"></span>
     <label class="hint" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="tcg-${t.id}" checked> Sumarlo como gasto pagado del mes</label>
     <button class="btn" data-act="tc-pay" data-id="${t.id}">Registrar pago</button>
     <button class="btn ghost danger" data-act="tc-del" data-id="${t.id}">${S.admDel===t.id?'¿Quitar tarjeta?':'Quitar'}</button></div>
    ${pays.length?`<div class="hint" style="padding:0 16px 12px">Últimos pagos: ${pays.map(p=>`${pzFecha(p.fecha)} · ${gs(p.monto)}`).join(' — ')}</div>`:''}
   </section>`}).join('')||'<div class="panel empty" style="margin-bottom:14px"><b>Todavía no hay tarjetas</b>Agregá cada tarjeta de la empresa con su deuda, límite y día de vencimiento. Te avisamos una semana antes de cada vencimiento.</div>'}
  <button class="btn pri" data-act="tc-new">${I.plus}Agregar tarjeta</button>
  <p class="hint" style="margin-top:10px">"Registrar pago" baja la deuda y, si dejás tildado, lo suma en Pagos de este mes como "Tarjeta de crédito" (así la caja y el margen lo cuentan). Si las compras con tarjeta ya las cargás una por una en Pagos, destildalo para no contarlo dos veces.</p>`;
}

/* ----- Presupuestos: servicios, combos y cotizaciones ----- */
const SRV_CAT=['Redes sociales','Contenido','Audiovisual','Pauta','Diseño','Web','Estrategia','Influencers','Eventos','Otro'];
// Valores de referencia para arrancar (Gs., aprox. mercado de agencias en Paraguay 2026). Se editan libremente.
const SRV_BASE=[
 ['Gestión de redes · 1 red (12 publicaciones/mes)','Redes sociales','mes',1300000,2800000,2500000],
 ['Gestión de redes · 2 redes (20 publicaciones/mes)','Redes sociales','mes',2200000,4500000,4000000],
 ['Community management (respuestas y moderación)','Redes sociales','mes',800000,1600000,1500000],
 ['Post o historia diseñada','Contenido','pieza',60000,150000,130000],
 ['Carrusel (hasta 6 láminas)','Contenido','pieza',120000,300000,250000],
 ['Reel editado (hasta 60 s)','Audiovisual','pieza',200000,450000,400000],
 ['Producción audiovisual · media jornada','Audiovisual','jornada',1000000,2200000,2000000],
 ['Sesión de fotos de producto (15 fotos)','Audiovisual','sesión',700000,1500000,1400000],
 ['Cobertura de evento (foto y video)','Eventos','evento',1200000,2600000,2500000],
 ['Gestión de pauta Meta (inversión aparte)','Pauta','mes',900000,2000000,1800000],
 ['Gestión de pauta Google o TikTok (inversión aparte)','Pauta','mes',700000,1600000,1500000],
 ['Estrategia y plan de contenidos mensual','Estrategia','mes',500000,1200000,1000000],
 ['Reporte mensual de resultados','Estrategia','mes',150000,400000,350000],
 ['Copywriting (12 textos)','Contenido','paquete',250000,600000,500000],
 ['Identidad visual / logo','Diseño','proyecto',1500000,3500000,3000000],
 ['Landing page','Web','proyecto',2000000,4500000,4000000],
 ['Gestión de campaña con influencers','Influencers','campaña',300000,900000,800000]];
const srvList=()=>FD('srv_').sort((a,b)=>(a.cat||'').localeCompare(b.cat||'')||(a.ord||0)-(b.ord||0)||(a.name||'').localeCompare(b.name||''));
const cmbList=()=>FD('cmb_').sort((a,b)=>(a.name||'').localeCompare(b.name||''));
const pptList=()=>FD('ppt_').sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||(b.num||0)-(a.num||0));
const mgOf=(p,c)=>p?(p-c)/p*100:null;
const minPrice=c=>{const m=(+finCfg().meta||30)/100;return Math.ceil(c/(1-m)/1000)*1000};
function cmbCalc(cb){const it=(cb.items||[]).map(x=>Object.assign({s:byId(S.fin,x.sid)},x)).filter(x=>x.s);
  const lista=it.reduce((t,x)=>t+(+x.s.precio||0)*(+x.qty||1),0),costo=it.reduce((t,x)=>t+(+x.s.costo||0)*(+x.qty||1),0);
  const precio=cb.precioFijo?+cb.precioFijo:Math.round(lista*(1-(+cb.dto||0)/100)/1000)*1000;return {it,lista,costo,precio,mg:mgOf(precio,costo)}}
// Línea de presupuesto: {t:'s'|'c'|'l', ref, qty, precio (por unidad), nombre, costo (solo líneas libres)}
function pptLine(l){
  const q=+l.qty||1;let nombre=l.nombre||'',costo=+l.costo||0,lista=0;
  if(l.t==='s'){const s=byId(S.fin,l.ref);if(s){nombre=nombre||s.name;costo=+s.costo||0;lista=+s.precio||0}}
  if(l.t==='c'){const c=byId(S.fin,l.ref);if(c){const k=cmbCalc(c);nombre=nombre||(/^combo/i.test(c.name||'')?c.name:'Combo '+c.name);costo=k.costo;lista=k.precio}}
  const pu=l.precio!=null&&l.precio!==''?+l.precio:lista;
  return {q,nombre,pu,costo,lista,sub:pu*q,csub:costo*q};
}
function pptCalc(p){
  const L=(p.items||[]).map(pptLine),sub=L.reduce((t,x)=>t+x.sub,0),cost=L.reduce((t,x)=>t+x.csub,0);
  const dto=Math.round(sub*(+p.dto||0)/100),neto=sub-dto,iva=p.iva?Math.round(neto*.1):0;
  return {L,sub,dto,neto,iva,total:neto+iva,cost,gan:neto-cost,mg:mgOf(neto,cost)};
}
const mgTag=(mg,meta)=>mg==null?'<span class="hint">—</span>':`<span class="mg mgt ${mg<0?'bad':mg<meta?'bad':mg<meta+10?'warn':'ok'}">${pct(mg)}</span>`;
const PPT_EST=[['borrador','Borrador'],['enviado','Enviado'],['aprobado','Aprobado'],['rechazado','Rechazado']];

function admPresupuestos(){
  const sub=S.ppSub||'cot',meta=+finCfg().meta||30;
  const subs=[['cot','Presupuestos'],['srv','Servicios y precios'],['cmb','Combos']];
  let body='';
  if(sub==='srv'){
    const L=srvList();
    body=`<section class="panel tbl adm"><table style="min-width:1240px"><thead><tr><th>Servicio</th><th>Categoría</th><th>Unidad</th><th class="n">Costo para Collab</th><th class="n">Precio de venta</th><th class="n">Ref. mercado</th><th class="n">Margen</th><th class="n">Precio mínimo (${meta}%)</th><th></th></tr></thead><tbody>
    ${L.map(s=>{const mg=mgOf(+s.precio,+s.costo);return `<tr><td>${fdTx(s.id,'name',s.name,'aria-label="Servicio" style="min-width:280px"')}</td>
     <td><select class="in" id="fd-${s.id}-cat" data-fd="${s.id}|cat|tx">${SRV_CAT.map(k=>`<option ${s.cat===k?'selected':''}>${k}</option>`).join('')}</select></td>
     <td>${fdTx(s.id,'unidad',s.unidad,'style="width:90px" aria-label="Unidad"')}</td>
     <td class="n">${fdGs(s.id,'costo',s.costo,'style="width:130px;text-align:right" aria-label="Costo"')}</td>
     <td class="n">${fdGs(s.id,'precio',s.precio,'style="width:130px;text-align:right" aria-label="Precio"')}</td>
     <td class="n">${fdGs(s.id,'mercado',s.mercado,'style="width:130px;text-align:right" aria-label="Referencia de mercado"')}${+s.mercado&&+s.precio?`<br><span class="hint">${+s.precio>=+s.mercado?'+':''}${pct((s.precio/s.mercado-1)*100)} vs mercado</span>`:''}</td>
     <td class="n">${mgTag(mg,meta)}</td><td class="n money">${+s.costo?nf(minPrice(+s.costo)):'—'}${+s.costo&&+s.precio<minPrice(+s.costo)?`<br><button class="btn ghost" style="font-size:12px;padding:2px 6px" data-act="srv-fix" data-id="${s.id}">Usar este precio</button>`:''}</td>
     <td><button class="btn ghost danger" data-act="srv-del" data-id="${s.id}" aria-label="Quitar">${S.admDel===s.id?'¿Quitar?':'×'}</button></td></tr>`}).join('')||`<tr><td colspan="9" class="hint">Todavía no hay servicios. Cargá la lista sugerida y ajustá los valores a los tuyos.</td></tr>`}
    </tbody></table>
    <div style="display:flex;gap:8px;flex-wrap:wrap;padding:12px 14px;border-top:1px solid var(--line)"><button class="btn" data-act="srv-new">${I.plus}Servicio</button><button class="btn ghost" data-act="srv-seed">${L.length?'Sumar los sugeridos que falten':'Cargar lista sugerida'}</button></div></section>
    <p class="hint" style="margin-top:10px"><b>Costo</b> es lo que le cuesta a Collab (freelancer, horas del equipo, proveedor). <b>Ref. mercado</b> es lo que cobran otras agencias: la lista sugerida trae valores aproximados para Paraguay, ajustalos con lo que veas en tus propuestas. El <b>precio mínimo</b> es el que deja al menos un ${meta}% de margen.</p>`;
  }else if(sub==='cmb'){
    const L=cmbList(),srv=srvList();
    body=L.map(cb=>{const k=cmbCalc(cb);return `<section class="panel" style="margin-bottom:14px"><div class="ph"><input class="ttl-in" style="font-size:17px" id="fd-${cb.id}-name" data-fd="${cb.id}|name|tx" value="${esc(cb.name||'')}" placeholder="Nombre del combo">${mgTag(k.mg,meta)}</div>
     <div style="padding:0 16px 8px">${fdTx(cb.id,'desc',cb.desc,'placeholder="Descripción para el cliente (ej. Ideal para marcas que recién arrancan)"')}</div>
     <div class="tbl"><table style="min-width:620px"><thead><tr><th>Servicio</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Costo</th><th></th></tr></thead><tbody>
     ${k.it.map((x,i)=>`<tr><td>${esc(x.s.name)}</td><td class="n"><input type="number" min="1" class="in" style="width:70px" id="cbq-${cb.id}-${i}" data-cbq="${cb.id}|${i}" value="${+x.qty||1}"></td><td class="n money">${nf((+x.s.precio||0)*(+x.qty||1))}</td><td class="n money">${nf((+x.s.costo||0)*(+x.qty||1))}</td><td><button class="btn ghost danger" data-act="cb-rm" data-id="${cb.id}" data-i="${i}" aria-label="Sacar">×</button></td></tr>`).join('')||'<tr><td colspan="5" class="hint">Sumá servicios al combo.</td></tr>'}
     </tbody></table></div>
     <div class="addrow" style="grid-template-columns:minmax(0,2fr) auto"><select class="in" id="cba-${cb.id}" aria-label="Servicio para sumar"><option value="">Sumar un servicio…</option>${srv.map(s=>`<option value="${s.id}">${esc(s.name)} · ${gs(s.precio)}</option>`).join('')}</select><button class="btn" data-act="cb-add" data-id="${cb.id}">${I.plus}Sumar</button></div>
     <div class="cbtot"><div><span class="hint">Precio de lista</span><b class="money">${gs(k.lista)}</b></div>
      <div class="f"><label for="fd-${cb.id}-dto">Descuento del combo (%)</label>${fdNum(cb.id,'dto',cb.dto,'min="0" max="90" style="width:90px"')}</div>
      <div class="f"><label for="fd-${cb.id}-precioFijo">O precio redondo</label>${fdGs(cb.id,'precioFijo',cb.precioFijo,'style="width:140px"')}</div>
      <div><span class="hint">Precio del combo</span><b class="money" style="font-size:18px">${gs(k.precio)}</b></div>
      <div><span class="hint">Costo · ganancia</span><b class="money">${gs(k.costo)} · ${gs(k.precio-k.costo)}</b></div>
      <button class="btn ghost danger" data-act="cb-del" data-id="${cb.id}">${S.admDel===cb.id?'¿Quitar combo?':'Quitar combo'}</button></div>
     ${k.mg!=null&&k.mg<meta?`<div class="al bad" style="margin:0 16px 14px"><b>!</b><div><div class="ttl">Este combo deja ${pct(k.mg)} de margen</div><div class="hint">Para llegar al ${meta}% el precio mínimo es ${gs(minPrice(k.costo))}.</div></div></div>`:''}
    </section>`}).join('')||'<div class="panel empty" style="margin-bottom:14px"><b>Sin combos</b>Armá paquetes con varios servicios (ej. Básico, Crecimiento, Full) y un descuento. El sistema te muestra si siguen dejando ganancia.</div>';
    body+=`<button class="btn pri" data-act="cb-new">${I.plus}Nuevo combo</button>${srv.length?'':'<p class="hint">Primero cargá servicios en "Servicios y precios".</p>'}`;
  }else{
    const L=pptList(),cur=S.ppOpen&&byId(S.fin,S.ppOpen);
    const est=x=>`<span class="pz-s ${x==='aprobado'?'ok':x==='rechazado'?'bad':x==='enviado'?'warn':''}">${(PPT_EST.find(e=>e[0]===x)||PPT_EST[0])[1]}</span>`;
    const apr=L.filter(p=>p.estado==='aprobado'),env=L.filter(p=>p.estado==='enviado'),dec=L.filter(p=>p.estado==='aprobado'||p.estado==='rechazado');
    body=`<div class="kstrip"><div class="panel kpi"><span class="n">${L.length}</span><span class="t">Presupuestos hechos</span></div>
     <div class="panel kpi"><span class="n">${gs(env.reduce((t,p)=>t+pptCalc(p).total,0))}</span><span class="t">Enviados esperando respuesta (${env.length})</span></div>
     <div class="panel kpi"><span class="n">${gs(apr.reduce((t,p)=>t+pptCalc(p).total,0))}</span><span class="t">Aprobados (${apr.length})</span></div>
     <div class="panel kpi"><span class="n">${dec.length?pct(apr.length/dec.length*100):'—'}</span><span class="t">Tasa de aprobación</span></div></div>
    <section class="panel tbl adm" style="margin-bottom:16px"><table style="min-width:760px"><thead><tr><th>Nº</th><th>Cliente</th><th>Fecha</th><th class="n">Total</th><th class="n">Margen</th><th>Estado</th></tr></thead><tbody>
    ${L.map(p=>{const k=pptCalc(p);return `<tr class="it ${cur&&cur.id===p.id?'sel':''}" data-act="ppt-open" data-id="${p.id}"><td class="money">${String(p.num||'').padStart(3,'0')}</td><td class="cn">${esc(pptCli(p)||'Sin cliente')}${p.titulo?`<div class="hint">${esc(p.titulo)}</div>`:''}</td><td>${p.fecha?pzFecha(p.fecha):''}</td><td class="n money">${nf(k.total)}</td><td class="n">${mgTag(k.mg,meta)}</td><td>${est(p.estado)}</td></tr>`}).join('')||'<tr><td colspan="6" class="hint">Todavía no hay presupuestos.</td></tr>'}
    </tbody></table><div style="padding:12px 14px;border-top:1px solid var(--line)"><button class="btn pri" data-act="ppt-new">${I.plus}Nuevo presupuesto</button></div></section>
    ${cur?pptEditor(cur,meta):''}`;
  }
  return `<div class="tools" style="margin-bottom:14px"><div class="seg">${subs.map(([k,l])=>`<button class="${sub===k?'on':''}" data-act="pp-sub" data-t="${k}">${l}</button>`).join('')}</div></div>${body}`;
}
const pptCli=p=>p.clientId?((byId(S.clients,p.clientId)||{}).name||p.cliente||''):(p.cliente||'');
function pptEditor(p,meta){
  const k=pptCalc(p),srv=srvList(),cmb=cmbList();
  return `<section class="panel" id="ppt-ed"><div class="ph"><h3>Presupuesto Nº ${String(p.num||'').padStart(3,'0')}</h3>${mgTag(k.mg,meta)}</div>
  <div class="tcgrid">
   <div class="f"><label for="fd-${p.id}-clientId">Cliente</label><select class="in" id="fd-${p.id}-clientId" data-fd="${p.id}|clientId|tx"><option value="">Cliente nuevo (escribilo al lado)</option>${S.clients.map(c=>`<option value="${c.id}" ${p.clientId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
   ${p.clientId?'':`<div class="f"><label for="fd-${p.id}-cliente">Nombre del cliente nuevo</label>${fdTx(p.id,'cliente',p.cliente)}</div>`}
   <div class="f"><label for="fd-${p.id}-titulo">Título</label>${fdTx(p.id,'titulo',p.titulo,'placeholder="ej. Propuesta de redes y pauta"')}</div>
   <div class="f"><label for="fd-${p.id}-fecha">Fecha</label><input type="date" class="in" id="fd-${p.id}-fecha" data-fd="${p.id}|fecha|tx" value="${esc(p.fecha||'')}"></div>
   <div class="f"><label for="fd-${p.id}-validez">Válido por (días)</label>${fdNum(p.id,'validez',p.validez,'min="1"')}</div>
   <div class="f"><label for="fd-${p.id}-estado">Estado</label><select class="in" id="fd-${p.id}-estado" data-fd="${p.id}|estado|tx">${PPT_EST.map(([v,l])=>`<option value="${v}" ${(p.estado||'borrador')===v?'selected':''}>${l}</option>`).join('')}</select></div>
  </div>
  <div class="tbl"><table style="min-width:860px"><thead><tr><th>Servicio</th><th class="n">Cant.</th><th class="n">Precio unit.</th><th class="n">Subtotal</th><th class="n">Costo</th><th class="n">Margen</th><th></th></tr></thead><tbody>
  ${k.L.map((x,i)=>{const l=p.items[i];return `<tr><td>${l.t==='l'?`<input class="in" id="pl-n-${p.id}-${i}" data-ppl="${p.id}|${i}|nombre|tx" value="${esc(l.nombre||'')}" placeholder="Descripción">`:`${esc(x.nombre)}${l.t==='c'?' <span class="ptag">combo</span>':''}`}</td>
   <td class="n"><input type="number" min="1" class="in" style="width:70px" id="pl-q-${p.id}-${i}" data-ppl="${p.id}|${i}|qty|num" value="${x.q}" aria-label="Cantidad"></td>
   <td class="n"><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" style="width:140px;text-align:right" id="pl-p-${p.id}-${i}" data-ppl="${p.id}|${i}|precio|gs" value="${gsF(x.pu)}" aria-label="Precio unitario"></span>${x.lista&&x.pu!==x.lista?`<br><span class="hint">lista ${nf(x.lista)}</span>`:''}</td>
   <td class="n money">${nf(x.sub)}</td>
   <td class="n">${l.t==='l'?`<span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" style="width:130px;text-align:right" id="pl-c-${p.id}-${i}" data-ppl="${p.id}|${i}|costo|gs" value="${gsF(l.costo)}" aria-label="Costo unitario"></span>`:`<span class="money">${nf(x.csub)}</span>`}</td>
   <td class="n">${mgTag(mgOf(x.sub,x.csub),meta)}</td><td><button class="btn ghost danger" data-act="ppl-rm" data-id="${p.id}" data-i="${i}" aria-label="Sacar">×</button></td></tr>`}).join('')||'<tr><td colspan="7" class="hint">Sumá servicios o combos.</td></tr>'}
  </tbody></table></div>
  <div class="addrow" style="grid-template-columns:minmax(0,2fr) auto auto"><select class="in" id="ppa-${p.id}" aria-label="Agregar"><option value="">Agregar servicio o combo…</option>${cmb.length?`<optgroup label="Combos">${cmb.map(c=>`<option value="c|${c.id}">${esc(c.name)} · ${gs(cmbCalc(c).precio)}</option>`).join('')}</optgroup>`:''}${SRV_CAT.filter(c=>srv.some(s=>s.cat===c)).map(c=>`<optgroup label="${c}">${srv.filter(s=>s.cat===c).map(s=>`<option value="s|${s.id}">${esc(s.name)} · ${gs(s.precio)}</option>`).join('')}</optgroup>`).join('')}</select><button class="btn" data-act="ppl-add" data-id="${p.id}">${I.plus}Agregar</button><button class="btn ghost" data-act="ppl-free" data-id="${p.id}">Línea libre</button></div>
  <div class="pptot">
   <div class="f"><label for="fd-${p.id}-dto">Descuento (%)</label>${fdNum(p.id,'dto',p.dto,'min="0" max="90" style="width:90px"')}</div>
   <label class="hint" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="fd-${p.id}-iva" data-fd="${p.id}|iva|bool" ${p.iva?'checked':''}> Sumar IVA 10%</label>
   <div class="tt"><div><span>Subtotal</span><b class="money">${gs(k.sub)}</b></div>${k.dto?`<div><span>Descuento</span><b class="money">−${gs(k.dto)}</b></div>`:''}${k.iva?`<div><span>IVA 10%</span><b class="money">${gs(k.iva)}</b></div>`:''}<div class="big"><span>Total</span><b class="money">${gs(k.total)}</b></div>
    <div><span>Costo para Collab</span><b class="money">${gs(k.cost)}</b></div><div><span>Ganancia</span><b class="money" ${k.gan<0?'style="color:var(--bad)"':''}>${gs(k.gan)}</b></div></div>
  </div>
  ${k.mg!=null&&k.mg<meta?`<div class="al bad" style="margin:0 16px 14px"><b>!</b><div><div class="ttl">Este presupuesto deja ${pct(k.mg)} de margen (meta ${meta}%)</div><div class="hint">Para llegar al ${meta}% el total sin IVA tendría que ser al menos ${gs(minPrice(k.cost))}${k.dto?`, o bajar el descuento`:''}.</div></div></div>`:''}
  <div style="padding:0 16px 14px"><label class="lbl" for="fd-${p.id}-notas">Notas para el cliente</label><textarea class="in" rows="3" id="fd-${p.id}-notas" data-fd="${p.id}|notas|tx" placeholder="Forma de pago, qué incluye, inversión en pauta aparte, etc.">${esc(p.notas||'')}</textarea></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;padding:0 16px 16px"><button class="btn pri" data-act="ppt-print" data-id="${p.id}">Imprimir o guardar PDF</button><button class="btn" data-act="ppt-dup" data-id="${p.id}">Duplicar</button>
   ${p.estado==='aprobado'&&p.clientId?`<button class="btn" data-act="ppt-cob" data-id="${p.id}">${p.cobroId?'Ya está en Cobros ✓':'Pasar a Cobros de este mes'}</button>`:''}
   <button class="btn ghost danger" data-act="ppt-del" data-id="${p.id}">${S.admDel===p.id?'¿Eliminar presupuesto?':'Eliminar'}</button><button class="btn ghost" data-act="ppt-open" data-id="">Cerrar</button></div>
  </section>`;
}
function pptPrint(p){
  const k=pptCalc(p),w=window.open('','_blank');if(!w){toast('Permití las ventanas emergentes para imprimir.',1);return}
  const vto=p.fecha&&+p.validez?iso(pzAdd(pzD(p.fecha),+p.validez)):'';
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Presupuesto ${String(p.num||'').padStart(3,'0')} · ${esc(pptCli(p))}</title><style>
  body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#18181f;margin:40px;font-size:14px}h1{font-size:26px;margin:0}.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c4244d;padding-bottom:16px;margin-bottom:20px}
  .brand{font-size:28px;font-weight:800}.brand i{color:#c4244d;font-style:normal}.m{color:#666676}table{width:100%;border-collapse:collapse;margin:18px 0}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#666676;border-bottom:1px solid #ddd;padding:8px}
  td{padding:9px 8px;border-bottom:1px solid #eee}.n{text-align:right;white-space:nowrap}.tot{margin-left:auto;width:320px}.tot div{display:flex;justify-content:space-between;padding:5px 0}.tot .b{font-size:18px;font-weight:700;border-top:2px solid #18181f;margin-top:6px;padding-top:10px}
  .notas{white-space:pre-wrap;background:#f4f4f7;border-radius:8px;padding:14px;margin-top:24px}@media print{body{margin:18mm}}</style></head><body>
  <div class="top"><div><div class="brand">Collab<i>.</i></div><div class="m">Agencia de marketing</div></div><div style="text-align:right"><h1>Presupuesto</h1><div class="m">Nº ${String(p.num||'').padStart(3,'0')} · ${p.fecha?pzFecha(p.fecha):''}${vto?`<br>Válido hasta el ${pzFecha(vto)}`:''}</div></div></div>
  <div><span class="m">Para:</span> <b>${esc(pptCli(p))}</b>${p.titulo?`<div style="font-size:17px;margin-top:6px">${esc(p.titulo)}</div>`:''}</div>
  <table><thead><tr><th>Servicio</th><th class="n">Cant.</th><th class="n">Precio unit.</th><th class="n">Subtotal</th></tr></thead><tbody>
  ${k.L.map((x,i)=>{const l=p.items[i];const c=l.t==='c'&&byId(S.fin,l.ref);return `<tr><td>${esc(x.nombre)}${c?`<div class="m" style="font-size:12px">Incluye: ${cmbCalc(c).it.map(y=>`${(+y.qty||1)>1?y.qty+' × ':''}${esc(y.s.name)}`).join(', ')}</div>`:''}</td><td class="n">${x.q}</td><td class="n">${gs(x.pu)}</td><td class="n">${gs(x.sub)}</td></tr>`}).join('')}</tbody></table>
  <div class="tot"><div><span>Subtotal</span><span>${gs(k.sub)}</span></div>${k.dto?`<div><span>Descuento ${+p.dto}%</span><span>−${gs(k.dto)}</span></div>`:''}${k.iva?`<div><span>IVA 10%</span><span>${gs(k.iva)}</span></div>`:''}<div class="b"><span>Total</span><span>${gs(k.total)}</span></div>${p.iva?'':'<div class="m" style="font-size:12px">Precios con IVA incluido.</div>'}</div>
  ${p.notas?`<div class="notas">${esc(p.notas)}</div>`:''}
  <script>setTimeout(()=>print(),300)<\/script></body></html>`);
  w.document.close();
}
function fdAct(a,el){
  const id=el.dataset.id;
  switch(a){
    case 'adm-year':S.admMonth=shiftM(S.admMonth||TODAY().slice(0,7),12*(+el.dataset.n));render();return true;
    case 'adm-goto-m':S.admMonth=el.dataset.m;S.admTab='res';render();window.scrollTo(0,0);return true;
    case 'tc-new':{const nid=fdId('tc_');fdPatch(nid,{kind:'tc',name:'Tarjeta nueva',deuda:0,limite:0,pagoMin:0,pagos:[]},0);render();setTimeout(()=>{const e=document.getElementById('fd-'+nid+'-name');e&&(e.focus(),e.select())},60);return true}
    case 'tc-del':if(S.admDel!==id){S.admDel=id;render();return true}S.admDel=null;fdDel(id);toast('Tarjeta quitada');render();return true;
    case 'tc-pay':{const t=byId(S.fin,id);const inp=document.getElementById('tcp-'+id);const amt=gsP(inp&&inp.value);if(!t||amt<=0){toast('Escribí el monto que pagaste.',1);return true}
      const g=(document.getElementById('tcg-'+id)||{}).checked;fdPatch(id,{deuda:Math.max(0,(+t.deuda||0)-amt),pagos:(t.pagos||[]).concat([{fecha:TODAY(),monto:amt}]).slice(-24)},0);
      if(g)admPatch('pagos','man-'+Date.now().toString(36),{manual:true,concept:'Pago tarjeta '+(t.name||''),category:'Tarjeta de crédito',amount:amt,month:TODAY().slice(0,7),status:'pagado',date:TODAY()});
      toast(`Pago de ${gs(amt)} registrado`);render();return true}
    case 'pp-sub':S.ppSub=el.dataset.t;S.admDel=null;render();return true;
    case 'srv-new':{const nid=fdId('srv_');fdPatch(nid,{kind:'srv',name:'Servicio nuevo',cat:'Otro',unidad:'unidad',costo:0,precio:0,mercado:0,ord:Date.now()},0);render();setTimeout(()=>{const e=document.getElementById('fd-'+nid+'-name');e&&(e.focus(),e.select())},60);return true}
    case 'srv-seed':{const have=new Set(srvList().map(s=>(s.name||'').toLowerCase()));let n=0;SRV_BASE.forEach(([name,cat,unidad,costo,precio,mercado],i)=>{if(have.has(name.toLowerCase()))return;fdPatch(fdId('srv_')+i,{kind:'srv',name,cat,unidad,costo,precio,mercado,ord:i},0);n++});toast(n?`${n} servicios cargados: ajustá los valores a los tuyos`:'Ya están todos los sugeridos');render();return true}
    case 'srv-fix':{const s=byId(S.fin,id);if(s)fdPatch(id,{precio:minPrice(+s.costo)},0);render();return true}
    case 'srv-del':if(S.admDel!==id){S.admDel=id;render();return true}S.admDel=null;fdDel(id);render();return true;
    case 'cb-new':{const nid=fdId('cmb_');fdPatch(nid,{kind:'cmb',name:'Combo nuevo',desc:'',items:[],dto:10},0);render();return true}
    case 'cb-add':{const c=byId(S.fin,id),v=(document.getElementById('cba-'+id)||{}).value;if(!c||!v)return true;const it=(c.items||[]).slice();const ex=it.find(x=>x.sid===v);if(ex)ex.qty=(+ex.qty||1)+1;else it.push({sid:v,qty:1});fdPatch(id,{items:it},0);render();return true}
    case 'cb-rm':{const c=byId(S.fin,id);if(!c)return true;fdPatch(id,{items:(c.items||[]).filter((_,i)=>i!==+el.dataset.i)},0);render();return true}
    case 'cb-del':if(S.admDel!==id){S.admDel=id;render();return true}S.admDel=null;fdDel(id);render();return true;
    case 'ppt-new':{const nid=fdId('ppt_');const num=Math.max(0,...pptList().map(p=>+p.num||0))+1;fdPatch(nid,{kind:'ppt',num,fecha:TODAY(),validez:15,estado:'borrador',items:[],dto:0,iva:false,clientId:'',cliente:'',titulo:'',notas:''},0);S.ppOpen=nid;render();setTimeout(()=>{const e=document.getElementById('ppt-ed');e&&e.scrollIntoView({behavior:'smooth'})},60);return true}
    case 'ppt-open':S.ppOpen=id||null;S.admDel=null;render();if(id)setTimeout(()=>{const e=document.getElementById('ppt-ed');e&&e.scrollIntoView({behavior:'smooth'})},60);return true;
    case 'ppl-add':{const p=byId(S.fin,id),v=(document.getElementById('ppa-'+id)||{}).value;if(!p||!v)return true;const [t,ref]=v.split('|');fdPatch(id,{items:(p.items||[]).concat([{t,ref,qty:1}])},0);render();return true}
    case 'ppl-free':{const p=byId(S.fin,id);if(!p)return true;fdPatch(id,{items:(p.items||[]).concat([{t:'l',nombre:'',qty:1,precio:0,costo:0}])},0);render();return true}
    case 'ppl-rm':{const p=byId(S.fin,id);if(!p)return true;fdPatch(id,{items:(p.items||[]).filter((_,i)=>i!==+el.dataset.i)},0);render();return true}
    case 'ppt-dup':{const p=byId(S.fin,id);if(!p)return true;const nid=fdId('ppt_');const o=JSON.parse(JSON.stringify(p));delete o.id;delete o.cobroId;Object.assign(o,{num:Math.max(0,...pptList().map(x=>+x.num||0))+1,fecha:TODAY(),estado:'borrador'});fdPatch(nid,o,0);S.ppOpen=nid;toast('Copia creada');render();return true}
    case 'ppt-del':if(S.admDel!==id){S.admDel=id;render();return true}S.admDel=null;S.ppOpen=null;fdDel(id);toast('Presupuesto eliminado');render();return true;
    case 'ppt-print':{const p=byId(S.fin,id);p&&pptPrint(p);return true}
    case 'ppt-cob':{const p=byId(S.fin,id);if(!p||p.cobroId)return true;const k=pptCalc(p),nid='man-'+Date.now().toString(36);admPatch('cobros',nid,{manual:true,concept:(p.titulo||'Presupuesto Nº '+p.num),clientId:p.clientId,amount:k.total,month:TODAY().slice(0,7),status:'por_facturar'});fdPatch(id,{cobroId:nid},0);toast('Agregado en Cobros de este mes');render();return true}
  }
  return false;
}
function fdChange(el){
  if(el.dataset.fd){const [id,f,t]=el.dataset.fd.split('|');let v=t==='gs'?(el.value.trim()===''?0:gsP(el.value)):t==='num'?(el.value===''?'':+el.value):t==='bool'?el.checked:el.value.trim();
    if(f==='clientId'&&v){const c=byId(S.clients,v);fdPatch(id,{clientId:v,cliente:c?c.name:''},0)}else fdPatch(id,{[f]:v},300);render();return true}
  if(el.dataset.cbq){const [id,i]=el.dataset.cbq.split('|');const c=byId(S.fin,id);if(!c)return true;const it=(c.items||[]).map((x,j)=>j===+i?Object.assign({},x,{qty:Math.max(1,Math.round(+el.value||1))}):x);fdPatch(id,{items:it},0);render();return true}
  if(el.dataset.ppl){const [id,i,f,t]=el.dataset.ppl.split('|');const p=byId(S.fin,id);if(!p)return true;const v=t==='gs'?gsP(el.value):t==='num'?Math.max(1,Math.round(+el.value||1)):el.value;
    const it=(p.items||[]).map((x,j)=>j===+i?Object.assign({},x,{[f]:v}):x);fdPatch(id,{items:it},0);render();return true}
  return false;
}
