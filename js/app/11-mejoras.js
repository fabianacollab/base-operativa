/* Base · 11-mejoras — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* =====================================================================
   Mejoras de experiencia (dic 2026): Inicio por rol, tareas vencidas en lote,
   ficha única por cliente, buscador y botón "+", centro de avisos, tema.
   ===================================================================== */
S.mx={selT:{},bulkDate:'',bulkWho:'',q:'',qi:0,search:false,plus:false,cli:null,pz:null,pzAl:null,pzBusy:false,seenOpen:false,avTab:'alertas'};
// ---- datos de Pauta livianos (cuentas + alertas recientes) para Inicio, avisos y ficha de cliente
function mxPzLoad(){
  if(S.mx.pzBusy||S.mx.pz||!window.BO||!BO.pauta||!BO.pauta.resumen)return;
  if(!['direccion','ejecutiva','pauta'].includes(curRole()))return;
  S.mx.pzBusy=true;
  BO.pauta.resumen().then(r=>{S.mx.pz=r.cuentas||[];S.mx.pzAl=r.alertas||[]}).catch(()=>{S.mx.pz=[];S.mx.pzAl=[]}).finally(()=>{S.mx.pzBusy=false;render()});
}
const mxPzCuenta=cid=>(S.mx.pz||[]).filter(x=>x.client_id===cid);
// ---- "vistos" de alertas: se guardan en este dispositivo; si el texto cambia, la alerta vuelve a aparecer
const mxSeenKey=()=>'bo-seen-'+(meKey()||'yo');
function mxSeen(){try{return JSON.parse(localStorage.getItem(mxSeenKey())||'{}')}catch(e){return {}}}
function mxSetSeen(o){try{localStorage.setItem(mxSeenKey(),JSON.stringify(o))}catch(e){}}

/* ---------- Centro de avisos: todas las alertas en un solo lugar ---------- */
function mxAlerts(){
  const A=[],t=TODAY(),p=me(),r=curRole(),lead=isLead();
  if(p){const ws=myWork(p.id);const ov=ws.filter(w=>w.status!=='cliente'&&w.due&&w.due<t).length,hoy=ws.filter(w=>w.status!=='cliente'&&w.due===t).length;
    if(ov)A.push({id:'mis-venc',l:'bad',g:'Tareas',t:`Tenés ${ov} tarea${ov>1?'s':''} vencida${ov>1?'s':''}`,d:'Reprogramalas o marcalas como hechas en Mis tareas.',go:'mis'});
    if(hoy)A.push({id:'mis-hoy',l:'warn',g:'Tareas',t:`${hoy} tarea${hoy>1?'s':''} vence${hoy>1?'n':''} hoy`,d:'Están arriba de todo en Mis tareas.',go:'mis'});}
  if(lead){
    const ov=S.tasks.filter(x=>open(x)&&x.due&&x.due<t);
    if(ov.length){const by={};ov.forEach(x=>{const k=x.assignee||'_';by[k]=(by[k]||0)+1});const top=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,n])=>`${k==='_'?'sin asignar':esc(firstName(byId(S.team,k)||{name:'?'}))} ${n}`).join(', ');
      A.push({id:'eq-venc',l:'bad',g:'Tareas',t:`El equipo tiene ${ov.length} tareas vencidas`,d:`Más vencidas: ${top}. Podés reprogramarlas todas juntas.`,act:'mx-venc'})}
    const pc=S.tasks.filter(x=>x.porConfirmar).length;if(pc)A.push({id:'pc',l:'warn',g:'Tareas',t:`${pc} tarea${pc>1?'s':''} de reuniones por confirmar`,d:'Hasta que las confirmes no le llegan a cada responsable.',go:'inicio'});
    const xc=S.clients.filter(c=>clientMonth(c.id,t.slice(0,7)).count>0);if(xc.length)A.push({id:'alc',l:'warn',g:'Alcance',t:`${xc.length} cliente${xc.length>1?'s':''} con piezas fuera de alcance este mes`,d:xc.slice(0,4).map(c=>esc(c.name)).join(', ')+'. Definí si se cobran o se bonifican.',go:'alcance'});
    const ce=S.clients.filter(c=>c.active!==false&&c.contractEnd&&ddiff(t,c.contractEnd)<=30);ce.forEach(c=>{const n=ddiff(t,c.contractEnd);A.push({id:'ctr-'+c.id,l:n<0?'bad':'warn',g:'Clientes',t:`Contrato de ${esc(c.name)} ${n<0?'vencido hace '+(-n)+' días':n===0?'vence hoy':'vence en '+n+' días'}`,d:'Buen momento para hablar de la renovación.',cli:c.id})});
  }
  AG.alerts.forEach(f=>{try{(f({t,p,r,lead})||[]).forEach(x=>A.push(x))}catch(e){console.error(e)}});
  if(S.isOwner&&S.fin&&S.fin.length){try{admMemo={};admAlerts(t.slice(0,7)).filter(a=>a.l!=='ok').forEach((a,i)=>A.push({id:'adm-'+norm(a.t).replace(/[^a-z]/g,'').slice(0,24),l:a.l,g:'Administración',t:a.t,d:a.d,go:'admin'}))}catch(e){}}
  if(S.mx.pzAl&&S.mx.pzAl.length){const cli=Object.fromEntries((S.mx.pz||[]).map(c=>[c.cuenta_id,c.cliente]));S.mx.pzAl.slice(0,8).forEach(a=>A.push({id:'pz-'+a.clave,l:/rechaz|pago|error|bloque/i.test(a.mensaje||a.tipo||'')?'bad':'warn',g:'Pauta',t:esc(a.mensaje||a.tipo||'Alerta de pauta'),d:`${esc(cli[a.cuenta_id]||'Cuenta '+a.cuenta_id)} · ${fts(new Date(a.creado).getTime())}`,go:'pauta'}))}
  if(r!=='diseno'){const mm=t.slice(0,7);const n=S.clients.filter(c=>avCfg(c).on).reduce((a,c)=>a+avStats(c,mm).xdef,0);if(n&&(lead||r==='audiovisual'))A.push({id:'avx',l:'warn',g:'Audiovisual',t:`${n} video${n>1?'s':''} extra sin definir este mes`,d:'Decidí si se cobran o se bonifican en Audiovisual.',go:'audiovisual'})}
  const seen=mxSeen();A.forEach(a=>{a.seen=seen[a.id]===a.t});
  return A.sort((x,y)=>(x.l==='bad'?0:1)-(y.l==='bad'?0:1));
}
const mxUnseen=()=>{try{return mxAlerts().filter(a=>!a.seen).length}catch(e){return 0}};
function mxAlertRow(a,compact){
  return `<div class="al ${a.l} mx-al${a.seen?' seen':''}"><b>${a.l==='bad'?'!':'i'}</b><div class="main" data-act="mx-al-go" data-id="${esc(a.id)}"><div class="ttl">${a.t}</div>${compact?'':`<div class="hint">${a.g} · ${a.d}</div>`}</div>${a.seen?`<button class="btn ghost" data-act="mx-al-unseen" data-id="${esc(a.id)}" title="Volver a mostrar">Mostrar</button>`:`<button class="btn ghost" data-act="mx-al-seen" data-id="${esc(a.id)}" title="Marcar como vista">Vista ✓</button>`}</div>`;
}
function mxAvisosPanel(){
  mxPzLoad();
  const A=mxAlerts(),un=A.filter(a=>!a.seen),sn=A.filter(a=>a.seen);const tab=S.mx.avTab||'alertas';
  const p=me();const nu=p?myNotifs().filter(n=>!n.read).length:0;
  const tabs=`<div class="seg mx-tabs"><button class="${tab==='alertas'?'on':''}" data-act="mx-avtab" data-id="alertas">Alertas${un.length?` (${un.length})`:''}</button><button class="${tab==='avisos'?'on':''}" data-act="mx-avtab" data-id="avisos">Avisos del equipo${nu?` (${nu})`:''}</button></div>`;
  if(tab==='avisos')return tabs+notifPanel();
  return `${tabs}<p class="hint">Todo lo que necesita atención, junto: tareas, alcance, administración, pauta y audiovisual. Tocá una alerta para ir al lugar; "Vista" la oculta hasta que cambie.</p>
   ${un.length?`<div class="als mx-als">${un.map(a=>mxAlertRow(a)).join('')}</div>${un.length>1?`<div><button class="btn ghost" data-act="mx-al-allseen">Marcar todas como vistas</button></div>`:''}`:`<div class="empty" style="padding:24px"><b>Todo en orden</b>No hay alertas nuevas.</div>`}
   ${sn.length?`<div class="secrow"><button class="btn ghost" data-act="mx-seen-toggle">${S.mx.seenOpen?'Ocultar':'Ver'} las ${sn.length} vistas</button></div>${S.mx.seenOpen?`<div class="als mx-als">${sn.map(a=>mxAlertRow(a)).join('')}</div>`:''}`:''}`;
}

