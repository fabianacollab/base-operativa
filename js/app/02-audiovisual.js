/* Base · 02-audiovisual — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ----- Audiovisual ----- */
const AVS=[['planificado','Por grabar'],['grabado','Grabado'],['edicion','En edición'],['revision','En revisión del cliente'],['aprobado','Aprobado'],['publicado','Publicado'],['descartado','Descartado']];
const AVL=Object.fromEntries(AVS);
const AVG=[['cobertura','Grabación / cobertura'],['edicion','Edición'],['adicional','Adicional'],['evento','Evento en tiempo real'],['spot','Spot'],['otro','Otro']];
const AVGL=Object.fromEntries(AVG);
const SEDES=[['cde','CDE'],['asu','Asunción']];
const SEDL=Object.fromEntries(SEDES);
const avProduced=v=>!['planificado','descartado'].includes(v.status||'planificado');
function avCfg(c){
  c=c||{};const a=c.av||{};const sede=a.sede||((c.assign||{}).ejecutiva==='carlos'?'cde':'asu');
  return{on:a.on!=null?!!a.on:(c.active!==false&&+(c.scope||{}).reel>0),sede,reels:a.reels!=null&&a.reels!==''?+a.reels:(+(c.scope||{}).reel||0),prov:a.prov||(sede==='cde'?'afterfocus':'av-asu'),desde:a.desde||''};
}
const provName=id=>{const p=byId(S.avProv,id);return p?p.name:'Sin proveedor'};
const servName=id=>{const s=byId(S.avServ,id);return s?s.name:'Servicio borrado'};
const avCost=sid=>+((byId(S.avCostos,sid)||{}).cost)||0;
const servsCost=o=>(o.servs||[]).reduce((a,x)=>a+avCost(x.id)*(+x.qty||1),0);
const vidProv=v=>v.provId||avCfg(byId(S.clients,v.clientId)).prov;
const vidCostMonth=v=>(v.entregado||v.grabado||((v.mesAlcance||TODAY().slice(0,7))+'-01')).slice(0,7);
function avStats(c,m){
  const cfg=avCfg(c);const vs=S.videos.filter(v=>v.clientId===c.id&&v.status!=='descartado');
  const of=vs.filter(v=>v.mesAlcance===m).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
  const prod=of.filter(avProduced);const extraIds=new Set(prod.slice(cfg.reels).map(v=>v.id));
  const pubCal=vs.filter(v=>v.status==='publicado'&&(v.publicado||'').slice(0,7)===m);
  return{cfg,of,prod,extraIds,
    apr:of.filter(v=>['aprobado','publicado'].includes(v.status)),
    pub:of.filter(v=>v.status==='publicado'),
    pubCal,late:pubCal.filter(v=>v.mesAlcance&&v.mesAlcance<m),early:pubCal.filter(v=>v.mesAlcance&&v.mesAlcance>m),
    cola:of.filter(v=>avProduced(v)&&v.status!=='publicado'),
    faltan:Math.max(0,cfg.reels-prod.length),
    xdef:prod.filter(v=>extraIds.has(v.id)&&!v.extraDecision).length};
}
function avCum(c,m){
  const cfg=avCfg(c);const vs=S.videos.filter(v=>v.clientId===c.id&&v.status!=='descartado'&&v.mesAlcance);
  if(!vs.length&&!cfg.desde)return null;const first=cfg.desde||vs.map(v=>v.mesAlcance).sort()[0];if(first>m)return null;
  let months=0,x=first;while(x<=m&&months<60){months++;x=shiftM(x,1)}
  const inR=vs.filter(v=>v.mesAlcance>=first&&v.mesAlcance<=m);
  const con=cfg.reels*months,prod=inR.filter(avProduced).length,pub=inR.filter(v=>v.status==='publicado').length;
  return{first,months,con,prod,pub,saldo:prod-con,cola:prod-pub};
}
function avCostLines(m){
  const L=[];
  S.avShoots.filter(s=>(s.date||'').slice(0,7)===m).forEach(s=>(s.servs||[]).forEach(x=>L.push({prov:s.provId||avCfg(byId(S.clients,s.clientId)).prov,cid:s.clientId,serv:x.id,qty:+x.qty||1,src:'shoot',ref:s.id})));
  S.videos.filter(v=>v.status!=='descartado'&&vidCostMonth(v)===m).forEach(v=>(v.servs||[]).forEach(x=>L.push({prov:vidProv(v),cid:v.clientId,serv:x.id,qty:+x.qty||1,src:'video',ref:v.id})));
  return L.map(l=>Object.assign(l,{amount:avCost(l.serv)*l.qty}));
}
function avExtrasIncome(m){
  const out=[];
  S.clients.forEach(c=>{const st=avStats(c,m);const n=st.prod.filter(v=>st.extraIds.has(v.id)&&v.extraDecision==='cobrar').length;if(n)out.push({cid:c.id,n,amount:n*(+(finOf(c.id).prices||{}).reel||0)})});
  return out;
}
const avClients=()=>{const sd=S.avSede||'';return S.clients.filter(c=>{const g=avCfg(c);return g.on&&(!sd||g.sede===sd)}).sort((a,b)=>a.name.localeCompare(b.name))};
const avst=s=>`<span class="avst avst-${s||'planificado'}">${AVL[s||'planificado']}</span>`;
function cumTxt(cu){
  if(!cu)return '<span class="na">—</span>';
  const s=cu.saldo;return `<span class="saldo ${s<0?'neg':s>0?'pos':''}" title="Desde ${fmonth(cu.first).toLowerCase()}: ${cu.con} contratados, ${cu.prod} producidos, ${cu.pub} publicados">${s>0?'+':''}${s}</span>`;
}
function vAudiovisual(){
  const m=S.avMonth||(S.avMonth=TODAY().slice(0,7));const own=S.avMoney;
  const tabs=[['marcas','Por marca'],['videos','Videos'],['grab','Grabaciones'],['tar','Tarifario']].concat(own?[['cost','Costos']]:[]);
  let tab=S.avTab||'marcas';if(!tabs.some(t=>t[0]===tab))tab='marcas';
  const sd=S.avSede||'';
  const head=`<div class="head"><div class="grow"><h1>Audiovisual</h1><p>Reels de cada marca según el mes del contrato: lo grabado, lo aprobado y lo publicado, aunque se publique en otro mes.</p></div>
   <div class="tools" data-w><button class="btn" data-act="av-new-shoot">${I.plus}Grabación</button><button class="btn pri" data-act="av-new-video">${I.plus}Video</button></div></div>
   <div class="tools" style="margin-bottom:14px"><div class="month"><button class="btn ghost" data-act="av-month" data-n="-1" aria-label="Mes anterior">‹</button><b>${fmonth(m)}</b><button class="btn ghost" data-act="av-month" data-n="1" aria-label="Mes siguiente">›</button></div>
   <div class="seg">${[['','Todas'],...SEDES].map(([k,l])=>`<button class="${sd===k?'on':''}" data-act="av-sede" data-s="${k}">${l}</button>`).join('')}</div>
   <div class="seg">${tabs.map(([k,l])=>`<button class="${tab===k?'on':''}" data-act="av-tab" data-t="${k}">${l}</button>`).join('')}</div></div>`;
  if(loading())return head+'<div class="panel empty">Cargando…</div>';
  const pg=pendingGuiones();
  const pgb=pg.length?`<div class="xbox" style="margin-bottom:14px"><p>${pg.length} reel${pg.length>1?'s':''} con guion listo en los planes todavía no ${pg.length>1?'están':'está'} en Audiovisual (${[...new Set(pg.map(([t])=>(byId(S.clients,t.clientId)||{}).name))].map(esc).join(', ')}). Entran como "Por grabar"; si alguno ya se grabó o publicó, después le cambiás el estado.</p><div data-w><button class="btn pri" data-act="av-import">Pasarlos a Audiovisual</button></div></div>`:'';
  return head+pgb+({marcas:avMarcas,videos:avVideos,grab:avGrab,tar:avTar,cost:avCostos}[tab])(m);
}
function avMarcas(m){
  const cls=avClients();const own=S.avMoney;
  let K={con:0,prod:0,pubCal:0,late:0,extra:0,xdef:0,cola:0};
  const rows=cls.map(c=>{
    const st=avStats(c,m),cu=avCum(c,m);const nx=st.extraIds.size;
    K.con+=st.cfg.reels;K.prod+=st.prod.length;K.pubCal+=st.pubCal.length;K.late+=st.late.length;K.extra+=nx;K.xdef+=st.xdef;K.cola+=cu?Math.max(0,cu.cola):0;
    const on=S.avOpen===c.id;
    const r=`<tr class="cl ${on?'on':''}" data-act="av-open" data-id="${c.id}"><td class="nm">${esc(c.name)}<span class="sub">${SEDL[st.cfg.sede]} · ${esc(provName(st.cfg.prov))}</span></td>
     <td class="n">${st.cfg.reels}</td><td>${meter(st.prod.length,st.cfg.reels)}${(()=>{const n=st.of.filter(v=>(v.status||'planificado')==='planificado').length;return n?`<span class="hint">${n} por grabar</span>`:''})()}</td><td class="n">${st.apr.length}</td><td class="n">${st.pub.length}</td>
     <td>${nx?`<span class="xtag">${nx} extra${nx>1?'s':''}</span>${st.xdef?` <span class="hint">${st.xdef} a definir</span>`:''}`:'<span class="na">—</span>'}</td>
     <td class="n">${st.pubCal.length}${st.late.length?` <span class="hint">(${st.late.length} atras.)</span>`:''}${st.early.length?` <span class="hint">(${st.early.length} adel.)</span>`:''}</td>
     <td class="n">${cumTxt(cu)}</td></tr>`;
    if(!on)return r;
    return r+`<tr class="xrow"><td colspan="8">${avDetail(c,m,st,cu)}</td></tr>`;
  }).join('');
  const off=S.clients.filter(c=>c.active!==false&&!avCfg(c).on);
  return `<div class="kpis">
   <div class="panel kpi" style="cursor:default"><span class="n">${K.prod}/${K.con}</span><span class="t">Reels producidos para ${MESL[+m.slice(5)-1].toLowerCase()}</span></div>
   <div class="panel kpi" style="cursor:default"><span class="n">${K.pubCal}</span><span class="t">Publicados en el mes${K.late?` · ${K.late} de meses anteriores`:''}</span></div>
   <div class="panel kpi ${K.extra?'warn':''}" style="cursor:default"><span class="n">${K.extra}</span><span class="t">Extras del mes${K.xdef?` · ${K.xdef} sin definir`:''}</span></div>
   <div class="panel kpi" style="cursor:default"><span class="n">${K.cola}</span><span class="t">Producidos esperando publicarse (acumulado)</span></div></div>
  ${cls.length?`<section class="panel scope avtbl"><table><thead><tr><th>Marca</th><th class="n">Contrat.</th><th>Producidos</th><th class="n">Aprob.</th><th class="n">Publ.</th><th>Extras</th><th class="n">Publicados en el mes</th><th class="n" title="Producido menos contratado, acumulado desde el primer mes cargado">Saldo</th></tr></thead><tbody>${rows}</tbody></table></section>`
  :`<div class="panel empty"><b>Ninguna marca con audiovisual${S.avSede?' en '+SEDL[S.avSede]:''}</b>Activá las marcas desde la lista de abajo.</div>`}
  <div class="avhelp"><p><b>Cómo leerlo.</b> Cada video cuenta para el <b>mes del alcance</b> (el mes del contrato que cubre), aunque se publique después. <b>Publicados en el mes</b> cuenta lo que salió en ese mes calendario, incluidos atrasados de meses anteriores. <b>Saldo acumulado</b>: producidos menos contratados desde el primer mes cargado. Si es 0 o positivo, audiovisual cumplió aunque falte publicar; si es negativo, faltan videos.</p>
  <p><b>Cómo entran los videos.</b> Cuando en el plan mensual se tilda un reel como hecho (guion listo), aparece acá solo como <b>Por grabar</b>, con el mes del plan y el link del guion. Audiovisual lo avanza: grabado, en edición, en revisión, aprobado y publicado. Los videos que no están en el plan (extras, pedidos sueltos) se cargan con <b>+ Video</b>.</p>
  <p>Un video que pasa el alcance de su mes queda como <b>extra</b>: si en realidad adelanta el mes siguiente, cambiale el mes del alcance; si no, definí si se cobra o se bonifica.</p></div>
  ${off.length?`<p class="hint" style="margin-top:10px">Sin audiovisual: ${off.map(c=>`<button class="btn ghost" style="padding:1px 6px" data-act="av-enable" data-id="${c.id}">${esc(c.name)} +</button>`).join(' ')}</p>`:''}`;
}
function avDetail(c,m,st,cu){
  const ro=S.canWrite===false?'disabled':'';const cfg=st.cfg;const a=c.av||{};
  const vrow=v=>{const ex=st.extraIds.has(v.id);return `<div class="xitem"><div class="main" data-act="open-video" data-id="${v.id}">${esc(v.title||'Video sin título')}<span class="hint" style="display:block;font-weight:400">${v.grabado?'Grabado '+fdate(v.grabado):'Sin fecha de grabación'}${v.publicado?' · publicado '+fdate(v.publicado):''}${v.mesAlcance!==m?' · alcance de '+fmonth(v.mesAlcance).toLowerCase():''}</span></div>${ex?`<span class="xtag">Extra${v.extraDecision==='bonificado'?' · bonif.':v.extraDecision==='cobrar'?' · cobrar':''}</span>`:''}${avst(v.status)}</div>`};
  return `<div style="display:flex;flex-direction:column;gap:10px;padding-top:10px">
   <div class="avcfg">
    <div class="f"><label for="avc-r-${c.id}">Reels por mes</label><input type="number" min="0" class="in" id="avc-r-${c.id}" data-avc="${c.id}|reels" value="${cfg.reels}" ${ro}></div>
    <div class="f"><label for="avc-s-${c.id}">Sede</label><select class="in" id="avc-s-${c.id}" data-avc="${c.id}|sede" ${ro}>${SEDES.map(([k,l])=>`<option value="${k}" ${cfg.sede===k?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="f"><label for="avc-p-${c.id}">Proveedor</label><select class="in" id="avc-p-${c.id}" data-avc="${c.id}|prov" ${ro}>${S.avProv.map(p=>`<option value="${p.id}" ${cfg.prov===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="f"><label for="avc-d-${c.id}">Contar saldo desde</label><input type="month" class="in" id="avc-d-${c.id}" data-avc="${c.id}|desde" value="${esc(a.desde||'')}" ${ro}></div>
    <div class="f" style="justify-content:flex-end"><button class="btn ghost" data-w data-act="av-disable" data-id="${c.id}">Quitar de audiovisual</button></div>
   </div>
   ${cu?`<p class="hint">Desde ${fmonth(cu.first).toLowerCase()} (${cu.months} mes${cu.months>1?'es':''}): <b>${cu.con}</b> contratados · <b>${cu.prod}</b> producidos · <b>${cu.pub}</b> publicados · <b>${Math.max(0,cu.cola)}</b> esperando publicarse.</p>`:''}
   <div class="secrow"><span class="lbl">Videos del alcance de ${MESL[+m.slice(5)-1].toLowerCase()} (${st.of.length})</span><button class="btn" data-w data-act="av-new-video" data-c="${c.id}">${I.plus}Video para ${esc(c.name)}</button></div>
   ${st.of.length?`<div class="xitems">${st.of.map(vrow).join('')}</div>`:'<span class="hint">Todavía no hay videos cargados para este mes.</span>'}
   ${st.late.length||st.early.length?`<span class="lbl">Publicados en ${MESL[+m.slice(5)-1].toLowerCase()} de otros meses</span><div class="xitems">${st.late.concat(st.early).map(vrow).join('')}</div>`:''}
  </div>`;
}
function avVideos(m){
  const f=S.avF||(S.avF={c:'',st:'abiertos',per:'mes'});
  let vs=S.videos.slice();const cls=avClients().map(c=>c.id);
  vs=vs.filter(v=>!v.clientId||cls.includes(v.clientId)||!S.avSede);
  if(f.c)vs=vs.filter(v=>v.clientId===f.c);
  if(f.st==='abiertos')vs=vs.filter(v=>!['publicado','descartado'].includes(v.status));else if(f.st)vs=vs.filter(v=>(v.status||'planificado')===f.st);
  if(f.per==='mes')vs=vs.filter(v=>v.mesAlcance===m);
  vs.sort((a,b)=>(a.mesAlcance||'').localeCompare(b.mesAlcance||'')||((byId(S.clients,a.clientId)||{}).name||'').localeCompare((byId(S.clients,b.clientId)||{}).name||'')||(a.createdAt||0)-(b.createdAt||0));
  const xs=new Set();[...new Set(vs.map(v=>v.clientId+'|'+v.mesAlcance))].forEach(k=>{const [cid,mm]=k.split('|');const c=byId(S.clients,cid);if(c&&mm)avStats(c,mm).extraIds.forEach(id=>xs.add(id))});
  const ro=S.canWrite===false?'disabled':'';
  return `<div class="tools" style="margin-bottom:12px">
   <select class="in" data-avf="c"><option value="">Todas las marcas</option>${S.clients.filter(c=>avCfg(c).on).map(c=>`<option value="${c.id}" ${f.c===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>
   <select class="in" data-avf="st"><option value="abiertos" ${f.st==='abiertos'?'selected':''}>Sin publicar</option><option value="" ${!f.st?'selected':''}>Todos los estados</option>${AVS.map(([k,l])=>`<option value="${k}" ${f.st===k?'selected':''}>${l}</option>`).join('')}</select>
   <select class="in" data-avf="per"><option value="mes" ${f.per==='mes'?'selected':''}>Alcance de ${MESL[+m.slice(5)-1].toLowerCase()}</option><option value="" ${!f.per?'selected':''}>Todos los meses</option></select></div>
  <section class="panel tbl"><table><thead><tr><th>Video</th><th>Marca</th><th>Mes del alcance</th><th>Estado</th><th>Grabado</th><th>Publicado</th><th>Responsable</th></tr></thead><tbody>
  ${vs.map(v=>`<tr class="it" data-act="open-video" data-id="${v.id}"><td class="cn">${esc(v.title||'Video sin título')} ${xs.has(v.id)?'<span class="xtag">Extra</span>':''}</td><td>${cchip(v.clientId)||'<span class="hint">Sin marca</span>'}</td><td>${v.mesAlcance?fmonth(v.mesAlcance):'—'}</td>
   <td data-stop><select class="in" id="vs-${v.id}" data-bind="videos|${v.id}|status" ${ro}>${AVS.map(([k,l])=>`<option value="${k}" ${(v.status||'planificado')===k?'selected':''}>${l}</option>`).join('')}</select></td>
   <td>${v.grabado?fdate(v.grabado):'<span class="na">—</span>'}</td><td>${v.publicado?fdate(v.publicado):'<span class="na">—</span>'}</td><td>${av(v.assignee)}</td></tr>`).join('')||'<tr><td colspan="7" class="hint">No hay videos con estos filtros.</td></tr>'}
  </tbody></table></section>`;
}
function avGrab(m){
  const own=S.avMoney;const cls=avClients().map(c=>c.id);
  const ss=S.avShoots.filter(s=>(s.date||'').slice(0,7)===m&&(!S.avSede||!s.clientId||cls.includes(s.clientId))).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  return `<section class="panel tbl"><table><thead><tr><th>Fecha</th><th>Marca</th><th>Proveedor</th><th>Servicio</th><th class="n">Videos</th>${own?'<th class="n">Costo Gs.</th>':''}</tr></thead><tbody>
  ${ss.map(s=>`<tr class="it" data-act="open-shoot" data-id="${s.id}"><td class="cn">${s.date?fdate(s.date):'Sin fecha'}</td><td>${cchip(s.clientId)||'<span class="hint">Sin marca</span>'}</td><td>${esc(provName(s.provId))}</td><td>${(s.servs||[]).map(x=>esc(servName(x.id))+(+x.qty>1?' ×'+x.qty:'')).join('<br>')||'<span class="hint">Sin servicio</span>'}</td><td class="n">${S.videos.filter(v=>v.shootId===s.id).length}</td>${own?`<td class="n">${nf(servsCost(s))}</td>`:''}</tr>`).join('')||`<tr><td colspan="${own?6:5}" class="hint">No hay grabaciones cargadas en ${fmonth(m).toLowerCase()}.</td></tr>`}
  </tbody></table></section><p class="hint" style="margin-top:10px">Una grabación es una salida del equipo (cobertura de 2, 4 u 8 horas, jornada, spot). Vinculale los videos que salen de ella; la edición de cada video se carga en el video.</p>`;
}
function avTar(){
  const own=S.avMoney;const ro=S.canWrite===false?'disabled':'';
  return S.avProv.map(p=>{const ss=S.avServ.filter(s=>s.provId===p.id).sort((a,b)=>(a.ord||0)-(b.ord||0));
    return `<section class="panel" style="margin-bottom:14px"><div class="ph"><input class="ttl-in" style="font-size:18px" id="avp-n-${p.id}" data-bind="avProv|${p.id}|name" value="${esc(p.name||'')}" ${ro}><span class="hint">${SEDL[p.sede]||''}</span></div>
    <div style="padding:0 16px 8px" class="fields2"><div class="f"><label for="avp-s-${p.id}">Sede</label>${sel('avp-s-'+p.id,`avProv|${p.id}|sede`,SEDES,p.sede||'cde',ro)}</div><div class="f"><label for="avp-c-${p.id}">Contacto</label><input class="in" id="avp-c-${p.id}" data-bind="avProv|${p.id}|contact" value="${esc(p.contact||'')}" ${ro}></div></div>
    <div class="tbl"><table style="min-width:620px"><thead><tr><th>Servicio</th><th>Tipo</th>${own?'<th class="n">Costo Gs.</th>':''}<th></th></tr></thead><tbody>
    ${ss.map(s=>`<tr><td><input class="in" id="avs-n-${s.id}" data-bind="avServ|${s.id}|name" value="${esc(s.name||'')}" ${ro}></td><td>${sel('avs-g-'+s.id,`avServ|${s.id}|group`,AVG,s.group||'otro',ro)}</td>${own?`<td class="n"><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" style="text-align:right;width:140px" id="avs-c-${s.id}" data-avcost="${s.id}" value="${gsF(avCost(s.id))}"></span></td>`:''}<td><button class="btn ghost danger" data-w data-act="av-del-serv" data-id="${s.id}" aria-label="Quitar servicio">×</button></td></tr>`).join('')||`<tr><td colspan="${own?4:3}" class="hint">Sin servicios cargados.</td></tr>`}
    </tbody></table></div><div data-w style="padding:10px 16px"><button class="btn" data-act="av-new-serv" data-id="${p.id}">${I.plus}Servicio</button></div></section>`}).join('')
  +`<div data-w><button class="btn" data-act="av-new-prov">${I.plus}Proveedor</button></div>${own?'<p class="hint" style="margin-top:10px">Los costos solo los ve dirección (vos y Angie); el resto del equipo ve los nombres de los servicios.</p>':''}`;
}
function avCostos(m){
  if(!S.avMoney)return '';
  const L=avCostLines(m);const byP={};L.forEach(l=>{const p=byP[l.prov]=byP[l.prov]||{t:0,c:{}};p.t+=l.amount;const k=l.cid||'_';p.c[k]=(p.c[k]||0)+l.amount});
  const tot=L.reduce((a,l)=>a+l.amount,0);const inc=avExtrasIncome(m);const ti=inc.reduce((a,x)=>a+x.amount,0);
  const noCost=[...new Set(L.filter(l=>!avCost(l.serv)).map(l=>l.serv))];
  return `<div class="kstrip"><div class="panel kpi"><span class="n">${gs(tot)}</span><span class="t">Costo audiovisual de ${MESL[+m.slice(5)-1].toLowerCase()}</span></div>
   ${S.isOwner?`<div class="panel kpi"><span class="n">${gs(ti)}</span><span class="t">Extras a cobrar a clientes</span></div>`:`<div class="panel kpi"><span class="n">${S.videos.filter(v=>v.status!=='descartado'&&vidCostMonth(v)===m).length}</span><span class="t">Videos con trabajo en el mes</span></div>`}
   <div class="panel kpi"><span class="n">${L.length}</span><span class="t">Servicios usados</span></div>
   <div class="panel kpi ${noCost.length?'warn':''}"><span class="n">${noCost.length}</span><span class="t">Servicios sin costo cargado</span></div></div>
  <div class="grid2"><section class="panel"><div class="ph"><h3>Por proveedor y marca</h3></div><div class="rows">${Object.entries(byP).map(([p,v])=>`<div class="row" style="cursor:default"><div class="main"><div class="ttl">${esc(provName(p))}</div><div class="sub">${Object.entries(v.c).map(([k,a])=>`${k==='_'?'Sin marca':esc((byId(S.clients,k)||{}).name||'Marca')} ${gs(a)}`).join(' · ')}</div></div><span class="money">${gs(v.t)}</span></div>`).join('')||'<div class="empty">Sin servicios en este mes.</div>'}</div></section>
  ${S.isOwner?'':'<!--'}<section class="panel"><div class="ph"><h3>Extras a cobrar</h3><span class="hint">Precio de reel extra de cada cliente</span></div><div class="rows">${inc.map(x=>`<div class="row" style="cursor:default"><div class="main"><div class="ttl">${esc((byId(S.clients,x.cid)||{}).name||'')}</div><div class="sub">${x.n} reel${x.n>1?'s':''} extra</div></div><span class="money">${x.amount?gs(x.amount):'Sin precio de reel extra'}</span></div>`).join('')||'<div class="empty">Ningún extra marcado para cobrar.</div>'}</div></section>${S.isOwner?'':'-->'}</div>
  <p class="hint" style="margin-top:10px">El costo de cada grabación cuenta en el mes de su fecha; la edición de cada video, en el mes en que se entregó. El total por proveedor aparece en Administración → Pagos, y los extras a cobrar en Cobros.</p>`;
}
function servPicker(coll,o,groups,ro){
  const pv=coll==='videos'?vidProv(o):(o.provId||avCfg(byId(S.clients,o.clientId)).prov);
  const ss=S.avServ.filter(s=>s.provId===pv&&groups.includes(s.group||'otro')).sort((a,b)=>(a.ord||0)-(b.ord||0));
  const cur=new Map((o.servs||[]).map(x=>[x.id,+x.qty||1]));
  const extra=(o.servs||[]).filter(x=>!ss.some(s=>s.id===x.id));
  return `<div class="spick">${ss.concat(extra.map(x=>({id:x.id,name:servName(x.id)}))).map(s=>{const q=cur.get(s.id);return `<div class="sp ${q?'on':''}"><button class="ck ${q?'on':''}" data-act="av-serv" data-c="${coll}" data-id="${o.id}" data-s="${s.id}" ${ro} aria-label="Usar ${esc(s.name)}">${q?I.check:''}</button><span class="nm">${esc(s.name)}</span>${q?`<input type="number" min="1" class="in" id="sq-${o.id}-${s.id}" data-sq="${coll}|${o.id}|${s.id}" value="${q}" aria-label="Cantidad" ${ro}>`:''}${S.avMoney?`<span class="money hint">${avCost(s.id)?nf(avCost(s.id)*(q||1)):'sin costo'}</span>`:''}</div>`}).join('')||'<span class="hint">Este proveedor no tiene servicios de este tipo en el tarifario.</span>'}</div>`;
}
function videoForm(v){
  const ro=S.canWrite===false?'disabled':'';const b=`videos|${v.id}|`;const c=byId(S.clients,v.clientId);
  const st=c&&v.mesAlcance?avStats(c,v.mesAlcance):null;const ex=st&&st.extraIds.has(v.id);
  const shoots=S.avShoots.filter(s=>s.clientId===v.clientId).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,30);
  const prs=[];if(v.clientId&&v.mesAlcance)planTasks(v.clientId,v.mesAlcance).forEach(t=>(t.items||[]).filter(i=>i.type==='reel').forEach(i=>prs.push([t.id+'#'+i.id,`${i.title} · ${STL[i.status||'pendiente']}`])));
  const own=S.avMoney;const pr=c?+(finOf(c.id).prices||{}).reel||0:0;
  return `<input class="ttl-in" id="v-title" data-bind="${b}title" value="${esc(v.title||'')}" placeholder="Nombre del video (ej. Reel lanzamiento canola)" ${ro}>
  <div class="fields2">
   <div class="f"><label for="v-cl">Marca</label>${sel('v-cl',b+'clientId',[['','Elegí la marca']].concat(S.clients.map(x=>[x.id,x.name])),v.clientId||'',ro)}</div>
   <div class="f"><label for="v-mes">Mes del alcance</label><input type="month" class="in" id="v-mes" data-bind="${b}mesAlcance" value="${esc(v.mesAlcance||'')}" ${ro}></div>
   <div class="f"><label for="v-st">Estado</label>${sel('v-st',b+'status',AVS,v.status||'planificado',ro)}</div>
   <div class="f"><label for="v-who">Responsable</label>${sel('v-who',b+'assignee',[['','Sin asignar']].concat(S.team.map(p=>[p.id,p.name])),v.assignee||'',ro)}</div>
   <div class="f"><label for="v-pv">Proveedor</label>${sel('v-pv',b+'provId',[['','Según la marca ('+provName(avCfg(c).prov)+')']].concat(S.avProv.map(p=>[p.id,p.name])),v.provId||'',ro)}</div>
   <div class="f"><label for="v-sh">Grabación</label>${sel('v-sh',b+'shootId',[['','Sin vincular']].concat(shoots.map(s=>[s.id,(s.date?fdate(s.date):'Sin fecha')+' · '+((s.servs||[])[0]?servName(s.servs[0].id):'grabación')])),v.shootId||'',ro)}</div>
  </div>
  <p class="hint" style="margin-top:-6px">El mes del alcance es el mes del contrato que cubre este video, aunque se publique después.</p>
  ${ex?`<div class="xbox"><p>Este video pasa el alcance de ${esc(c.name)} en ${fmonth(v.mesAlcance).toLowerCase()} (${st.prod.length} producidos de ${st.cfg.reels}). Si en realidad adelanta el mes siguiente, cambiá el mes del alcance.</p>
   <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${sel('v-xd',b+'extraDecision',[['','A definir'],['cobrar','Cobrar como extra'],['bonificado','Bonificar (no se cobra)']],v.extraDecision||'',ro)}${S.isOwner?`<span class="money">${pr?gs(pr):'Cargá el precio de reel extra en la ficha del cliente'}</span>`:''}</div></div>`:''}
  <div class="f"><span class="lbl">Fechas</span><div class="sgrid">
   <div class="f"><label for="v-g">Grabado</label><input type="date" class="in" id="v-g" data-bind="${b}grabado" value="${esc(v.grabado||'')}" ${ro}></div>
   <div class="f"><label for="v-e">Edición entregada</label><input type="date" class="in" id="v-e" data-bind="${b}entregado" value="${esc(v.entregado||'')}" ${ro}></div>
   <div class="f"><label for="v-a">Aprobado</label><input type="date" class="in" id="v-a" data-bind="${b}aprobado" value="${esc(v.aprobado||'')}" ${ro}></div>
   <div class="f"><label for="v-p">Publicado</label><input type="date" class="in" id="v-p" data-bind="${b}publicado" value="${esc(v.publicado||'')}" ${ro}></div>
   <div class="f"><label for="v-r">Rondas de cambios</label><input type="number" min="0" class="in" id="v-r" data-bind="${b}rondas" value="${esc(v.rondas||0)}" ${ro}></div>
  </div><span class="hint">Las fechas se completan solas al cambiar el estado; podés corregirlas.</span></div>
  <div class="f"><span class="lbl">Edición y adicionales${own?' · '+gs(servsCost(v)):''}</span>${servPicker('videos',v,['edicion','adicional','spot','otro'],ro)}</div>
  ${prs.length?`<div class="f"><label for="v-pl">Pieza del plan mensual</label>${sel('v-pl',b+'planRef',[['','No vincular']].concat(prs),v.planRef||'',ro)}<span class="hint">Cuando en el plan se marca el reel como hecho (guion listo), el video aparece acá solo como "Por grabar".</span></div>`:''}
  ${v.planRef||v.guion?`<div class="secrow"><span class="hint">Guion${v.guionBy&&byId(S.team,v.guionBy)?' de '+esc(byId(S.team,v.guionBy).name):''}${v.guion?`: <a class="lnk" href="${esc(normUrl(v.guion))}" target="_blank" rel="noopener">abrir guion ↗</a>`:''}</span>${v.planRef&&byId(S.tasks,v.planRef.split('#')[0])?`<button class="btn ghost" data-act="open-task" data-id="${v.planRef.split('#')[0]}">Ver en el plan →</button>`:''}</div>`:''}
  <div class="f"><label for="v-lk">Link del video</label><input class="in" id="v-lk" data-bind="${b}link" value="${esc(v.link||'')}" placeholder="Drive, Frame.io, publicación…" ${ro}></div>
  <div class="f"><label for="v-nt">Notas</label><textarea class="in" id="v-nt" rows="3" data-bind="${b}notes" data-delay="900" placeholder="Idas y vueltas con el cliente, por qué se demoró…" ${ro}>${esc(v.notes||'')}</textarea></div>
  ${commentsBlock('videos',v)}
  ${histBlock(v)}`;
}
function shootForm(s){
  const ro=S.canWrite===false?'disabled':'';const b=`avShoots|${s.id}|`;const vs=S.videos.filter(v=>v.shootId===s.id);
  return `<div class="fields2">
   <div class="f"><label for="sh-d">Fecha</label><input type="date" class="in" id="sh-d" data-bind="${b}date" value="${esc(s.date||'')}" ${ro}></div>
   <div class="f"><label for="sh-c">Marca</label>${sel('sh-c',b+'clientId',[['','Elegí la marca']].concat(S.clients.map(x=>[x.id,x.name])),s.clientId||'',ro)}</div>
   <div class="f"><label for="sh-p">Proveedor</label>${sel('sh-p',b+'provId',[['','Según la marca']].concat(S.avProv.map(p=>[p.id,p.name])),s.provId||'',ro)}</div>
   <div class="f"><label for="sh-w">Responsable</label>${sel('sh-w',b+'assignee',[['','Sin asignar']].concat(S.team.map(p=>[p.id,p.name])),s.assignee||'',ro)}</div>
  </div>
  <div class="f"><span class="lbl">Servicio contratado${S.avMoney?' · '+gs(servsCost(s)):''}</span>${servPicker('avShoots',s,['cobertura','evento','spot','adicional','otro'],ro)}</div>
  <div class="f"><label for="sh-n">Notas</label><textarea class="in" id="sh-n" rows="3" data-bind="${b}notes" data-delay="900" placeholder="Lugar, qué se grabó, para qué piezas…" ${ro}>${esc(s.notes||'')}</textarea></div>
  <div class="f"><div class="secrow"><span class="lbl">Videos de esta grabación (${vs.length})</span><button class="btn" data-w data-act="av-new-video" data-c="${s.clientId||''}" data-sh="${s.id}">${I.plus}Video</button></div>
  <div class="xitems">${vs.map(v=>`<div class="xitem"><div class="main" data-act="open-video" data-id="${v.id}">${esc(v.title||'Video sin título')}<span class="hint" style="display:block;font-weight:400">Alcance de ${v.mesAlcance?fmonth(v.mesAlcance).toLowerCase():'—'}</span></div>${avst(v.status)}</div>`).join('')||'<div class="xitem hint">Sin videos vinculados.</div>'}</div></div>`;
}
function vidStatus(id,s){
  const v=byId(S.videos,id);if(!v)return;const d={status:s};
  const f={grabado:'grabado',edicion:'grabado',revision:'entregado',aprobado:'aprobado',publicado:'publicado'}[s];
  if(f&&!v[f])d[f]=TODAY();
  if(['revision','aprobado','publicado'].includes(s)&&!v.grabado)d.grabado=v.grabado||TODAY();
  if(['aprobado','publicado'].includes(s)&&!v.entregado)d.entregado=TODAY();
  if(s==='publicado'&&!v.aprobado)d.aprobado=TODAY();
  patch('videos',id,d);
  if(s==='publicado'&&v.planRef){const [tid,iid]=v.planRef.split('#');const t=byId(S.tasks,tid);const it=t&&(t.items||[]).find(i=>i.id===iid);if(it&&it.status!=='hecha'){itemPatch(tid,iid,Object.assign({status:'hecha'},v.link&&!it.link?{link:v.link}:{}));toast('La pieza del plan quedó como hecha')}}
}
function avServToggle(coll,id,sid){
  const o=byId(S[coll],id);if(!o)return;const ss=(o.servs||[]).slice();const i=ss.findIndex(x=>x.id===sid);
  if(i<0)ss.push({id:sid,qty:1});else ss.splice(i,1);patch(coll,id,{servs:ss});
}
function avcPatch(cid,k,val){
  const c=byId(S.clients,cid);if(!c)return;const cur=Object.assign({},avCfg(c),c.av||{});
  if(k==='reels')val=Math.max(0,Math.round(+val||0));if(k==='on')val=!!val;
  cur[k]=val;patch('clients',cid,{av:{on:cur.on,sede:cur.sede,reels:cur.reels,prov:cur.prov,desde:cur.desde||''}});
}
async function newVideo(cid,shootId){
  const sh=shootId?byId(S.avShoots,shootId):null;
  const c=byId(S.clients,cid);const m=sh&&sh.date?sh.date.slice(0,7):(S.avMonth||TODAY().slice(0,7));
  const n=c?S.videos.filter(v=>v.clientId===cid&&v.mesAlcance===m).length+1:0;
  const id=await create('videos',{title:c?`Reel ${n} · ${c.name}`:'',clientId:cid||'',mesAlcance:m,status:sh?'grabado':'planificado',assignee:sh&&sh.assignee||'',provId:'',shootId:shootId||'',servs:[],grabado:sh?sh.date||'':'',entregado:'',aprobado:'',publicado:'',rondas:0,link:'',planRef:'',extraDecision:'',notes:''});
  if(!id)return;S.drawer={type:'video',id};S.confirm=null;render();setTimeout(()=>{const e=document.getElementById('v-title');e&&e.focus();e&&e.select&&e.select()},30);
}
