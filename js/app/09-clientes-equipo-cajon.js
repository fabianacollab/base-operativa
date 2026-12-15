/* Base · 09-clientes-equipo-cajon — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ----- Clientes ----- */
function vClientes(){
  const t=TODAY();
  return `<div class="head"><div class="grow"><h1>Clientes</h1><p>Cuentas, alcance contratado y responsables. Tocá un cliente para ver su ficha completa: contrato, cobros, tareas, pauta y portal.</p></div><div class="tools" data-w><button class="btn pri" data-act="new-client">${I.plus}Cliente</button></div></div>
  ${S.clients.length?`<div class="cards">${S.clients.slice().sort((a,b)=>(b.active!==false)-(a.active!==false)||a.name.localeCompare(b.name)).map(c=>{const ot=S.tasks.filter(x=>x.clientId===c.id&&open(x));const od=ot.filter(x=>x.due&&x.due<t).length;const last=S.meetings.filter(m=>m.clientId===c.id&&m.date).sort((a,b)=>b.date.localeCompare(a.date))[0];
  return `<button class="panel ccard" data-act="mx-cli" data-id="${c.id}"><h3><span class="sw" style="--h:${hue(c.id)}"></span>${esc(c.name)}</h3><div class="sub">${esc([c.industry,c.service].filter(Boolean).join(' · '))||'&nbsp;'}</div><div><span class="tag ${c.active!==false?'on':''}">${c.active!==false?'Activo':'En pausa'}</span>${c.contact?` <span class="hint">· ${esc(c.contact)}</span>`:''}</div>${hasScope(c)?`<div class="hint">${PIECES.filter(([k])=>+(c.scope||{})[k]).map(([k,l])=>`${c.scope[k]} ${l.toLowerCase()}`).join(' · ')}</div>`:'<div class="hint">Sin alcance definido</div>'}<div class="stats"><span><b>${ot.length}</b>abiertas</span><span><b class="${od?'bad':''}">${od}</b>vencidas</span>${(()=>{const m=clientMonth(c.id,t.slice(0,7));return `<span><b class="${m.count?'bad':''}">${m.count}</b>extras del mes</span>`})()}</div></button>`}).join('')}</div>`
  :`<div class="panel empty">${loading()?'Cargando…':`<b>Sin clientes cargados</b><button class="btn pri" data-w data-act="new-client">${I.plus}Agregar cliente</button>`}</div>`}`;
}
/* ----- Equipo ----- */
function vEquipo(){
  const t=TODAY();
  return `<div class="head"><div class="grow"><h1>Equipo</h1><p>Internos y freelancers que reciben tareas.</p></div><div class="tools" data-w><button class="btn pri" data-act="new-person">${I.plus}Persona</button></div></div>
  ${S.team.length?`<div class="cards">${S.team.map(p=>{const ot=S.tasks.filter(x=>mine(x,p.id)&&open(x));const pf=perfOf(p.id);const od=ot.filter(x=>x.due&&x.due<t).length;const dn=S.tasks.filter(x=>x.assignee===p.id&&x.status==='hecha').length;
  return `<button class="panel ccard" data-act="open-person" data-id="${p.id}"><h3>${av(p.id)}${esc(p.name)}</h3><div class="sub">${esc(p.role||'')||'&nbsp;'}</div><div><span class="tag ${p.kind==='freelancer'?'':'on'}">${p.kind==='freelancer'?'Freelancer':'Interno'}</span>${p.contact?` <span class="hint">· ${esc(p.contact)}</span>`:''}</div><div class="stats"><span><b>${ot.length}</b>abiertas</span><span><b class="${od?'bad':''}">${od}</b>vencidas</span><span><b>${dn}</b>hechas</span><span><b>${pf.n?dur(pf.avg):'—'}</b>prom. entrega</span></div></button>`}).join('')}</div>`
  :`<div class="panel empty">${loading()?'Cargando…':`<b>Sin personas cargadas</b><button class="btn pri" data-w data-act="new-person">${I.plus}Agregar persona</button>`}</div>`}`;
}