/* ---------- Inicio por rol ---------- */
function mxMyMeetings(pid){
  const t=TODAY();return S.meetings.filter(m=>m.date&&m.date>=t&&(m.attendees||[]).includes(pid)).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
}
function mxMiDia(full){
  const p=me();if(!p)return '';
  const t=TODAY(),wk=addDays(t,7);const ws=myWork(p.id).filter(w=>w.status!=='cliente');
  const ov=ws.filter(w=>w.due&&w.due<t),hoy=ws.filter(w=>w.due===t),sem=ws.filter(w=>w.due>t&&w.due<=wk);
  const ms=mxMyMeetings(p.id);const mh=ms.filter(m=>m.date===t);
  const kp=(n,txt,cls)=>`<button class="panel kpi ${n?cls:''}" data-act="go" data-v="mis"><span class="n">${n}</span><span class="t">${txt}</span></button>`;
  const lst=(full?ov.concat(hoy,sem):ov.concat(hoy)).sort((a,b)=>(a.due||'').localeCompare(b.due||'')).slice(0,full?10:5);
  return `<section class="panel mx-dia"><div class="ph"><h3>Tu día, ${esc(firstName(p))}</h3><button class="btn ghost" data-act="go" data-v="mis">Mis tareas →</button></div>
   <div class="kpis mx-dk">${kp(ov.length,'Vencidas','bad')}${kp(hoy.length,'Para hoy','warn')}${kp(sem.length,'Esta semana','')}<button class="panel kpi" data-act="go" data-v="reuniones"><span class="n">${mh.length}</span><span class="t">Reuniones hoy</span></button></div>
   ${lst.length?`<div class="mrows">${lst.map(misRow).join('')}</div>`:`<div class="empty" style="padding:14px"><b>Nada vencido ni para hoy</b>Buen momento para adelantar lo de la semana.</div>`}
   ${ms.length?`<div class="rows mx-meet">${ms.slice(0,full?4:2).map(m=>`<div class="row" data-act="open-meeting" data-id="${m.id}"><span class="due mono" style="width:78px">${m.date===t?'Hoy':fdate(m.date)}${m.time?'<br>'+esc(m.time):''}</span><div class="main"><div class="ttl">${esc(m.title||'Reunión')}</div><div class="sub">${m.clientId&&byId(S.clients,m.clientId)?esc(byId(S.clients,m.clientId).name):'Interna'}</div></div></div>`).join('')}</div>`:''}
  </section>`;
}
function mxRiskClients(){
  const t=TODAY(),m=t.slice(0,7);const out=[];
  S.clients.filter(c=>c.active!==false).forEach(c=>{
    const why=[];let sc=0;
    const od=S.tasks.filter(x=>x.clientId===c.id&&open(x)&&x.due&&x.due<t).length;if(od>=3){why.push(`${od} tareas vencidas`);sc+=od}
    const x=clientMonth(c.id,m);if(x.count){why.push(`${x.count} pieza${x.count>1?'s':''} fuera de alcance`);sc+=2}
    if(S.isOwner&&S.fin&&S.fin.length){const late=[1,2,3].reduce((a,k)=>a+admSum(shiftM(m,-k)).inc.filter(l=>l.clientId===c.id&&l.status!=='cobrado').reduce((s,l)=>s+l.amount,0),0);if(late){why.push(`${gs(late)} sin cobrar`);sc+=5}}
    if(c.contractEnd){const n=ddiff(t,c.contractEnd);if(n<=30){why.push(n<0?'contrato vencido':`contrato vence en ${n} días`);sc+=4}}
    const last=S.meetings.filter(mm=>mm.clientId===c.id&&mm.date&&mm.date<=t).sort((a,b)=>b.date.localeCompare(a.date))[0];
    if(S.meetings.length&&(!last||ddiff(last.date,t)>45)){why.push(last?`sin reunión hace ${ddiff(last.date,t)} días`:'sin reuniones registradas');sc+=1}
    const al=(S.mx.pzAl||[]).filter(a=>mxPzCuenta(c.id).some(k=>k.cuenta_id===a.cuenta_id)).length;if(al){why.push(`${al} alerta${al>1?'s':''} de pauta`);sc+=3}
    if(why.length)out.push({c,why,sc});
  });
  return out.sort((a,b)=>b.sc-a.sc);
}
function mxDireccion(){
  if(!S.isOwner)return '';
  mxPzLoad();
  const m=TODAY().slice(0,7);admMemo={};const cfg=finCfg();const r=admSum(m);const meta=+cfg.meta||30;
  const caja=cfg.saldoDesde?cajaSaldo():null;const porCob=r.I-r.Ic;const porPag=r.E-r.Ep;
  const tile=(lbl,val,sub,cls,act)=>`<button class="panel kpi mx-fin ${cls||''}" ${act}><span class="t">${lbl}</span><span class="n money">${val}</span><span class="hint">${sub}</span></button>`;
  const al=mxAlerts().filter(a=>!a.seen&&a.g!=='Tareas').slice(0,4);
  const rk=mxRiskClients().slice(0,5);
  return AG.inicioDir.map(f=>{try{return f()}catch(e){return ''}}).join('')+`<section class="mx-dir"><div class="kpis">
    ${tile('Caja hoy',caja==null?'—':gs(caja),caja==null?'Cargá el saldo inicial en Administración':'Saldo inicial + cobrado − pagado',caja!=null&&caja<0?'bad':'','data-act="mx-adm" data-id="res"')}
    ${tile('Margen de '+MESL[+m.slice(5)-1].toLowerCase(),r.I?pct(r.mg):'—',`Meta ${meta}% · ganancia ${gs(r.R)}`,r.I&&r.mg<meta?'bad':'','data-act="mx-adm" data-id="res"')}
    ${tile('Por cobrar este mes',gs(porCob),`de ${gs(r.I)} facturables`,porCob>0?'warn':'','data-act="mx-adm" data-id="cob"')}
    ${tile('Por pagar este mes',gs(porPag),`de ${gs(r.E)} en gastos`,'','data-act="mx-adm" data-id="pag"')}
   </div>
   <div class="grid2" style="margin-bottom:16px">
    <section class="panel"><div class="ph"><h3>Alertas</h3><button class="btn ghost" data-act="bell">Ver todas →</button></div>${al.length?`<div class="als">${al.map(a=>mxAlertRow(a,true)).join('')}</div>`:'<div class="empty" style="padding:16px">Sin alertas de plata, pauta o alcance.</div>'}</section>
    <section class="panel"><div class="ph"><h3>Clientes en riesgo</h3><span class="hint">Tareas vencidas, cobros, contrato, pauta</span></div><div class="rows">${rk.length?rk.map(x=>`<div class="row" data-act="mx-cli" data-id="${x.c.id}"><span class="chip" style="--h:${hue(x.c.id)}">${esc(x.c.name)}</span><div class="main"><div class="sub" style="white-space:normal">${x.why.join(' · ')}</div></div><span class="btn ghost">Ficha →</span></div>`).join(''):'<div class="empty" style="padding:16px">Ningún cliente en riesgo.</div>'}</div></section>
   </div></section>`;
}
function vInicioPersonal(){
  const d=new Date();const p=me();
  const un=p?myNotifs().filter(n=>!n.read).slice(0,4):[];
  const al=mxAlerts().filter(a=>!a.seen&&!/^mis-/.test(a.id)).slice(0,3);
  return `${S.me.uid&&!myTeam()&&S.loaded.team&&!S.viewAs?`<section class="panel" style="padding:14px 16px;margin-bottom:16px">${whoAmIBlock()}</section>`:''}<div class="head"><div class="grow"><h1>Hola${p?', '+esc(firstName(p)):''}</h1><p>${DIAS[d.getDay()].replace(/^./,c=>c.toUpperCase())} ${d.getDate()} de ${MESL[d.getMonth()].toLowerCase()}</p></div><div class="tools" data-w><button class="btn pri" data-act="new-task">${I.plus}Tarea</button></div></div>
   ${mxMiDia(true)}
   ${un.length||al.length?`<section class="panel" style="margin-top:16px"><div class="ph"><h3>Avisos</h3><button class="btn ghost" data-act="bell">Ver todos →</button></div>${al.length?`<div class="als">${al.map(a=>mxAlertRow(a,true)).join('')}</div>`:''}<div class="nlist" style="padding:0 8px 8px">${un.map(n=>`<button class="nrow un" data-act="notif-open" data-id="${n.id}"><span class="ndot"></span><span class="main"><span class="ttl">${esc(notifText(n))}</span><span class="sub">${fts(n.at)}</span></span></button>`).join('')}</div></section>`:''}`;
}

/* ---------- Tareas vencidas: selección y acciones en lote ---------- */
const mxSelIds=()=>Object.keys(S.mx.selT).filter(id=>S.mx.selT[id]&&byId(S.tasks,id));
function mxNextMonday(){const d=pd(TODAY());const n=(8-d.getDay())%7||7;d.setDate(d.getDate()+n);return iso(d)}
function mxBulkBar(list){
  const sel=mxSelIds();const t=TODAY();const ov=list.filter(x=>open(x)&&x.due&&x.due<t);
  const un=S.mx.undo&&!sel.length?`<div class="mx-bulk soft ok" data-w><span>Listo: ${S.mx.undo.n} tarea${S.mx.undo.n>1?'s':''} ${S.mx.undo.kind==='due'?'reprogramada':S.mx.undo.kind==='who'?'reasignada':'cerrada'}${S.mx.undo.n>1?'s':''}.</span><button class="btn" data-act="mx-undo">Deshacer</button><button class="btn ghost" data-act="mx-undo-x">Ocultar</button></div>`:'';
  if(un)return un;
  if(!sel.length)return ov.length?`<div class="mx-bulk soft"><span><b>${ov.length}</b> vencida${ov.length>1?'s':''} en esta lista</span><button class="btn" data-w data-act="mx-selvenc">Seleccionar las vencidas</button><span class="hint">para reprogramarlas, reasignarlas o cerrarlas de una vez</span></div>`:'';
  return `<div class="mx-bulk" data-w><b>${sel.length} seleccionada${sel.length>1?'s':''}</b>
   <span class="mx-bg"><span class="hint">Mover a</span><button class="btn" data-act="mx-bulk-due" data-id="${t}">Hoy</button><button class="btn" data-act="mx-bulk-due" data-id="${addDays(t,1)}">Mañana</button><button class="btn" data-act="mx-bulk-due" data-id="${mxNextMonday()}">Próximo lunes</button><input type="date" class="in" id="mx-bdate" value="${esc(S.mx.bulkDate)}" style="width:auto" aria-label="Otra fecha"><button class="btn" data-act="mx-bulk-due" data-id="_pick">Mover</button></span>
   <span class="mx-bg"><select class="in" id="mx-bwho" style="width:auto" aria-label="Reasignar a"><option value="">Reasignar a…</option>${S.team.filter(p=>p.name).map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><button class="btn" data-act="mx-bulk-who">Reasignar</button></span>
   <button class="btn pri" data-act="mx-bulk-done">${I.check}Marcar hechas</button><button class="btn ghost" data-act="mx-bulk-clear">Cancelar</button></div>`;
}
function mxBulk(kind,val){
  const ids=mxSelIds();if(!ids.length)return;
  S.mx.undo={kind,n:ids.length,prev:ids.map(id=>{const x=byId(S.tasks,id)||{};return {id,due:x.due||'',assignee:x.assignee||'',status:x.status||'pendiente',items:x.items?JSON.parse(JSON.stringify(x.items)):null}})};
  ids.forEach(id=>{const x=byId(S.tasks,id);if(!x)return;
    if(kind==='due'){patch('tasks',id,{due:val});if(isPlan(x)){const its=(x.items||[]).map(i=>i.status!=='hecha'&&i.due&&i.due<val?Object.assign({},i,{due:val}):i);patch('tasks',id,{items:its})}}
    if(kind==='who')patch('tasks',id,{assignee:val});
    if(kind==='done')setStatus(id,'hecha');});
  S.mx.selT={};render();
  toast(kind==='due'?`${ids.length} tarea${ids.length>1?'s':''} movida${ids.length>1?'s':''} al ${fdate(val)}`:kind==='who'?`${ids.length} tarea${ids.length>1?'s':''} reasignada${ids.length>1?'s':''} a ${esc((byId(S.team,val)||{}).name||'')}`:`${ids.length} tarea${ids.length>1?'s':''} marcada${ids.length>1?'s':''} como hecha${ids.length>1?'s':''}`);
}