/* ----- Drawer ----- */
function renderDrawer(){
  const root=document.getElementById('drawer-root');const pdb=root.querySelector('.db');const st=pdb?pdb.scrollTop:0;const pk=root.dataset.k||'';
  renderDrawer0();
  if(S.hlScroll){const h=root.querySelector('.irow.hl');if(h){h.scrollIntoView({block:'center'});S.hlScroll=false}}
  const k=S.drawer?JSON.stringify(S.drawer):'';root.dataset.k=k;
  if(k&&k===pk&&st){const nd=root.querySelector('.db');if(nd)nd.scrollTop=st}
}
function renderDrawer0(){
  const root=document.getElementById('drawer-root');const d=S.drawer;
  if(!d){root.innerHTML='';return}
  if(d.type==='plan'){root.innerHTML=`<div class="scrim" data-act="close-drawer"></div><aside class="drawer" role="dialog" aria-label="Plan mensual"><div class="dh"><span class="lbl">Plan mensual</span><button class="btn ghost" data-act="close-drawer" aria-label="Cerrar">${I.close}</button></div><div class="db">${planForm()}</div></aside>`;return}
  if(d.type==='notifs'){root.innerHTML=`<div class="scrim" data-act="close-drawer"></div><aside class="drawer" role="dialog" aria-label="Avisos"><div class="dh"><span class="lbl">Avisos</span><button class="btn ghost" data-act="close-drawer" aria-label="Cerrar">${I.close}</button></div><div class="db">${mxAvisosPanel()}</div></aside>`;return}
  let o,body,label;
  if(d.type==='video'){o=byId(S.videos,d.id);label='Video';body=o&&videoForm(o)}
  if(d.type==='shoot'){o=byId(S.avShoots,d.id);label='Grabación';body=o&&shootForm(o)}
  if(d.type==='task'){o=byId(S.tasks,d.id);label='Tarea';body=o&&taskForm(o)}
  if(d.type==='client'){o=byId(S.clients,d.id);label='Cliente';body=o&&clientForm(o)}
  if(d.type==='person'){o=byId(S.team,d.id);label='Persona del equipo';body=o&&personForm(o)}
  if(d.type==='item'){o=byId(S.items,d.id);label='Ítem del presupuesto';body=o&&itemForm(o)}
  if(d.type==='ct'){o=byId(S.contrataciones,d.id);label='Influencer en campaña';body=o&&ctForm(o)}
  if(!o){S.drawer=null;root.innerHTML='';return}
  const ck='d:'+o.id;
  root.innerHTML=`<div class="scrim" data-act="close-drawer"></div><aside class="drawer ${d.type==='task'&&o&&(isPlan(o)||o.planId)?'wide':''}" role="dialog" aria-label="${label}"><div class="dh"><span class="lbl">${label}</span>${S.confirm===ck?'':`<button class="btn ghost danger" data-w data-act="ask-del" data-k="${ck}">Borrar</button>`}<button class="btn ghost" data-act="close-drawer" aria-label="Cerrar">${I.close}</button></div><div class="db">${S.confirm===ck?`<div class="confirm">¿Borrar definitivamente?<button class="btn danger" data-act="del-drawer">Sí, borrar</button><button class="btn" data-act="cancel-confirm">Cancelar</button></div>`:''}${body}</div></aside>`;
}
function sel(id,bind,opts,val,ro){return `<select class="in" id="${id}" data-bind="${bind}" ${ro}>${opts.map(([k,l])=>`<option value="${esc(k)}" ${val===k?'selected':''}>${esc(l)}</option>`).join('')}</select>`}
function taskForm(x){
  const ro=S.canWrite===false?'disabled':'';const b=`tasks|${x.id}|`;
  const mOpts=[['','Sin reunión']].concat(S.meetings.slice().sort((a,c)=>(c.date||'').localeCompare(a.date||'')).map(m=>[m.id,`${m.date?fdate(m.date)+' · ':''}${m.title||'Reunión'}`]));
  const meeting=byId(S.meetings,x.meetingId);
  return `<input class="ttl-in" id="t-title" data-bind="${b}title" value="${esc(x.title||'')}" placeholder="¿Qué hay que hacer?" ${ro}>
  <div class="fields2">
   <div class="f"><label for="t-st">Estado</label>${sel('t-st',b+'status',STATUS,x.status||'pendiente',ro)}</div>
   <div class="f"><label for="t-pr">Prioridad</label>${sel('t-pr',b+'prio',PRIO,x.prio||'media',ro)}</div>
   <div class="f"><label for="t-who">Responsable</label>${sel('t-who',b+'assignee',[['','Sin asignar']].concat(S.team.map(p=>[p.id,p.name])),x.assignee||'',ro)}</div>
   <div class="f"><label for="t-due">Fecha límite</label><input type="date" class="in" id="t-due" data-bind="${b}due" value="${esc(x.due||'')}" ${ro}></div>
   <div class="f"><label for="t-cl">Cliente</label>${sel('t-cl',b+'clientId',[['','Interna']].concat(S.clients.map(c=>[c.id,c.name])),x.clientId||'',ro)}</div>
   <div class="f"><label for="t-m">Reunión de origen</label>${sel('t-m',b+'meetingId',mOpts,x.meetingId||'',ro)}</div>
  </div>
  ${x.porConfirmar?`<div class="xbox"><p>Esta tarea salió de las notas de Gemini y todavía no le llegó a nadie. Revisá responsable y fecha, y confirmala.</p><div data-w><button class="btn pri" data-act="confirm-task" data-id="${x.id}">Confirmar tarea</button></div></div>`:''}
  ${timesBlock(x)}
  ${isPlan(x)||x.planId?itemsBlock(x,ro):alcanceBlock(x,b,ro)}
  ${meeting?`<button class="btn ghost" style="align-self:flex-start" data-act="open-meeting" data-id="${meeting.id}">Ver reunión: ${esc(meeting.title||'sin título')} →</button>`:''}
  <div class="f"><label for="t-desc">Detalle / brief</label><textarea class="in" id="t-desc" rows="4" data-bind="${b}desc" data-delay="900" placeholder="Contexto, entregables, referencias…" ${ro}>${esc(x.desc||'')}</textarea></div>
  <div class="f"><span class="lbl">Archivos y links</span>${linksBlock('tasks',x)}</div>
  ${commentsBlock('tasks',x)}
  ${histBlock(x)}
  <span class="hint">Creada ${new Date(x.createdAt||Date.now()).toLocaleDateString('es-PY',{day:'numeric',month:'long'})}${x.doneAt?' · Completada '+new Date(x.doneAt).toLocaleDateString('es-PY',{day:'numeric',month:'long'}):''}</span>`;
}
function itemsBlock(x,ro){
  const its=x.items||[];const sc=scope();const c=byId(S.clients,x.clientId)||{};const p=planProg(x);
  const types=PIECES.filter(([k])=>its.some(i=>i.type===k)||+(c.scope||{})[k]);
  const tOpts=[['','Sin asignar']].concat(S.team.map(t=>[t.id,t.name]));
  return `<div class="f"><div class="secrow"><span class="lbl">Desglose del alcance · ${p.d}/${p.t} piezas hechas</span>${xt(x)}</div>
  <div class="pgr" style="margin-bottom:4px"><div class="bar"><i style="width:${p.t?p.d/p.t*100:0}%"></i></div></div>
  ${types.map(([k,l])=>{const g=its.filter(i=>i.type===k);const cap=+(c.scope||{})[k]||0;const used=g.reduce((a,i)=>a+(+i.qty||1),0);const dn=g.filter(i=>i.status==='hecha').length;
    return `<div class="igroup"><div class="secrow"><b>${l}${k==='diseno'?'':'s'} <span class="mono muted" style="font-weight:500">${dn}/${g.length} hechas${cap?` · alcance ${used}/${cap}`:''}</span></b><button class="btn ghost" data-w data-act="item-add" data-id="${x.id}" data-t="${k}" style="padding:2px 8px">${I.plus}${l}</button></div>
    ${g.map(i=>{const ex=sc.task[x.id+'#'+i.id];const base=`${x.id}|${i.id}|`;return `<div class="irow ${S.hl===i.id&&S.drawer&&S.drawer.id===x.id?'hl':''} ${i.status==='hecha'?'done':''}">
      <button class="ck ${i.status==='hecha'?'on':''}" data-act="item-done" data-id="${x.id}" data-i="${i.id}" aria-label="Marcar como hecha" ${ro}>${i.status==='hecha'?I.check:''}</button>
      <input class="in it" id="it-t-${i.id}" data-itemf="${base}title" value="${esc(i.title||'')}" ${ro}>
      <select class="in" id="it-s-${i.id}" data-itemf="${base}status" aria-label="Estado" ${ro}>${STATUS.map(([s2,l2])=>`<option value="${s2}" ${(i.status||'pendiente')===s2?'selected':''}>${l2}</option>`).join('')}</select>
      <select class="in" id="it-a-${i.id}" data-itemf="${base}assignee" aria-label="Responsable" ${ro}>${tOpts.map(([v,n])=>`<option value="${v}" ${(i.assignee||'')===v?'selected':''}>${esc(n)}</option>`).join('')}</select>
      <input type="date" class="in" id="it-d-${i.id}" data-itemf="${base}due" value="${esc(i.due||'')}" aria-label="Fecha límite" ${ro}>
      <input class="in" id="it-l-${i.id}" data-itemf="${base}link" value="${esc(i.link||'')}" placeholder="Link de la pieza" ${ro}>
      <span class="imeta">${itemTime(i)}${ex?`<span class="xtag" title="Fuera de alcance">Extra</span>`:''}${i.link?`<a class="lnk" href="${esc(normUrl(i.link))}" target="_blank" rel="noopener">↗</a>`:''}</span>
      <button class="x" data-w data-act="item-del" data-id="${x.id}" data-i="${i.id}" aria-label="Quitar pieza">×</button></div>`}).join('')}</div>`}).join('')}
  <div data-w style="display:flex;gap:6px;align-items:center"><select class="in" id="it-newtype" style="width:auto">${PIECES.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select><button class="btn" data-act="item-add" data-id="${x.id}" data-t="_sel">${I.plus}Agregar pieza</button><span class="hint">Lo que pase el alcance del mes queda como extra.</span></div>
  </div>`;
}
function itemPatch(tid,iid,data){const t=byId(S.tasks,tid);if(!t)return;const prev=(t.items||[]).find(i=>i.id===iid);const items=(t.items||[]).map(i=>i.id===iid?Object.assign({},i,data):i);patch('tasks',tid,{items},data.title!==undefined||data.link!==undefined?600:0);
  if(data.status==='hecha'&&prev&&prev.status!=='hecha'&&prev.type==='reel'){const it=items.find(i=>i.id===iid);if(avFromItem(t,it))toast('Guion listo: el reel pasó a Audiovisual para grabar')}}