/* ---------- Ficha única por cliente ---------- */
function vFicha(c){
  mxPzLoad();
  const t=TODAY(),m=t.slice(0,7);const own=S.isOwner;
  const ot=sortTasks(S.tasks.filter(x=>x.clientId===c.id&&open(x)));const od=ot.filter(x=>x.due&&x.due<t);
  const sc=c.scope||{};const bk=scope().cp[c.id+'|'+m]||{};const xm=clientMonth(c.id,m);
  const caps=PIECES.filter(([k])=>+sc[k]||(bk[k]&&bk[k].used));
  const ms=S.meetings.filter(x=>x.clientId===c.id&&x.date).sort((a,b)=>b.date.localeCompare(a.date));
  const next=ms.filter(x=>x.date>=t).reverse().slice(0,2),past=ms.filter(x=>x.date<t).slice(0,3);
  const vids=S.videos.filter(v=>v.clientId===c.id&&!['descartado'].includes(v.status)&&(v.mesAlcance||'')>=shiftM(m,-1));
  const camps=S.campanas.filter(x=>x.clientId===c.id);const evs=S.eventos.filter(e=>e.clientId===c.id);
  const ppts=own?FD('ppt_').filter(p=>p.clientId===c.id).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')).slice(0,4):[];
  const pz=mxPzCuenta(c.id);const acc=(S.po&&S.po.state==='ok'?S.po.accesos:[]).filter(a=>a.client_id===c.id);
  if(own&&S.po&&S.po.state==='idle'&&typeof poLoad==='function'){S.po.state='loading';poLoad().then(()=>{if(S.view==='clientes')render()})}
  const inc=own&&S.fin&&S.fin.length?(admMemo={},[0,1,2].flatMap(k=>{const pm=shiftM(m,-k);return admSum(pm).inc.filter(l=>l.clientId===c.id).map(l=>Object.assign({},l,{month:pm}))})):[];
  const f=finOf(c.id);const pc=inc.filter(l=>l.status!=='cobrado').reduce((a,l)=>a+l.amount,0);
  const ctr=c.contractEnd?ddiff(t,c.contractEnd):null;
  const sec=(ttl,body,extra)=>`<section class="panel"><div class="ph"><h3>${ttl}</h3>${extra||''}</div>${body}</section>`;
  const kp=(n,txt,cls,act)=>`<button class="panel kpi ${cls||''}" ${act||''}><span class="n">${n}</span><span class="t">${txt}</span></button>`;
  const asg=c.assign||{};const eq=[['ejecutiva','Ejecutiva/o'],['pauta','Pauta'],['post','Diseño'],['reel','Reels']].filter(([k])=>asg[k]&&byId(S.team,asg[k]));
  return `<div class="head"><div class="grow"><button class="btn ghost" data-act="mx-cli" data-id="" style="margin:-6px 0 6px -10px">← Clientes</button><h1><span class="sw mx-sw" style="--h:${hue(c.id)}"></span>${esc(c.name||'Cliente')}</h1><p>${esc([c.industry,c.service].filter(Boolean).join(' · '))||'Sin rubro cargado'} · <span class="tag ${c.active!==false?'on':''}">${c.active!==false?'Activo':'En pausa'}</span>${c.contact?' · '+esc(c.contact):''}</p></div>
   <div class="tools"><button class="btn" data-act="open-client" data-id="${c.id}">Editar datos</button><button class="btn pri" data-w data-act="mx-newtask-cli" data-id="${c.id}">${I.plus}Tarea</button></div></div>
   <div class="kpis">${kp(ot.length,'Tareas abiertas','','data-act="mx-tasks-cli" data-id="'+c.id+'"')}${kp(od.length,'Vencidas',od.length?'bad':'','data-act="mx-tasks-cli" data-id="'+c.id+'" data-k="venc"')}${kp(xm.count,'Piezas fuera de alcance',xm.count?'warn':'','data-act="go" data-v="alcance"')}${own?kp(`<span class="money" style="font-size:22px">${gs(pc)}</span>`,'Por cobrar (3 meses)',pc?'warn':'','data-act="mx-adm" data-id="cob"'):kp(next.length?fdate(next[next.length-1].date):'—','Próxima reunión','','data-act="go" data-v="reuniones"')}</div>
   ${AG.fichaTop.map(f=>f(c,sec)).join('')}<div class="grid2 mx-ficha"><div class="stack">
    ${sec('Contrato y alcance',`<div class="mx-dl">
      <div><span class="lbl">Servicio</span><b>${esc(c.service||'—')}</b></div>
      <div><span class="lbl">Contrato</span><b>${c.contractStart?fdate(c.contractStart):'—'} → ${c.contractEnd?fdate(c.contractEnd):'sin fecha de fin'}</b>${ctr!=null&&ctr<=30?`<span class="due ${ctr<0?'bad':'warn'}">${ctr<0?'Vencido':ctr===0?'Vence hoy':'Vence en '+ctr+' días'}</span>`:''}</div>
      ${own?`<div><span class="lbl">Fee mensual</span><b class="money">${+f.fee?gs(f.fee):'—'}</b></div>`:''}
      <div><span class="lbl">Correcciones por pieza</span><b>${c.corr==null||c.corr===''?'A definir':c.corr+' ronda'+(+c.corr===1?'':'s')}</b></div>
     </div>${caps.length?`<div class="mx-scope">${caps.map(([k,l])=>{const u=bk[k]?bk[k].used:0,cap=+sc[k]||0;return `<div><span class="hint">${l}</span>${meter(u,cap)}</div>`}).join('')}</div>`:`<p class="hint" style="padding:0 16px 14px">Sin alcance mensual cargado. Cargalo con "Editar datos".</p>`}`,`<span class="hint">${MESL[+m.slice(5)-1]}</span>`)}
    ${sec(`Tareas abiertas <span class="mono muted" style="font-size:13px;font-weight:500">${ot.length}</span>`,`<div class="rows">${ot.slice(0,8).map(taskRow).join('')||'<div class="empty" style="padding:16px">Sin tareas abiertas.</div>'}</div>`,ot.length>8?`<button class="btn ghost" data-act="mx-tasks-cli" data-id="${c.id}">Ver las ${ot.length} →</button>`:'')}
    ${own?sec('Cobros',`<div class="rows">${inc.length?inc.map(l=>`<div class="row" data-act="adm-goto" data-m="${l.month}"><div class="main"><div class="ttl">${esc(l.concept)}</div><div class="sub">${fmonth(l.month)} · ${esc(l.kind)}</div></div><span class="money">${gs(l.amount)}</span><span class="st ${l.status==='cobrado'?'st-hecha':l.status==='facturado'?'st-en_curso':'st-pendiente'}">${COBL[l.status]||l.status}</span></div>`).join(''):'<div class="empty" style="padding:16px">Sin cobros en los últimos 3 meses.</div>'}</div>`,'<span class="lock">Solo dirección</span>'):''}
    ${sec('Reuniones',`<div class="rows">${next.concat(past).map(x=>`<div class="row" data-act="open-meeting" data-id="${x.id}"><span class="due mono" style="width:78px">${x.date===t?'Hoy':fdate(x.date)}</span><div class="main"><div class="ttl">${esc(x.title||'Reunión')}</div><div class="sub">${x.date>=t?'Próxima':S.tasks.some(k=>k.meetingId===x.id)?S.tasks.filter(k=>k.meetingId===x.id).length+' tareas':'Sin tareas'}</div></div></div>`).join('')||'<div class="empty" style="padding:16px">Sin reuniones registradas.</div>'}</div>`)}
    ${AG.ficha.map(f=>f(c,sec)).join('')}
   </div><div class="stack">
    ${sec('Pauta',pz.length?`<div class="rows">${pz.map(k=>`<div class="row" data-act="mx-pz" data-id="${esc(k.cuenta_id)}"><div class="main"><div class="ttl">${esc(PZ_RED[k.red]||k.red||'Meta Ads')} · ${esc(k.cuenta_id)}</div><div class="sub">${k.activo===false?'Pausada':'Activa'} · ${esc(PZ_OBJ[k.objetivo]||k.objetivo||'')} · actualizada ${pzAgo(k.ultimo_sync)}</div></div>${(S.mx.pzAl||[]).some(a=>a.cuenta_id===k.cuenta_id)?'<span class="xtag">Con alertas</span>':''}<span class="btn ghost">Ver informe →</span></div>`).join('')}</div>`:`<div class="empty" style="padding:16px">${S.mx.pz?'Sin cuenta publicitaria conectada.':['direccion','ejecutiva','pauta'].includes(curRole())?'Cargando…':'Lo ve el equipo de pauta.'}</div>`)}
    ${own?sec('Portal del cliente',acc.length?`<div class="rows">${acc.map(a=>`<div class="row" data-act="go" data-v="portal"><div class="main"><div class="ttl">${esc(a.nombre||a.email)}</div><div class="sub">${esc(a.email||'')} · ${a.ultimo_ingreso?'entró '+fts(new Date(a.ultimo_ingreso).getTime()):'todavía no entró'}</div></div><span class="tag ${a.activo?'on':''}">${a.activo?'Activo':'Pausado'}</span></div>`).join('')}</div>`:`<div class="empty" style="padding:16px">${S.po&&S.po.state==='loading'?'Cargando…':`Sin acceso al portal.<button class="btn" data-act="go" data-v="portal">Crear acceso</button>`}</div>`):''}
    ${vids.length?sec('Audiovisual',`<div class="rows">${vids.slice(0,6).map(v=>`<div class="row" data-act="open-video" data-id="${v.id}"><div class="main"><div class="ttl">${esc(v.title||'Video')}</div><div class="sub">Alcance de ${v.mesAlcance?fmonth(v.mesAlcance).toLowerCase():'—'}</div></div>${avst(v.status)}</div>`).join('')}</div>`):''}
    ${camps.length||evs.length?sec('Influencers y eventos',`<div class="rows">${camps.map(x=>`<div class="row" data-act="mx-camp" data-id="${x.id}"><div class="main"><div class="ttl">${esc(x.name||'Campaña')}</div><div class="sub">Influencers · ${S.contrataciones.filter(k=>k.campaignId===x.id).length} contratados</div></div></div>`).join('')}${evs.map(e=>`<div class="row" data-act="open-event" data-id="${e.id}"><div class="main"><div class="ttl">${esc(e.name||'Evento')}</div><div class="sub">Evento · ${e.date?fdate(e.date):'sin fecha'} · ${esc(EVL[e.status]||e.status||'')}</div></div></div>`).join('')}</div>`):''}
    ${ppts.length?sec('Presupuestos',`<div class="rows">${ppts.map(p=>`<div class="row" data-act="mx-ppt" data-id="${p.id}"><div class="main"><div class="ttl">Nº ${String(p.num||'').padStart(3,'0')} · ${esc(p.titulo||'Presupuesto')}</div><div class="sub">${p.fecha?fdate(p.fecha):''}</div></div><span class="tag">${esc((PPT_EST.find(e=>e[0]===p.estado)||[,p.estado||''])[1])}</span></div>`).join('')}</div>`):''}
    ${eq.length?sec('Equipo de la cuenta',`<div class="rows">${eq.map(([k,l])=>{const p=byId(S.team,asg[k]);return `<div class="row" data-act="open-person" data-id="${p.id}">${av(p.id)}<div class="main"><div class="ttl">${esc(p.name)}</div><div class="sub">${l}</div></div></div>`}).join('')}</div>`):''}
    ${c.notes||(c.links||[]).length?sec('Notas y links',`<div style="padding:0 16px 14px">${c.notes?`<p style="white-space:pre-wrap;margin:0 0 10px">${esc(c.notes)}</p>`:''}${(c.links||[]).map(l=>`<a class="btn ghost" href="${esc(l.url)}" target="_blank" rel="noopener">${I.link}${esc(l.label||l.url)}</a>`).join(' ')}</div>`):''}
   </div></div>`;
}

/* ---------- Buscador (Ctrl+K) y botón "+" ---------- */
function mxSearchResults(q){
  const n=norm(q).trim();if(!n)return [];const has=s=>norm(s).includes(n);const R=[];const al=allowedViews();
  VIEWS.filter(v=>al.includes(v[0])&&has(v[1])).forEach(v=>R.push({k:'Sección',t:v[1],s:'Ir a la sección',act:'go',id:v[0]}));
  if(al.includes('clientes'))S.clients.filter(c=>has(c.name)||has(c.industry)||has(c.contact)).slice(0,6).forEach(c=>R.push({k:'Cliente',t:c.name,s:[c.industry,c.service].filter(Boolean).join(' · '),act:'mx-cli',id:c.id}));
  S.tasks.filter(x=>has(x.title)||has(x.desc)).sort((a,b)=>open(b)-open(a)).slice(0,8).forEach(x=>R.push({k:'Tarea',t:x.title||'Tarea sin título',s:[(byId(S.clients,x.clientId)||{}).name,STL[x.status||'pendiente'],x.due?fdate(x.due):''].filter(Boolean).join(' · '),act:'open-task',id:x.id}));
  if(al.includes('reuniones'))S.meetings.filter(m=>has(m.title)).slice(0,5).forEach(m=>R.push({k:'Reunión',t:m.title||'Reunión',s:m.date?fdate(m.date):'',act:'open-meeting',id:m.id}));
  if(al.includes('audiovisual'))S.videos.filter(v=>has(v.title)).slice(0,5).forEach(v=>R.push({k:'Video',t:v.title||'Video',s:(byId(S.clients,v.clientId)||{}).name||'',act:'open-video',id:v.id}));
  if(al.includes('eventos'))S.eventos.filter(e=>has(e.name)).slice(0,4).forEach(e=>R.push({k:'Evento',t:e.name||'Evento',s:e.date?fdate(e.date):'',act:'open-event',id:e.id}));
  if(al.includes('influencers'))S.influencers.filter(i=>has(i.name)||has(i.ig)).slice(0,4).forEach(i=>{const ct=S.contrataciones.find(k=>k.influencerId===i.id);if(ct)R.push({k:'Influencer',t:i.name||i.ig,s:i.ig||'',act:'open-ct',id:ct.id})});
  S.team.filter(p=>p.name&&has(p.name)).slice(0,4).forEach(p=>R.push({k:'Persona',t:p.name,s:ROLL[rolOf(p)]||'',act:'open-person',id:p.id}));
  if(S.isOwner){const m=TODAY().slice(0,7);admMemo={};[0,1,2].forEach(k=>{const pm=shiftM(m,-k);const s=admSum(pm);s.inc.concat(s.exp).filter(l=>has(l.concept)||has((byId(S.clients,l.clientId)||{}).name)).slice(0,4).forEach(l=>R.push({k:s.inc.includes(l)?'Cobro':'Pago',t:l.concept,s:[(byId(S.clients,l.clientId)||{}).name,fmonth(pm),gs(l.amount)].filter(Boolean).join(' · '),act:'adm-goto',m:pm,tab:s.inc.includes(l)?'cob':'pag'}))});
    FD('ppt_').filter(p=>has(p.titulo)||has(pptCli(p))).slice(0,4).forEach(p=>R.push({k:'Presupuesto',t:`Nº ${String(p.num||'').padStart(3,'0')} ${p.titulo||''}`,s:pptCli(p),act:'mx-ppt',id:p.id}))}
  return R.slice(0,30);
}
function mxOverlay(){
  const root=document.getElementById('mx-root');if(!root)return;
  if(S.mx.search){
    const R=mxSearchResults(S.mx.q);S.mx.res=R;const qi=Math.min(S.mx.qi,Math.max(0,R.length-1));
    const had=document.getElementById('mx-q');
    const list=`${S.mx.q.trim()?R.length?R.map((r,i)=>`<button class="mx-r ${i===qi?'on':''}" data-act="mx-res" data-id="${i}"><span class="mx-k">${r.k}</span><span class="main"><span class="ttl">${esc(r.t)}</span>${r.s?`<span class="sub">${esc(r.s)}</span>`:''}</span></button>`).join(''):`<div class="empty" style="padding:22px">Nada encontrado con "${esc(S.mx.q)}".</div>`:`<div class="hint" style="padding:14px 16px">Buscá clientes, tareas, reuniones, videos, eventos, personas${S.isOwner?', cobros, pagos y presupuestos':''}. Usá ↑ ↓ y Enter.</div>`}`;
    if(had&&root.querySelector('.mx-list')){root.querySelector('.mx-list').innerHTML=list;return}
    root.innerHTML=`<div class="scrim" data-act="mx-close"></div><div class="mx-pal" role="dialog" aria-label="Buscar"><div class="mx-qrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="mx-q" class="in" placeholder="Buscar en Base…" autocomplete="off" value="${esc(S.mx.q)}"><button class="btn ghost" data-act="mx-close" aria-label="Cerrar">Esc</button></div><div class="mx-list">${list}</div></div>`;
    {const i=document.getElementById('mx-q');if(i&&document.activeElement!==i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}}return;
  }
  if(S.mx.plus){
    const al=allowedViews(),r=curRole();const it=[];
    it.push(['new-task','Tarea','task']);
    if(al.includes('reuniones'))it.push(['new-meeting','Reunión','meet']);
    if(al.includes('audiovisual')&&['direccion','ejecutiva','content','audiovisual'].includes(r))it.push(['mx-new-video','Video','video']);
    if(isLead()&&al.includes('clientes'))it.push(['new-client','Cliente','client']);
    if(isLead()&&al.includes('eventos'))it.push(['new-event','Evento','event']);
    if(S.isOwner){it.push(['mx-new-cob','Cobro o ingreso','cash']);it.push(['mx-new-pag','Pago o gasto','cash']);it.push(['mx-new-ppt','Presupuesto','note'])}
    root.innerHTML=`<div class="scrim clear" data-act="mx-close"></div><div class="mx-plus" role="menu" aria-label="Cargar algo nuevo"><span class="lbl" style="padding:4px 10px 6px">Cargar…</span>${it.map(([a,l,ic])=>`<button role="menuitem" data-act="${a}" data-mx="1">${I[ic]||I.plus}${l}</button>`).join('')}</div>`;return;
  }
  root.innerHTML='';
}
function mxOpenSearch(){S.mx.search=true;S.mx.plus=false;S.mx.qi=0;mxOverlay()}
function mxClose(){S.mx.search=false;S.mx.plus=false;S.mx.q='';const r=document.getElementById('mx-root');if(r)r.innerHTML=''}
function mxGoRes(r){
  if(!r)return;mxClose();
  if(r.act==='go')return go(r.id);
  if(r.act==='mx-cli'){S.mx.cli=r.id;S.drawer=null;return go('clientes')}
  if(r.act==='adm-goto'){S.admMonth=r.m;S.admTab=r.tab;return go('admin')}
  if(r.act==='mx-ppt'){S.admTab='ppto';S.ppOpen=r.id;go('admin');setTimeout(()=>{const e=document.getElementById('ppt-ed');e&&e.scrollIntoView({behavior:'smooth'})},80);return}
  const b=document.createElement('button');b.dataset.act=r.act;b.dataset.id=r.id;b.hidden=true;document.body.appendChild(b);b.click();b.remove();
}
/* ---------- Tema claro / oscuro ---------- */
function mxTheme(v){if(v)document.documentElement.setAttribute('data-theme',v);else document.documentElement.removeAttribute('data-theme');try{localStorage.setItem('bo-theme',v||'')}catch(e){}}
try{const th=localStorage.getItem('bo-theme');if(th)document.documentElement.setAttribute('data-theme',th)}catch(e){}
function mxThemeBtn(){const v=document.documentElement.getAttribute('data-theme')||'';const nx=v===''?'dark':v==='dark'?'light':'';return `<button class="out mx-th" data-act="mx-theme" data-id="${nx}" title="Cambiar tema">${v==='dark'?'Oscuro':v==='light'?'Claro':'Automático'}</button>`}