function pendingGuiones(){const out=[];S.tasks.forEach(t=>{if(!isPlan(t)||!t.clientId)return;const c=byId(S.clients,t.clientId);if(!c||!avCfg(c).on)return;t.items.forEach(i=>{if(i.type==='reel'&&i.status==='hecha'&&!S.videos.some(v=>v.planRef===t.id+'#'+i.id))out.push([t,i])})});return out}
function avFromItem(t,it){
  if(!t||!it||!t.clientId)return false;const ref=t.id+'#'+it.id;if(S.videos.some(v=>v.planRef===ref))return false;
  const c=byId(S.clients,t.clientId);if(!c||!avCfg(c).on)return false;
  create('videos',{title:`${it.title||'Reel'} · ${c.name}`,clientId:c.id,mesAlcance:t.period||periodOf(t),status:'planificado',assignee:byId(S.team,'audiovisual')?'audiovisual':'',provId:'',shootId:'',servs:[],grabado:'',entregado:'',aprobado:'',publicado:'',rondas:0,link:'',guion:it.link||'',guionBy:it.assignee||'',planRef:ref,extraDecision:'',notes:''});
  return true;
}
function alcanceBlock(x,b,ro){
  const c=byId(S.clients,x.clientId);const e=scope().task[x.id];
  let info='';
  if(e){const p=periodOf(x);const bk=(scope().cp[x.clientId+'|'+p]||{})[x.type];
    info=`<div class="xbox"><p>${e.extra?`Esta pieza pasa el alcance de ${esc(c?c.name:'')} en ${fmonth(p).toLowerCase()}: ${bk?bk.used:''} de ${bk?bk.cap:0} ${(PL[x.type]||'').toLowerCase()}. ${e.extra} ${e.extra>1?'unidades quedan':'unidad queda'} como extra.`:''}${e.corr?` Lleva ${e.corr} ronda${e.corr>1?'s':''} de corrección por encima de las incluidas.`:''}</p>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${sel('t-xd',b+'extraDecision',[['cobrar','Cobrar como extra'],['bonificado','Bonificar (no se cobra)']],x.extraDecision||'cobrar',ro)}${S.isOwner?`<span class="money">${extraAmount(x)?gs(extraAmount(x)):'Precio del extra sin cargar'}</span>`:''}</div></div>`}
  return `<div class="f"><span class="lbl">Alcance del cliente</span><div class="fields2">
   <div class="f"><label for="t-ty">Tipo de pieza</label>${sel('t-ty',b+'type',[['','No cuenta para el alcance']].concat(PIECES),x.type||'',ro)}</div>
   <div class="f"><label for="t-qty">Cantidad de piezas</label><input type="number" min="1" class="in" id="t-qty" data-bind="${b}qty" value="${esc(x.qty||1)}" ${ro}></div>
   <div class="f"><label for="t-per">Mes que consume</label><input type="month" class="in" id="t-per" data-bind="${b}period" value="${periodOf(x)}" ${ro}></div>
   <div class="f"><label for="t-rnd">Rondas de corrección${c&&typeof c.corr==='number'?` (incluidas: ${c.corr})`:''}</label><input type="number" min="0" class="in" id="t-rnd" data-bind="${b}rounds" value="${esc(x.rounds||0)}" ${ro}></div>
  </div></div>${info}`;
}
function clientForm(c){
  const ro=S.canWrite===false?'disabled':'';const b=`clients|${c.id}|`;
  const ot=sortTasks(S.tasks.filter(x=>x.clientId===c.id&&open(x)));
  const sc=c.scope||{},as=c.assign||{};const f=finOf(c.id);
  const tOpts=[['','—']].concat(S.team.map(p=>[p.id,p.name]));
  const pm=TODAY().slice(0,7);const bk=scope().cp[c.id+'|'+pm]||{};
  return `<input class="ttl-in" id="c-name" data-bind="${b}name" value="${esc(c.name||'')}" placeholder="Nombre del cliente" ${ro}>
  <div class="fields2">
   <div class="f"><label for="c-ind">Rubro</label><input class="in" id="c-ind" data-bind="${b}industry" value="${esc(c.industry||'')}" placeholder="Ej. Agro, belleza…" ${ro}></div>
   <div class="f"><label for="c-svc">Servicio contratado</label><input class="in" id="c-svc" data-bind="${b}service" value="${esc(c.service||'')}" placeholder="Ej. Pauta + contenido" ${ro}></div>
   <div class="f"><label for="c-ct">Contacto</label><input class="in" id="c-ct" data-bind="${b}contact" value="${esc(c.contact||'')}" placeholder="Nombre y teléfono" ${ro}></div>
   <div class="f"><label for="c-act">Estado</label>${sel('c-act',b+'active',[['true','Activo'],['false','En pausa']],String(c.active!==false),ro)}</div>
   <div class="f"><label for="c-cs">Inicio del contrato</label><input type="date" class="in" id="c-cs" data-bind="${b}contractStart" value="${esc(c.contractStart||'')}" ${ro}></div>
   <div class="f"><label for="c-ce">Fin del contrato</label><input type="date" class="in" id="c-ce" data-bind="${b}contractEnd" value="${esc(c.contractEnd||'')}" ${ro}></div>
   <div class="f" style="grid-column:1/-1"><label for="c-grp">Cuenta agrupada (opcional)</label><input class="in" id="c-grp" data-bind="${b}group" value="${esc(c.group||'')}" placeholder="Ej. Galilea PY + UY + PIBA" ${ro}></div>
  </div>
  <div data-w><button class="btn" data-act="plan-open" data-id="${c.id}" data-m="${pm}">${planTasks(c.id,pm).length?'Plan de este mes generado · ver':'Generar plan de este mes'}</button></div>
  <div class="f"><span class="lbl">Alcance mensual · se reinicia cada mes</span>
   <div class="sgrid">${PIECES.map(([k,l])=>`<div class="f"><label for="cs-${k}">${l}${bk[k]?` <span class="mono" style="text-transform:none;letter-spacing:0">(${bk[k].used} usad.)</span>`:''}</label><input type="number" min="0" class="in" id="cs-${k}" data-scope="${c.id}|${k}" value="${sc[k]!=null&&sc[k]!==''?esc(sc[k]):''}" placeholder="0" ${ro}></div>`).join('')}</div></div>
  <div class="fields2">
   <div class="f"><label for="c-cov">Qué incluye la cobertura</label><input class="in" id="c-cov" data-bind="${b}coverNote" value="${esc(c.coverNote||'')}" placeholder="Ej. hasta 20 fotos y 4 reels" ${ro}></div>
   <div class="f"><label for="c-corr">Correcciones incluidas por pieza</label><select class="in" id="c-corr" data-corr="${c.id}" ${ro}>${[['','A definir'],['0','Ninguna: toda ronda es extra'],['1','1 ronda'],['2','2 rondas'],['3','3 rondas']].map(([k,l])=>`<option value="${k}" ${String(c.corr??'')===k?'selected':''}>${l}</option>`).join('')}</select></div>
  </div>
  <div class="f"><span class="lbl">Responsables por defecto · se asignan solos según el tipo de pieza</span>
   <div class="sgrid">${PIECES.concat([['ejecutiva','Ejecutiva/o'],['pauta','Pauta']]).map(([k,l])=>`<div class="f"><label for="ca-${k}">${l}</label>${`<select class="in" id="ca-${k}" data-assign="${c.id}|${k}" ${ro}>${tOpts.map(([v,n])=>`<option value="${v}" ${(as[k]||'')===v?'selected':''}>${esc(n)}</option>`).join('')}</select>`}</div>`).join('')}</div></div>
  ${S.isOwner?`<div class="fin"><div class="secrow"><span class="lbl">Fee y precios de extras</span><span class="lock">Solo lo ve dirección</span></div>
   <div class="f"><label for="cf-fee">Fee mensual (Gs.)</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="cf-fee" data-fin="${c.id}|fee" value="${gsF(f.fee)}" placeholder="0"></span></div>
   <div class="sgrid">${PIECES.concat([['correccion','Ronda de corrección']]).map(([k,l])=>`<div class="f"><label for="cp-${k}">${l} extra</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="cp-${k}" data-fin="${c.id}|${k}" value="${gsF((f.prices||{})[k])}" placeholder="0"></span></div>`).join('')}</div></div>`:''}
  <div class="f"><label for="c-notes">Notas de la cuenta</label><textarea class="in" id="c-notes" rows="3" data-bind="${b}notes" data-delay="900" placeholder="Tono de marca, aprobadores, accesos…" ${ro}>${esc(c.notes||'')}</textarea></div>
  <div class="f"><span class="lbl">Carpetas y links del cliente</span>${linksBlock('clients',c)}</div>
  <div class="f"><span class="lbl">Tareas abiertas (${ot.length})</span><div class="mtasks">${ot.map(x=>{const di=dueInfo(x);return `<div class="mtask"><span class="pri-m pri-${x.prio||'media'}"></span><div class="main" data-act="open-task" data-id="${x.id}"><div class="ttl">${esc(x.title||'Tarea sin título')}</div></div>${ptag(x)}${xt(x)}${av(x.assignee)}${di?`<span class="due ${di.cls}">${di.txt}</span>`:''}</div>`}).join('')||'<div class="mtask hint">Sin tareas abiertas.</div>'}</div></div>`;
}
function accessBlock(p){
  if(!S.realOwner||S.viewAs||!window.BO||!S.members)return '';
  const m=S.members.find(x=>x.team_id===p.id&&x.active);const em=(p.email||'').trim().toLowerCase();
  const want=rolOf(p)==='direccion'?'direccion':'equipo';
  const lvl=r=>r==='direccion'?'Dirección: ve todo, también los montos':'Equipo: no ve montos';
  if(!m)return `<div class="acc"><span class="lbl">Acceso a la app</span><span class="hint">${em?`Todavía no tiene acceso. Al darlo, entra a la app con <b>${esc(em)}</b> y crea su contraseña la primera vez. Nivel: ${lvl(want)}.`:'Cargá su correo arriba para poder darle acceso.'}</span>${em?`<div class="row"><button class="btn pri" data-act="acc-save" data-id="${p.id}">Dar acceso</button></div>`:''}</div>`;
  const diff=m.email!==em||m.role!==want;
  return `<div class="acc"><span class="lbl">Acceso a la app</span><span class="hint">Entra con <b>${esc(m.email)}</b> · ${lvl(m.role)} · ${m.uid?(m.last_seen?'último ingreso '+fts(Date.parse(m.last_seen)):'ya entró'):'todavía no entró'}.</span>${diff?`<span class="hint" style="color:var(--warn)">Cambió el correo o el rol en la app: guardá para actualizar su acceso (${lvl(want)}).</span>`:''}<div class="row">${diff?`<button class="btn pri" data-act="acc-save" data-id="${p.id}">Actualizar acceso</button>`:''}${p.id!=='fabi'?`<button class="btn ghost" data-act="acc-off" data-id="${p.id}">Quitar acceso</button>`:''}</div></div>`;
}
function loadMembers(){if(!window.BO||!S.realOwner)return Promise.resolve();return BO.members().then(ms=>{S.members=ms;render()}).catch(()=>{})}
function personForm(p){
  const ro=S.canWrite===false?'disabled':'';const b=`team|${p.id}|`;
  const ot=sortTasks(S.tasks.filter(x=>mine(x,p.id)&&open(x)));const pf=perfOf(p.id);const isMe=S.me.uid&&p.uid===S.me.uid;
  return `<input class="ttl-in" id="p-name" data-bind="${b}name" value="${esc(p.name||'')}" placeholder="Nombre" ${ro}>
  <div class="fields2">
   <div class="f"><label for="p-role">Rol</label><input class="in" id="p-role" data-bind="${b}role" value="${esc(p.role||'')}" placeholder="Ej. Diseño, edición, CM" ${ro}></div>
   <div class="f"><label for="p-kind">Tipo</label>${sel('p-kind',b+'kind',[['interno','Interno'],['freelancer','Freelancer']],p.kind||'interno',ro)}</div>
   <div class="f" style="grid-column:1/-1"><label for="p-rol">Rol en la app</label>${sel('p-rol',b+'rol',ROLES,rolOf(p),ro)}<span class="hint">Define qué secciones ve: ${(NAVR[rolOf(p)]||[]).filter(v=>v!=='admin').map(v=>(VIEWS.find(x=>x[0]===v)||[,v])[1]).join(', ')}.</span></div>
   <div class="f"><label for="p-ct">Contacto</label><input class="in" id="p-ct" data-bind="${b}contact" value="${esc(p.contact||'')}" placeholder="WhatsApp" ${ro}></div>
   <div class="f"><label for="p-em">Correo para avisos</label><input type="email" class="in" id="p-em" data-bind="${b}email" value="${esc(p.email||'')}" placeholder="nombre@correo.com" ${ro}></div>
  </div>
  <div class="secrow"><span class="hint">${p.uid?(isMe?'Vinculada a tu cuenta: ves sus avisos en la campana.':'Vinculada a una cuenta: recibe avisos en la app.'):'Se vincula sola la primera vez que entra a la app con su mail.'}${p.email?' Los avisos también le llegan a su correo.':' Sin correo: los avisos le llegan solo en la app.'}</span>${p.uid&&(S.isOwner||isMe)?`<button class="btn ghost" data-w data-act="unlink" data-id="${p.id}">Desvincular</button>`:''}</div>
  ${accessBlock(p)}
  <div class="f"><span class="lbl">Rendimiento · últimos 60 días</span><span class="hint">${pf.n?`Tarda en promedio <b>${dur(pf.avg)}</b> desde que se le asigna hasta que entrega (${pf.n} entrega${pf.n>1?'s':''})${pf.withDue?` · ${Math.round(pf.onTime/pf.withDue*100)}% a tiempo`:''}.`:'Todavía no hay entregas medidas. Se mide desde que se asigna una tarea o pieza hasta que pasa a revisión o queda hecha.'}</span></div>
  <div class="f"><span class="lbl">Tareas abiertas (${ot.length})</span><div class="mtasks">${ot.map(x=>{const di=dueInfo(x);return `<div class="mtask"><span class="pri-m pri-${x.prio||'media'}"></span><div class="main" data-act="open-task" data-id="${x.id}"><div class="ttl">${esc(x.title||'Tarea sin título')}</div></div>${cchip(x.clientId)}${di?`<span class="due ${di.cls}">${di.txt}</span>`:''}</div>`}).join('')||'<div class="mtask hint">Sin tareas abiertas.</div>'}</div></div>`;
}