/* ---------- Acciones ---------- */
function mxAct(a,el,e){
  const id=el.dataset.id;
  if(el.dataset.mx)mxClose();
  switch(a){
    case 'mx-search':mxOpenSearch();return true;
    case 'mx-plus':S.mx.plus=!S.mx.plus;S.mx.search=false;mxOverlay();return true;
    case 'mx-close':mxClose();return true;
    case 'mx-res':mxGoRes((S.mx.res||[])[+id]);return true;
    case 'mx-theme':mxTheme(id);renderNav();return true;
    case 'mx-avtab':S.mx.avTab=id;render();return true;
    case 'mx-al-seen':{const a2=mxAlerts().find(x=>x.id===id);if(a2){const s=mxSeen();s[id]=a2.t;mxSetSeen(s)}render();return true}
    case 'mx-al-unseen':{const s=mxSeen();delete s[id];mxSetSeen(s);render();return true}
    case 'mx-al-allseen':{const s=mxSeen();mxAlerts().forEach(x=>s[x.id]=x.t);mxSetSeen(s);render();toast('Alertas marcadas como vistas');return true}
    case 'mx-seen-toggle':S.mx.seenOpen=!S.mx.seenOpen;render();return true;
    case 'mx-al-go':{const a2=mxAlerts().find(x=>x.id===id);if(!a2)return true;S.drawer=null;
      if(a2.act==='mx-venc'){S.f.who='';S.f.client='';S.f.prio='';S.f.q='';S.f.due='venc';S.f.mode='lista';saveF();go('tareas');return true}
      if(a2.cli){S.mx.cli=a2.cli;go('clientes');return true}
      if(a2.go==='admin'){S.admTab='res';S.admMonth=TODAY().slice(0,7)}
      go(a2.go||'inicio');return true}
    case 'mx-adm':S.admTab=id||'res';S.admMonth=TODAY().slice(0,7);go('admin');return true;
    case 'mx-cli':S.mx.cli=id||null;S.drawer=null;if(S.view!=='clientes')go('clientes');else{render();window.scrollTo(0,0)}return true;
    case 'mx-tasks-cli':S.f.client=id;S.f.who='';S.f.prio='';S.f.q='';S.f.due=el.dataset.k||'';S.f.mode='lista';saveF();go('tareas');return true;
    case 'mx-newtask-cli':newTask({clientId:id});return true;
    case 'mx-pz':S.pz.det=id;S.pz.inf=null;S.pz.fEdit=false;S.pz.fd=null;go('pauta');if(typeof pzInforme==='function')pzInforme();return true;
    case 'mx-camp':S.camp=id;S.infMonth=null;go('influencers');return true;
    case 'mx-ppt':S.admTab='ppto';S.ppOpen=id;go('admin');setTimeout(()=>{const x=document.getElementById('ppt-ed');x&&x.scrollIntoView({behavior:'smooth'})},80);return true;
    case 'mx-new-video':go('audiovisual');newVideo('', '');return true;
    case 'mx-new-cob':case 'mx-new-pag':S.admTab=a==='mx-new-cob'?'cob':'pag';S.admMonth=TODAY().slice(0,7);go('admin');setTimeout(()=>{const x=document.getElementById(a==='mx-new-cob'?'nc-concept':'np-concept');if(x){x.scrollIntoView({behavior:'smooth',block:'center'});x.focus()}},80);return true;
    case 'mx-new-ppt':S.admTab='ppto';go('admin');setTimeout(()=>{const b=document.querySelector('[data-act="ppt-new"]');b&&b.click()},60);return true;
    case 'mx-sel':{e.stopPropagation();S.mx.undo=null;S.mx.selT[id]=!S.mx.selT[id];render();return true}
    case 'mx-selvenc':{S.mx.undo=null;const t=TODAY();filtered().filter(x=>open(x)&&x.due&&x.due<t).forEach(x=>S.mx.selT[x.id]=true);render();return true}
    case 'mx-bulk-clear':S.mx.selT={};render();return true;
    case 'mx-bulk-due':{let d=id;if(d==='_pick'){d=(document.getElementById('mx-bdate')||{}).value;if(!d){toast('Elegí una fecha.',1);return true}}mxBulk('due',d);return true}
    case 'mx-bulk-who':{const w=(document.getElementById('mx-bwho')||{}).value;if(!w){toast('Elegí a quién reasignar.',1);return true}mxBulk('who',w);return true}
    case 'mx-bulk-done':mxBulk('done');return true;
    case 'mx-undo':{const u=S.mx.undo;S.mx.undo=null;if(!u)return true;u.prev.forEach(p0=>{if(!byId(S.tasks,p0.id))return;const d={due:p0.due,assignee:p0.assignee};if(p0.items)d.items=p0.items;patch('tasks',p0.id,d);const x=byId(S.tasks,p0.id);if(x.status!==p0.status)setStatus(p0.id,p0.status)});render();toast('Cambios deshechos');return true}
    case 'mx-undo-x':S.mx.undo=null;render();return true;
  }
  if(a==='go'||a==='kpi')S.mx.cli=a==='go'&&el.dataset.v==='clientes'?null:S.mx.cli;
  return false;
}
document.addEventListener('input',e=>{if(e.target.id==='mx-q'){S.mx.q=e.target.value;S.mx.qi=0;mxOverlay()}if(e.target.id==='mx-bdate')S.mx.bulkDate=e.target.value});
document.addEventListener('keydown',e=>{
  const tg=e.target,typing=tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'||tg.tagName==='SELECT'||tg.isContentEditable);
  if((e.ctrlKey||e.metaKey)&&(e.key==='k'||e.key==='K')){e.preventDefault();S.mx.search?mxClose():mxOpenSearch();return}
  if(!typing&&e.key==='/'&&!S.drawer){e.preventDefault();mxOpenSearch();return}
  if(S.mx.search||S.mx.plus){
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();mxClose();return}
    if(S.mx.search&&tg.id==='mx-q'){const n=(S.mx.res||[]).length;
      if(e.key==='ArrowDown'){e.preventDefault();S.mx.qi=Math.min(n-1,S.mx.qi+1);mxOverlay()}
      if(e.key==='ArrowUp'){e.preventDefault();S.mx.qi=Math.max(0,S.mx.qi-1);mxOverlay()}
      if(e.key==='Enter'){e.preventDefault();mxGoRes((S.mx.res||[])[S.mx.qi])}}
  }
},true);
/* Tablas que pasan a tarjetas en el celular: cada celda lleva el título de su columna */
function mxCardTables(){
  if(innerWidth>760)return;
  document.querySelectorAll('#main .kpi .n').forEach(n=>{const l=n.textContent.trim().length;n.classList.toggle('mb-long',l>8);n.classList.toggle('mb-xlong',l>13)});
  document.querySelectorAll('#main .tbl table').forEach(tb=>{
    if(tb.dataset.mxc==='1')return;tb.dataset.mxc='1';tb.classList.add('mx-ct');
    const hs=[...tb.querySelectorAll('thead th')].map(th=>th.textContent.trim());
    tb.querySelectorAll('tbody tr').forEach(tr=>{let i=0;[...tr.children].forEach(td=>{const sp=+td.getAttribute('colspan')||1;if(sp>1)td.classList.add('mx-full');else if(hs[i]&&!td.dataset.l)td.dataset.l=hs[i];i+=sp})});
  });
}
let mxRT;window.addEventListener('resize',()=>{clearTimeout(mxRT);mxRT=setTimeout(render,200)});
