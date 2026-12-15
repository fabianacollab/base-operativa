/* Base · 03-equipo-y-tareas — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ---------- roles, vista previa, mis tareas, comentarios, por confirmar ---------- */
const ROLES=[['direccion','Dirección'],['ejecutiva','Ejecutiva/o'],['diseno','Diseño'],['content','Content'],['audiovisual','Audiovisual'],['pauta','Pauta']];
const ROLL=Object.fromEntries(ROLES);
const ROLE_DEF={fabi:'direccion',angie:'direccion',carlos:'ejecutiva',mica:'ejecutiva',andrea:'diseno',mario:'diseno',celeste:'content',azul:'content',audiovisual:'audiovisual',gus:'audiovisual',nadia:'pauta'};
const rolOf=p=>p?(p.rol||ROLE_DEF[p.id]||'diseno'):'ejecutiva';
const NAVR={
  direccion:['inicio','mis','reuniones','tareas','contenidos','ventas','alcance','audiovisual','eventos','influencers','pauta','redes','portal','horas','capacidad','plantillas','ia','admin','clientes','equipo'],
  // Ejecutiva/o de cuentas: sin Administración ni Equipo (solo Dirección), con Pauta
  ejecutiva:['inicio','mis','reuniones','tareas','contenidos','ventas','alcance','audiovisual','eventos','influencers','pauta','redes','horas','capacidad','plantillas','ia','clientes'],
  diseno:['inicio','mis','tareas','contenidos','reuniones','horas','ia','clientes'],
  content:['inicio','mis','tareas','contenidos','reuniones','audiovisual','horas','ia','clientes'],
  audiovisual:['inicio','mis','audiovisual','tareas','contenidos','horas','clientes'],
  pauta:['inicio','mis','pauta','redes','portal','tareas','reuniones','influencers','horas','ia','clientes']};
const me=()=>S.viewAs?byId(S.team,S.viewAs)||null:myTeam();
function curRole(){if(!S.viewAs&&(S.realOwner||S.realAdm))return 'direccion';const p=me();return p?rolOf(p):'diseno'}
function allowedViews(){const r=curRole();return (NAVR[r]||NAVR.ejecutiva).filter(v=>(v!=='admin'||S.isOwner)&&(!AG.gated[v]||AG.on(AG.gated[v])))}
function applyPerms(){const dir=S.viewAs?rolOf(byId(S.team,S.viewAs))==='direccion':(!!S.realOwner||!!S.realAdm);S.isOwner=dir;S.avMoney=dir}
const isLead=()=>['direccion','ejecutiva'].includes(curRole());
function viewAsBox(){
  if(!S.realOwner&&!S.realAdm)return '';
  return `<div class="vas"><label for="viewas" class="lbl">Ver como</label><select class="in" id="viewas" data-viewas="1"><option value="">Yo (vista completa)</option>${S.team.map(p=>`<option value="${p.id}" ${S.viewAs===p.id?'selected':''}>${esc(p.name)} · ${ROLL[rolOf(p)]}</option>`).join('')}</select></div>`;
}
function viewAsBanner(){
  const p=S.viewAs&&byId(S.team,S.viewAs);if(!p)return '';
  return `<div class="vasb">Estás viendo la app como <b>${esc(p.name)}</b> (${ROLL[rolOf(p)]}): su menú, sus tareas y sus avisos${S.isOwner?', con todos los montos':', sin montos'}. Lo que cambies se guarda de verdad. <button class="btn" data-act="viewas-off">Volver a mi vista</button></div>`;
}
/* --- Mis tareas --- */
const DONE_V=['publicado','descartado'];
function myWork(pid){
  const out=[];
  S.tasks.forEach(t=>{
    if(isPlan(t))t.items.forEach(i=>{if(i.assignee===pid&&i.status!=='hecha')out.push({k:'item',t,i,title:i.title||PL[i.type]||'Pieza',ctx:t.title||'Plan',cid:t.clientId,due:i.due||'',status:i.status||'pendiente',key:t.id+'#'+i.id})});
    else if(t.assignee===pid&&t.status!=='hecha'&&!t.porConfirmar){const m=t.meetingId&&byId(S.meetings,t.meetingId);out.push({k:'task',t,title:t.title||'Tarea sin título',ctx:m?'De: '+(m.title||'reunión'):(t.type?PL[t.type]:''),cid:t.clientId,due:t.due||'',status:t.status||'pendiente',prio:t.prio,key:t.id})}
  });
  S.videos.forEach(v=>{if(v.assignee===pid&&!DONE_V.includes(v.status))out.push({k:'video',v,title:v.title||'Video',ctx:'Video · alcance de '+(v.mesAlcance?fmonth(v.mesAlcance).toLowerCase():'—'),cid:v.clientId,due:'',status:v.status||'planificado',key:v.id})});
  return out;
}
function misRow(w){
  const ro=S.canWrite===false?'disabled':'';const di=w.due?dueInfo({due:w.due,status:w.status}):null;
  const sts=w.k==='video'?AVS:STATUS;
  const ck=w.k==='video'?'<span class="ck vid" title="Video">'+I.video+'</span>':`<button class="ck" data-act="mis-done" data-k="${w.k}" data-id="${w.key}" aria-label="Marcar como hecha" ${ro}></button>`;
  return `<div class="mrow">${ck}<div class="main" data-act="mis-open" data-k="${w.k}" data-id="${w.key}"><div class="ttl">${esc(w.title)}</div><div class="sub">${w.cid?cchip(w.cid)+' ':''}${esc(w.ctx||'')}</div></div>
   <select class="in" id="ms-${w.key.replace(/[^a-zA-Z0-9_-]/g,'_')}" data-ms="${w.k}|${w.key}" aria-label="Estado" ${ro}>${sts.map(([k,l])=>`<option value="${k}" ${w.status===k?'selected':''}>${l}</option>`).join('')}</select>
   ${di?`<span class="due ${di.cls}">${di.txt}</span>`:'<span class="due">Sin fecha</span>'}</div>`;
}
function vMis(){
  const p=me();
  if(!p)return `<div class="head"><div class="grow"><h1>Mis tareas</h1><p>Todo lo que tenés asignado, en un solo lugar.</p></div></div><section class="panel" style="padding:14px 16px">${whoAmIBlock()}</section>`;
  const t=TODAY(),wk=addDays(t,7);const f=S.misF||'todo';
  let ws=myWork(p.id);
  if(f!=='todo')ws=ws.filter(w=>w.k===f);
  const vids=ws.filter(w=>w.k==='video');const rest=ws.filter(w=>w.k!=='video');
  const cli=rest.filter(w=>w.status==='cliente');const act=rest.filter(w=>w.status!=='cliente');
  const srt=a=>a.slice().sort((x,y)=>(x.due||'9999').localeCompare(y.due||'9999')||({alta:0,media:1,baja:2}[x.prio]??1)-({alta:0,media:1,baja:2}[y.prio]??1));
  const G=[['Vencidas','bad',act.filter(w=>w.due&&w.due<t)],['Hoy','warn',act.filter(w=>w.due===t)],['Esta semana','',act.filter(w=>w.due>t&&w.due<=wk)],['Más adelante','',act.filter(w=>w.due>wk)],['Sin fecha','',act.filter(w=>!w.due)],['Esperando al cliente','',cli],['Videos','',vids]];
  const pc=isLead()?S.tasks.filter(x=>x.porConfirmar).length:0;
  const doneW=S.tasks.reduce((a,x)=>a+(isPlan(x)?x.items.filter(i=>i.assignee===p.id&&i.status==='hecha'&&i.doneAt>Date.now()-7*864e5).length:(x.assignee===p.id&&x.status==='hecha'&&x.doneAt>Date.now()-7*864e5?1:0)),0);
  const n=act.length+cli.length+vids.length;
  return `<div class="head"><div class="grow"><h1>Mis tareas</h1><p>${esc(p.name)} · ${n} pendiente${n===1?'':'s'}${G[0][2].length?` · <b style="color:var(--bad)">${G[0][2].length} vencida${G[0][2].length>1?'s':''}</b>`:''} · ${doneW} terminada${doneW===1?'':'s'} en los últimos 7 días</p></div>
   <div class="tools"><div class="seg">${[['todo','Todo'],['task','Tareas'],['item','Piezas de planes'],['video','Videos']].map(([k,l])=>`<button class="${f===k?'on':''}" data-act="mis-f" data-f="${k}">${l}</button>`).join('')}</div></div></div>
  ${pc?`<div class="xbox" style="margin-bottom:14px"><p>Hay ${pc} tarea${pc>1?'s':''} de reuniones por confirmar. Revisá responsable y fecha antes de que lleguen al equipo.</p><div><button class="btn pri" data-act="go" data-v="inicio">Revisarlas</button></div></div>`:''}
  ${n?G.filter(g=>g[2].length).map(([l,c,ws2])=>`<section class="panel mgroup"><div class="ph"><h3 class="${c}">${l} <span class="mono muted" style="font-size:13px;font-weight:500">${ws2.length}</span></h3></div><div class="mrows">${(()=>{const arr=l==='Videos'?ws2:srt(ws2);const all=(S.misAll||{})[l];const lim=all?arr.length:12;return arr.slice(0,lim).map(misRow).join('')+(arr.length>lim?`<button class="btn ghost mmore" data-act="mis-more" data-g="${l}">Ver ${arr.length-lim} más</button>`:'')})()}</div></section>`).join('')
  :`<div class="panel empty"><b>No tenés nada pendiente</b>Cuando te asignen una tarea o una pieza, aparece acá.</div>`}
  <p class="hint" style="margin-top:10px">Tildá para marcar como hecha. Si lo mandaste a revisar, cambiá el estado a "En revisión"; si está esperando aprobación del cliente, "Con el cliente".</p>`;
}
/* --- por confirmar --- */
function confirmTask(id){
  const t=byId(S.tasks,id);if(!t||!t.porConfirmar)return;const now=Date.now();
  const d={porConfirmar:false,confirmedBy:meKey(),confirmedAt:now};if(t.assignee&&!t.assignedAt)d.assignedAt=now;
  patch('tasks',id,d);
  const o=Object.assign({},t,d);if(o.assignee)queueNotifs('tasks',o,{[o.assignee]:[null]},meKey(),now);
}
function pcPanel(){
  if(!isLead())return '';
  const ts=S.tasks.filter(x=>x.porConfirmar);if(!ts.length)return '';
  const byM={};ts.forEach(x=>{(byM[x.meetingId||'_']=byM[x.meetingId||'_']||[]).push(x)});
  return `<section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Tareas de reuniones por confirmar <span class="mono muted" style="font-size:13px;font-weight:500">${ts.length}</span></h3><span class="hint">Salen de las notas de Gemini. Recién al confirmarlas le llegan a cada responsable.</span></div>
  ${Object.entries(byM).map(([mid,xs])=>{const m=byId(S.meetings,mid);return `<div class="pcm"><div class="secrow"><b>${m?esc(m.title||'Reunión'):'Sin reunión'}${m&&m.date?` <span class="hint">· ${fdate(m.date)}</span>`:''}</b><span style="display:flex;gap:6px">${m?`<button class="btn ghost" data-act="open-meeting" data-id="${m.id}">Ver reunión</button>`:''}<button class="btn" data-w data-act="confirm-meeting" data-id="${mid}">Confirmar ${xs.length>1?'las '+xs.length:'la tarea'}</button></span></div>
  <div class="mtasks">${xs.map(x=>`<div class="mtask"><div class="main" data-act="open-task" data-id="${x.id}"><div class="ttl">${esc(x.title||'Tarea')}</div></div>${av(x.assignee)}${x.due?`<span class="due">${fdate(x.due)}</span>`:'<span class="due warn">Sin fecha</span>'}<button class="btn ghost" data-w data-act="confirm-task" data-id="${x.id}">Confirmar</button></div>`).join('')}</div></div>`}).join('')}</section>`;
}
/* --- comentarios con @menciones --- */
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const firstName=p=>String(p.name||'').trim().split(/\s+/)[0]||p.id;
function mentionsIn(text){const n=norm(text);return S.team.filter(p=>{const f=norm(firstName(p));return f&&new RegExp('@'+f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![a-z0-9])').test(n)})}
function fmtComment(text){let h=esc(text);S.team.forEach(p=>{const f=firstName(p);if(!f)return;h=h.replace(new RegExp('@'+esc(f).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\wÀ-ÿ])','gi'),m=>`<b class="mn">${m}</b>`)});return h}
function commentsBlock(coll,x){
  const L=x.log||[];wantNames(L.map(e=>e.by));
  return `<div class="f"><span class="lbl">Comentarios</span><div class="log">${L.slice().reverse().map(e=>`<div class="it"><small>${fts(e.at)}${e.by?' · '+esc(whoName(e.by)):''}</small>${fmtComment(e.text)}</div>`).join('')||'<span class="hint">Sin comentarios todavía. Escribí @ y el nombre para avisarle a alguien.</span>'}</div>
  <div data-w class="cbox"><input class="in" id="log-in" placeholder="Escribí un comentario… usá @ para mencionar a alguien" autocomplete="off"><button class="btn" data-act="add-log" data-c="${coll}" data-id="${x.id}">Comentar</button><div id="mn-box" class="mnbox" hidden></div></div></div>`;
}
function addComment(coll,id,tx){
  const o=byId(S[coll],id);if(!o)return;const now=Date.now(),by=meKey();
  patch(coll,id,{log:(o.log||[]).concat([{at:now,text:tx,by}])});
  const mine=myTeam();const sent=new Set();
  mentionsIn(tx).forEach(p=>{if(mine&&mine.id===p.id)return;sent.add(p.id);create('notifs',{to:p.id,by,coll,refId:id,title:o.title||'Tarea',clientId:o.clientId||'',kind:'mencion',text:tx.slice(0,280),pieces:[],whole:false,due:'',at:now,read:false,emailed:false})});
  if(o.assignee&&!sent.has(o.assignee)&&!(mine&&mine.id===o.assignee)&&byId(S.team,o.assignee))create('notifs',{to:o.assignee,by,coll,refId:id,title:o.title||'Tarea',clientId:o.clientId||'',kind:'comentario',text:tx.slice(0,280),pieces:[],whole:false,due:'',at:now,read:false,emailed:false});
}
function mnUpdate(inp){
  const box=document.getElementById('mn-box');if(!box)return;
  const pos=inp.selectionStart||inp.value.length;const m=inp.value.slice(0,pos).match(/@([\wÀ-ÿ]*)$/);
  if(!m){box.hidden=true;return}
  const q=norm(m[1]);const hits=S.team.filter(p=>norm(p.name).startsWith(q)||norm(firstName(p)).startsWith(q)).slice(0,6);
  if(!hits.length){box.hidden=true;return}
  box.innerHTML=hits.map(p=>`<button type="button" data-act="mn-pick" data-n="${esc(firstName(p))}">${av(p.id)}<span>${esc(p.name)}</span></button>`).join('');box.hidden=false;
}
function mnPick(name){
  const inp=document.getElementById('log-in');if(!inp)return;const pos=inp.selectionStart||inp.value.length;
  const before=inp.value.slice(0,pos).replace(/@([\wÀ-ÿ]*)$/,'@'+name+' ');inp.value=before+inp.value.slice(pos);
  const c=before.length;inp.focus();try{inp.setSelectionRange(c,c)}catch(e){}
  const box=document.getElementById('mn-box');if(box)box.hidden=true;
}

/* ---------- plan mensual ---------- */
const PLP={post:'posts',historia:'historias',reel:'reels',carrusel:'carruseles',diseno:'diseños',cobertura:'coberturas'};
const planTasks=(cid,m)=>S.tasks.filter(t=>t.planId===`plan__${cid}__${m}`);
function planDraft(cid,m){const c=byId(S.clients,cid)||{};const sc=c.scope||{},as=c.assign||{};
  return{client:cid,month:m,spread:true,rows:Object.fromEntries(PIECES.map(([k])=>[k,{qty:+sc[k]||0,mode:k==='historia'?'grupo':'pieza',who:as[k]||''}]))}}
function openPlan(cid,m){S.planDraft=planDraft(cid||'',m||TODAY().slice(0,7));S.drawer={type:'plan'};S.confirm=null;render()}
function weekdays(m){const [y,mo]=m.split('-').map(Number);const out=[];const d=new Date(y,mo-1,1);const t=TODAY();
  while(d.getMonth()===mo-1){const x=iso(d);if(d.getDay()%6!==0&&x>=t)out.push(x);d.setDate(d.getDate()+1)}return out.length?out:[iso(new Date(y,mo,0))]}
function planCount(p){return PIECES.reduce((a,[k])=>{const r=p.rows[k];return a+(+r.qty>0?(r.mode==='pieza'?+r.qty:1):0)},0)}
function createPlan(p){
  const c=byId(S.clients,p.client);if(!c)return 0;const ds=weekdays(p.month);const mes=MESL[+p.month.slice(5)-1].toLowerCase();const items=[];let k=0;
  PIECES.forEach(([key,l])=>{const r=p.rows[key];const q=Math.max(0,Math.round(+r.qty||0));if(!q)return;
    if(r.mode==='pieza'){for(let i=1;i<=q;i++)items.push({id:'i'+(++k),type:key,qty:1,title:`${l} ${i}`,status:'pendiente',assignee:r.who||'',due:p.spread?ds[Math.min(ds.length-1,Math.floor((i-0.5)*ds.length/q))]:'',link:''})}
    else items.push({id:'i'+(++k),type:key,qty:q,title:`${q} ${PLP[key]}`,status:'pendiente',assignee:r.who||'',due:p.spread?ds[ds.length-1]:'',link:''})});
  if(!items.length)return 0;
  create('tasks',{title:`Plan ${mes} · ${c.name}`,desc:`Plan mensual de ${mes} según el alcance contratado.`,status:'pendiente',prio:'media',clientId:c.id,period:p.month,planId:`plan__${c.id}__${p.month}`,meetingId:'',type:'',qty:1,assignee:(c.assign||{}).ejecutiva||'',due:ds[ds.length-1],items,links:[],files:[],log:[]});
  return items.length;
}
function planForm(){
  const p=S.planDraft;const c=byId(S.clients,p.client);const ex=c?planTasks(c.id,p.month):[];const n=planCount(p);
  const tOpts=[['','Sin asignar']].concat(S.team.map(x=>[x.id,x.name]));
  return `<div class="fields2">
   <div class="f"><label for="pl-client">Cliente</label><select class="in" id="pl-client" data-pl="_|client"><option value="">Elegí un cliente</option>${S.clients.filter(x=>x.active!==false).map(x=>`<option value="${x.id}" ${x.id===p.client?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>
   <div class="f"><label for="pl-month">Mes</label><input type="month" class="in" id="pl-month" data-pl="_|month" value="${p.month}"></div></div>
  ${!c?'<p class="hint">Elegí el cliente para cargar su alcance.</p>':`
  <p class="hint" style="margin:0">Se crea una tarea de plan con el desglose del alcance contratado${c.coverNote?` (cobertura: ${esc(c.coverNote)})`:''}. Todo lo que se cargue después por encima de esto, en ${fmonth(p.month).toLowerCase()}, queda marcado como extra.</p>
  ${ex.length?`<div class="xbox"><p>Ya existe el plan de ${fmonth(p.month).toLowerCase()} para ${esc(c.name)}. Para sumar piezas abrilo y agregalas ahí; si creás otro plan, todo lo nuevo cuenta como extra.</p><div><button class="btn" data-act="plan-see" data-id="${c.id}">Ver esas tareas</button></div></div>`:''}
  <div><div class="prow" style="border-top:0"><span class="lbl">Pieza</span><span class="lbl">Cantidad</span><span class="lbl">Cómo cargarla</span><span class="lbl">Responsable</span></div>
  ${PIECES.map(([k,l])=>{const r=p.rows[k];return `<div class="prow"><b style="font-size:13px">${l}</b><input type="number" min="0" class="in" id="plq-${k}" data-pl="${k}|qty" value="${r.qty}"><select class="in" id="plm-${k}" data-pl="${k}|mode"><option value="pieza" ${r.mode==='pieza'?'selected':''}>Una línea por pieza</option><option value="grupo" ${r.mode==='grupo'?'selected':''}>Una línea con todas</option></select><select class="in" id="plw-${k}" data-pl="${k}|who">${tOpts.map(([v,nm])=>`<option value="${v}" ${r.who===v?'selected':''}>${esc(nm)}</option>`).join('')}</select></div>`}).join('')}</div>
  <div class="f"><label for="pl-spread">Fechas límite</label><select class="in" id="pl-spread" data-pl="_|spread"><option value="1" ${p.spread?'selected':''}>Repartir en los días hábiles del mes</option><option value="0" ${!p.spread?'selected':''}>Sin fecha, las pongo yo</option></select></div>
  <button class="btn pri" style="align-self:flex-start" data-act="plan-create" ${n&&S.canWrite!==false?'':'disabled'}>Crear el plan con ${n} pieza${n===1?'':'s'}</button>`}`;
}

/* ---------- writes ---------- */
const pend={},timers={},chains={};
function onWriteErr(e){
  const code=e&&e.code;
  if(code==='invalid_argument'&&S.canWrite===null){S.canWrite=false;document.body.classList.add('ro');render();toast('Tenés acceso de solo lectura en esta base.',1);return}
  if(code==='quota_exceeded'){toast('La base llegó a su límite de espacio. Borrá registros viejos para seguir cargando.',1);return}
  toast('No se pudo guardar el cambio. Revisá la conexión e intentá de nuevo.',1);
}
function chain(key,fn){chains[key]=(chains[key]||Promise.resolve()).then(fn).catch(onWriteErr);return chains[key]}
function patch(coll,id,data,delay){
  if(!db){toast('Sin conexión a la base.',1);return}
  data=track(coll,id,data);
  const o=byId(S[coll],id);if(o)Object.assign(o,data);
  const key=coll+'/'+id;pend[key]=Object.assign(pend[key]||{},data);
  clearTimeout(timers[key]);timers[key]=setTimeout(()=>flush(key),delay||0);
}
function flush(key){const data=pend[key];delete pend[key];if(!data)return;chain(key,()=>db.doc(key).update(Object.assign({},data,{updatedAt:Date.now()})))}
async function create(coll,data){
  if(!db){toast('Sin conexión a la base.',1);return null}
  const ref=db.collection(coll).doc();const body=Object.assign({createdAt:Date.now(),updatedAt:Date.now()},data);const nt=trackCreate(coll,body);
  S[coll].push(Object.assign({id:ref.id},body));
  chain(coll+'/'+ref.id,()=>ref.set(body));if(nt)queueNotifs(coll,Object.assign({id:ref.id},body),nt,meKey(),body.createdAt);return ref.id;
}
function finPatch(cid,field,key,val){
  if(!db)return;const f=finOf(cid);const nf={fee:+f.fee||0,prices:Object.assign({},f.prices||{})};
  if(field==='fee')nf.fee=+val||0;else nf.prices[key]=+val||0;
  const i=S.fin.findIndex(x=>x.id===cid);const o=Object.assign({id:cid},nf);if(i<0)S.fin.push(o);else S.fin[i]=o;
  const k='finanzas/'+cid;clearTimeout(timers[k]);timers[k]=setTimeout(()=>chain(k,()=>db.doc(k).set(Object.assign({},nf,{updatedAt:Date.now()}))),600);
}
function avCostPatch(sid,val){if(!db)return;const o={cost:+val||0};const i=S.avCostos.findIndex(x=>x.id===sid);if(i<0)S.avCostos.push(Object.assign({id:sid},o));else S.avCostos[i]=Object.assign({id:sid},o);const k='avCostos/'+sid;clearTimeout(timers[k]);timers[k]=setTimeout(()=>chain(k,()=>db.doc(k).set(Object.assign({},o,{updatedAt:Date.now()}))),500)}
function remove(coll,id){S[coll]=S[coll].filter(x=>x.id!==id);chain(coll+'/'+id,()=>db.doc(coll+'/'+id).delete())}
window.addEventListener('beforeunload',()=>Object.keys(pend).forEach(flush));

/* ---------- render ---------- */
function render(){
  SC=null;
  const ae=document.activeElement;let keep=null;
  if(ae&&ae.id&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'||ae.tagName==='SELECT')){keep={id:ae.id,v:ae.value,s:ae.selectionStart,e:ae.selectionEnd,st:ae.scrollTop}}
  renderNav();
  const m=document.getElementById('main');
  const banner=S.status==='offline'?`<div class="banner">No se pudo conectar con la base. Revisá internet y recargá la página.</div>`:(S.canWrite===false?`<div class="banner">Estás viendo la base en modo lectura. Pedile a Fabi acceso de edición para cargar cambios.</div>`:'');
  if(S.status==='live'&&S.loaded.team){const al=allowedViews();if(!al.includes(S.view))S.view=al[0]}
  m.innerHTML=banner+viewAsBanner()+({mis:vMis,inicio:vInicio,reuniones:vReuniones,tareas:vTareas,alcance:vAlcance,audiovisual:vAudiovisual,eventos:vEventos,influencers:vInfluencers,pauta:vPauta,portal:vPortal,admin:vAdmin,clientes:()=>{const c=S.mx.cli&&byId(S.clients,S.mx.cli);return c?vFicha(c):vClientes()},equipo:vEquipo}[S.view]||(AG.views[S.view])||vInicio)();
  renderDrawer();mxCardTables();
  if(keep){const el=document.getElementById(keep.id);if(el){if(el.tagName!=='SELECT')el.value=keep.v;el.focus();try{if(keep.s!=null)el.setSelectionRange(keep.s,keep.e)}catch(e){}el.scrollTop=keep.st}}
}
function renderNav(){
  const od=S.tasks.filter(t=>open(t)&&t.due&&t.due<TODAY()).length;
  const ot=S.tasks.filter(open).length;
  SC=null;const xc=S.clients.filter(c=>clientMonth(c.id,TODAY().slice(0,7)).count>0).length;
  const counts={alcance:xc?`<span class="ct bad" title="Clientes con extras este mes">${xc}</span>`:'',tareas:ot?`<span class="ct${od?' bad':''}">${od?od+' venc.':ot}</span>`:'',reuniones:'',clientes:'',equipo:'',inicio:'',audiovisual:(()=>{const mm=TODAY().slice(0,7);const n=S.clients.filter(c=>avCfg(c).on).reduce((a,c)=>a+avStats(c,mm).xdef,0);return n?`<span class="ct" title="Extras de audiovisual sin definir este mes">${n}</span>`:''})()};
  AG.counts.forEach(f=>{try{Object.assign(counts,f()||{})}catch(e){}});
  {const p=me();if(p){const ow=myWork(p.id).filter(w=>w.status!=='cliente'&&w.due&&w.due<TODAY()).length,on=myWork(p.id).length;counts.mis=on?`<span class="ct${ow?' bad':''}">${ow?ow+' venc.':on}</span>`:''}}
  const AL=S.status==='live'&&S.loaded.team?allowedViews():VIEWS.map(v=>v[0]).filter(v=>(v!=='admin'||S.isOwner)&&!AG.gated[v]);
  document.getElementById('nav').innerHTML=VIEWS.filter(v=>AL.includes(v[0])).map(([k,l,ic])=>`<button data-act="go" data-v="${k}" class="${S.view===k?'on':''}">${I[ic]}<span class="tx">${l}</span>${counts[k]||''}</button>`).join('');
  const bb=document.getElementById('bellbox');if(bb)bb.innerHTML=`<button class="bell mx-sbtn" data-act="mx-search" aria-label="Buscar (Ctrl+K)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span class="tx">Buscar</span><kbd>Ctrl K</kbd></button>`+bellHtml()+viewAsBox();
  const c=document.getElementById('conn');
  c.innerHTML=S.status==='live'?`<span class="dot ok"></span>En línea${window.BO&&BO.member?' · '+esc(BO.member.email):''}<button class="out" data-act="logout">Salir</button><br>Tema: ${mxThemeBtn()}`:S.status==='offline'?`<span class="dot bad"></span>Sin conexión a la base`:`<span class="dot"></span>Conectando…`;
}
const loading=()=>S.status==='connecting'&&!S.loaded.tasks;

/* ----- Inicio ----- */
function vInicio(){
  if(!isLead())return vInicioPersonal();
  const t=TODAY(),wk=addDays(t,7);
  const ot=S.tasks.filter(open);
  const over=ot.filter(x=>x.due&&x.due<t),tod=ot.filter(x=>x.due===t),week=ot.filter(x=>x.due&&x.due>t&&x.due<=wk),rev=ot.filter(x=>x.status==='revision');
  const d=new Date();
  const att=sortTasks(ot.filter(x=>(x.due&&x.due<=addDays(t,2))||x.prio==='alta')).slice(0,9);
  const upcoming=S.meetings.filter(m=>m.date&&m.date>=t).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))).slice(0,5);
  const noTasks=S.meetings.filter(m=>m.date&&m.date<=t&&!S.tasks.some(x=>x.meetingId===m.id)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4);
  const oi=[];ot.forEach(x=>{if(isPlan(x))x.items.forEach(i=>{if(i.status!=='hecha')oi.push({assignee:i.assignee,due:i.due})});else oi.push(x)});
  const loads=S.team.map(p=>({p,o:oi.filter(x=>x.assignee===p.id).length,b:oi.filter(x=>x.assignee===p.id&&x.due&&x.due<t).length})).sort((a,b)=>b.o-a.o);
  const unass=oi.filter(x=>!x.assignee).length;
  const max=Math.max(1,...loads.map(l=>l.o),unass);
  const kpi=(n,txt,cls,filter)=>`<button class="panel kpi ${n?cls:''}" data-act="kpi" data-k="${filter}"><span class="n">${n}</span><span class="t">${txt}</span></button>`;
  const impBox=S.realOwner&&!S.viewAs&&S.loaded.tasks&&S.loaded.clients&&!S.tasks.length&&!S.clients.length?`<section class="panel imp"><b>La base está vacía</b><span class="hint">Si estás mudando la app, subí acá el archivo de mudanza (.json) que te pasó Claude: carga clientes, planes, tareas, videos, finanzas e historial.</span><div><button class="btn pri" data-act="imp-pick">Subir archivo de mudanza</button> <span class="hint" id="imp-st"></span></div></section>`:'';
  return `${impBox}${S.me.uid&&!myTeam()&&S.loaded.team&&S.canWrite!==false?`<section class="panel" style="padding:14px 16px;margin-bottom:16px">${whoAmIBlock()}</section>`:''}<div class="head"><div class="grow"><h1>${DIAS[d.getDay()].replace(/^./,c=>c.toUpperCase())} ${d.getDate()} de ${['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][d.getMonth()]}</h1><p>${ot.length} tareas abiertas · ${S.meetings.length} reuniones registradas · ${S.clients.length} clientes</p></div>
  <div class="tools" data-w><button class="btn" data-act="new-task">${I.plus}Tarea</button><button class="btn pri" data-act="new-meeting">${I.plus}Nueva reunión</button></div></div>
  ${mxDireccion()}${mxMiDia()}${pcPanel()}<div class="lbl mx-sect">Todo el equipo</div><div class="kpis">${kpi(over.length,'Vencidas','bad','venc')}${kpi(tod.length,'Vencen hoy','warn','hoy')}${kpi(week.length,'Próximos 7 días','','sem')}${kpi(rev.length,'Esperando revisión','','rev')}</div>
  <div class="grid2">
    <div class="stack">
      <section class="panel"><div class="ph"><h3>Requieren atención</h3><span class="hint">Vencidas, próximas 48 h y prioridad alta</span></div>
      <div class="rows">${loading()?`<div class="empty">Cargando tareas…</div>`:att.length?att.map(taskRow).join(''):`<div class="empty"><b>Nada urgente</b>No hay tareas vencidas ni de prioridad alta.</div>`}</div></section>
      ${noTasks.length?`<section class="panel"><div class="ph"><h3>Reuniones sin tareas asignadas</h3><span class="hint">Cerralas con próximos pasos</span></div><div class="rows">${noTasks.map(m=>`<div class="row" data-act="open-meeting" data-id="${m.id}"><div class="main"><div class="ttl">${esc(m.title||'Reunión sin título')}</div><div class="sub">${fdate(m.date)}${m.clientId&&byId(S.clients,m.clientId)?' · '+esc(byId(S.clients,m.clientId).name):''}</div></div><span class="btn ghost">Asignar tareas →</span></div>`).join('')}</div></section>`:''}
    </div>
    <div class="stack">
      <section class="panel"><div class="ph"><h3>Próximas reuniones</h3></div><div class="rows">${upcoming.length?upcoming.map(m=>`<div class="row" data-act="open-meeting" data-id="${m.id}"><span class="due mono" style="width:78px">${m.date===t?'Hoy':fdate(m.date)}${m.time?'<br>'+esc(m.time):''}</span><div class="main"><div class="ttl">${esc(m.title||'Reunión sin título')}</div><div class="sub">${m.clientId&&byId(S.clients,m.clientId)?esc(byId(S.clients,m.clientId).name):'Interna'}</div></div></div>`).join(''):`<div class="empty">No hay reuniones agendadas.<button class="btn" data-w data-act="new-meeting">${I.plus}Agendar una</button></div>`}</div></section>
      ${eventsPanel()}
      ${alcancePanel()}
      <section class="panel"><div class="ph"><h3>Carga por persona</h3><span class="hint">Tareas y piezas abiertas</span></div><div class="load">
      ${loads.map(l=>`<div class="lrow"><span class="nm">${av(l.p.id)}${esc(l.p.name)}</span><div class="bar" title="${l.o} abiertas, ${l.b} vencidas"><i class="b" style="width:${l.b/max*100}%"></i><i style="width:${(l.o-l.b)/max*100}%"></i></div><span class="mono muted" style="text-align:right">${l.o}${l.b?` <span style="color:var(--bad)">·${l.b}</span>`:''}</span></div>`).join('')}
      ${unass?`<div class="lrow"><span class="nm">${av(null)}Sin asignar</span><div class="bar"><i style="width:${unass/max*100}%;background:var(--muted)"></i></div><span class="mono muted" style="text-align:right">${unass}</span></div>`:''}
      ${!S.team.length?`<div class="hint">Cargá a tu equipo en la sección Equipo para repartir tareas.</div>`:''}
      </div></section>
    </div>
  </div>`;
}
function usage(c,p){const b=scope().cp[c.id+'|'+p]||{};let r=0;for(const [k] of PIECES){const cap=+(c.scope||{})[k]||0;const u=b[k]?b[k].used:0;if(cap)r=Math.max(r,u/cap);else if(u)r=Math.max(r,2)}return r}
function eventsPanel(){
  const t=TODAY();const ev=S.eventos.filter(e=>e.date&&e.date>=t&&!['realizado','cerrado'].includes(e.status)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
  if(!ev.length)return'';
  return `<section class="panel"><div class="ph"><h3>Próximos eventos</h3><button class="btn ghost" data-act="go" data-v="eventos">Ver todos →</button></div><div class="rows">${ev.map(e=>{const c=evCalc(e);return `<div class="row" data-act="open-event" data-id="${e.id}"><span class="due mono" style="width:78px">${fdate(e.date)}</span><div class="main"><div class="ttl">${esc(e.name||'Evento')}</div><div class="sub">${daysTo(e.date)}</div></div>${c.pend?`<span class="xtag">${c.pend} pendientes</span>`:'<span class="tag on">Todo cotizado</span>'}</div>`}).join('')}</div></section>`;
}
function alcancePanel(){
  const p=TODAY().slice(0,7);
  const list=S.clients.filter(hasScope).map(c=>({c,m:clientMonth(c.id,p),u:usage(c,p)})).filter(x=>x.m.count||x.u>=.8).sort((a,b)=>b.m.count-a.m.count||b.u-a.u).slice(0,6);
  return `<section class="panel"><div class="ph"><h3>Alcance de ${MESL[+p.slice(5)-1].toLowerCase()}</h3><button class="btn ghost" data-act="go" data-v="alcance">Ver todo →</button></div><div class="rows">${list.length?list.map(x=>`<div class="row" data-act="go" data-v="alcance"><span class="chip" style="--h:${hue(x.c.id)}">${esc(x.c.name)}</span><div class="main"></div>${x.m.count?`<span class="xtag">${x.m.count} extra${x.m.count>1?'s':''}</span>${S.isOwner&&x.m.amount?`<span class="money muted" style="font-size:12px">${gs(x.m.amount)}</span>`:''}`:`<span class="due warn">Al ${Math.round(x.u*100)}% del alcance</span>`}</div>`).join(''):`<div class="empty" style="padding:18px">Ningún cliente cerca del límite este mes.</div>`}</div></section>`;
}
function taskRow(x){
  const di=dueInfo(x);const c=byId(S.clients,x.clientId);
  return `<div class="row" data-act="open-task" data-id="${x.id}"><span class="pri-m pri-${x.prio||'media'}" title="Prioridad ${esc(x.prio||'media')}"></span>${av(x.assignee)}<div class="main"><div class="ttl">${esc(x.title||'Tarea sin título')}</div><div class="sub">${c?esc(c.name):'Interna'}${x.meetingId&&byId(S.meetings,x.meetingId)?' · de '+esc(byId(S.meetings,x.meetingId).title||'reunión'):''}</div></div>${ptag(x)}${xt(x)}<span class="st st-${x.status||'pendiente'}">${STL[x.status||'pendiente']}</span>${di?`<span class="due ${di.cls}">${di.txt}</span>`:''}</div>`;
}

/* ----- Reuniones ----- */
function vReuniones(){
  const q=S.f.mq.toLowerCase();
  let ms=S.meetings.slice().sort((a,b)=>((b.date||'')+(b.time||'')).localeCompare((a.date||'')+(a.time||'')));
  if(S.f.mclient)ms=ms.filter(m=>m.clientId===S.f.mclient);
  if(q)ms=ms.filter(m=>(m.title||'').toLowerCase().includes(q)||(m.notes||'').toLowerCase().includes(q));
  if(!S.sel||!byId(S.meetings,S.sel))S.sel=ms[0]?ms[0].id:null;
  const list=ms.length?ms.map(m=>{
    const ts=S.tasks.filter(x=>x.meetingId===m.id),dn=ts.filter(x=>x.status==='hecha').length;const d=m.date?pd(m.date):null;
    return `<div class="mitem ${m.id===S.sel?'on':''}" data-act="sel-meeting" data-id="${m.id}"><div class="cal">${d?`<small>${MESES[d.getMonth()]}</small><b>${d.getDate()}</b>`:'<small>—</small><b>?</b>'}</div><div class="main"><div class="ttl" style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.title||'Reunión sin título')}</div><div class="hint" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${byId(S.clients,m.clientId)?esc(byId(S.clients,m.clientId).name):'Interna'}${m.time?' · '+esc(m.time):''}</div><div class="prog">${ts.length?`<div class="bar"><i style="width:${dn/ts.length*100}%"></i></div>${dn}/${ts.length} tareas`:'<span style="color:var(--warn)">Sin tareas</span>'}</div></div></div>`}).join('')
   :`<div class="empty">${loading()?'Cargando…':`<b>Sin reuniones</b>Registrá la primera reunión y asigná las tareas que salen de ahí.`}</div>`;
  return `<div class="head"><div class="grow"><h1>Reuniones</h1><p>Cada reunión deja su minuta, sus links y las tareas con responsable y fecha.</p></div>
  <div class="tools"><input class="in" id="mq" data-f="mq" placeholder="Buscar en reuniones" value="${esc(S.f.mq)}" style="width:190px"><select class="in" id="mclient" data-f="mclient"><option value="">Todos los clientes</option>${S.clients.map(c=>`<option value="${c.id}" ${S.f.mclient===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select><button class="btn pri" data-w data-act="new-meeting">${I.plus}Nueva reunión</button></div></div>
  <div class="split"><section class="panel mlist">${list}</section><section class="panel">${S.sel?meetingDetail(byId(S.meetings,S.sel)):`<div class="empty" style="padding:60px 20px">Elegí una reunión de la lista o creá una nueva.</div>`}</section></div>`;
}
function meetingDetail(m){
  const ro=S.canWrite===false?'disabled':'';
  const ts=sortTasks(S.tasks.filter(x=>x.meetingId===m.id));
  const att=m.attendees||[];
  const sg=S.sugg&&S.sugg.meetingId===m.id?S.sugg:null;
  return `<div class="mdet">
    <div class="secrow" style="align-items:flex-start"><input class="ttl-in" id="m-title" data-bind="meetings|${m.id}|title" value="${esc(m.title||'')}" placeholder="Título de la reunión" ${ro} style="flex:1;min-width:200px">
    ${S.confirm==='m:'+m.id?`<div class="confirm">¿Borrar esta reunión? Sus tareas se conservan.<button class="btn danger" data-act="del-meeting" data-id="${m.id}">Borrar</button><button class="btn" data-act="cancel-confirm">Cancelar</button></div>`:`<button class="btn ghost" data-w data-act="ask-del" data-k="m:${m.id}">Borrar</button>`}</div>
    <div class="fields">
      <div class="f"><label for="m-client">Cliente</label><select class="in" id="m-client" data-bind="meetings|${m.id}|clientId" ${ro}><option value="">Interna (sin cliente)</option>${S.clients.map(c=>`<option value="${c.id}" ${m.clientId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="f"><label for="m-date">Fecha</label><input type="date" class="in" id="m-date" data-bind="meetings|${m.id}|date" value="${esc(m.date||'')}" ${ro}></div>
      <div class="f"><label for="m-time">Hora</label><input type="time" class="in" id="m-time" data-bind="meetings|${m.id}|time" value="${esc(m.time||'')}" ${ro}></div>
    </div>
    <div class="f"><span class="lbl">Participantes del equipo</span><div class="pick">${S.team.length?S.team.map(p=>`<button data-act="toggle-att" data-id="${m.id}" data-p="${p.id}" class="${att.includes(p.id)?'on':''}" ${ro}>${av(p.id)}${esc(p.name)}</button>`).join(''):'<span class="hint">Todavía no cargaste a tu equipo.</span>'}</div></div>
    <div class="f"><label for="m-notes">Minuta y acuerdos</label><textarea class="in" id="m-notes" rows="7" data-bind="meetings|${m.id}|notes" data-delay="900" placeholder="Qué se habló, qué se decidió, qué pidió el cliente…" ${ro}>${esc(m.notes||'')}</textarea></div>
    <div class="f"><span class="lbl">Archivos y links</span>${linksBlock('meetings',m)}</div>
    <div class="f">
      <div class="secrow"><span class="sec-h">Tareas que salen de esta reunión <span class="mono muted" style="font-size:13px;font-weight:500">${ts.length}</span></span>${ts.some(x=>x.porConfirmar)?`<button class="btn pri" data-w data-act="confirm-meeting" data-id="${m.id}">Confirmar ${ts.filter(x=>x.porConfirmar).length} por confirmar</button>`:''}
      ${sample?`<button class="btn" data-w data-act="suggest" data-id="${m.id}" ${sg&&sg.loading?'disabled':''}>${I.spark}${sg&&sg.loading?'Leyendo la minuta…':'Sugerir tareas desde la minuta'}</button>`:''}</div>
      ${sg?suggBlock(sg):''}
      ${ts.length?`<div class="mtasks">${ts.map(x=>{const di=dueInfo(x);return `<div class="mtask ${x.status==='hecha'?'done':''}"><button class="ck ${x.status==='hecha'?'on':''}" data-act="toggle-done" data-id="${x.id}" aria-label="Marcar como hecha" ${ro}>${x.status==='hecha'?I.check:''}</button><span class="pri-m pri-${x.prio||'media'}"></span><div class="main" data-act="open-task" data-id="${x.id}"><div class="ttl">${esc(x.title||'Tarea sin título')}</div></div>${ptag(x)}${xt(x)}${x.porConfirmar?`<button class="btn ghost" data-w data-act="confirm-task" data-id="${x.id}">Confirmar</button>`:''}${av(x.assignee)}<span class="st st-${x.status||'pendiente'}">${STL[x.status||'pendiente']}</span>${di?`<span class="due ${di.cls}">${di.txt}</span>`:''}</div>`}).join('')}</div>`:''}
      <div class="qa" data-w>
        <input class="in" id="qa-title" placeholder="Nueva tarea… (Enter para agregar)" data-qa="${m.id}">
        <select class="in" id="qa-type" aria-label="Tipo de pieza"><option value="">Tipo de pieza</option>${PIECES.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select>
        <select class="in" id="qa-who" aria-label="Responsable"><option value="">${m.clientId?'Responsable (auto)':'Responsable'}</option>${S.team.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
        <input type="date" class="in" id="qa-due" aria-label="Fecha límite">
        <select class="in" id="qa-prio" aria-label="Prioridad">${PRIO.map(([k,l])=>`<option value="${k}" ${k==='media'?'selected':''}>${l}</option>`).join('')}</select>
        <button class="btn pri" data-act="qa-add" data-id="${m.id}">${I.plus}Agregar</button>
      </div>
    </div>
  </div>`;
}
function suggBlock(sg){
  if(sg.loading)return `<div class="sugg"><span class="hint">Analizando la minuta para proponer tareas con responsable y fecha…</span></div>`;
  if(sg.error)return `<div class="sugg"><span style="color:var(--bad)">${esc(sg.error)}</span><div><button class="btn" data-act="sugg-close">Cerrar</button></div></div>`;
  if(!sg.items.length)return `<div class="sugg"><span class="hint">No encontré tareas accionables en la minuta. Sumá más detalle sobre qué hay que hacer y quién lo hace.</span><div><button class="btn" data-act="sugg-close">Cerrar</button></div></div>`;
  return `<div class="sugg"><div class="secrow"><b>Tareas sugeridas</b><span class="hint">Revisalas antes de crearlas</span></div>
  ${sg.items.map((s,i)=>`<div class="srow"><button class="ck ${s.sel?'on':''}" data-act="sugg-toggle" data-i="${i}" aria-label="Incluir">${s.sel?I.check:''}</button>
  <input class="in t" id="sg-t-${i}" data-sg="${i}|titulo" value="${esc(s.titulo)}">
  <select class="in" id="sg-y-${i}" data-sg="${i}|tipo"><option value="">Sin tipo</option>${PIECES.map(([k,l])=>`<option value="${k}" ${s.tipo===k?'selected':''}>${l}${s.tipo===k&&s.qty>1?' ×'+s.qty:''}</option>`).join('')}</select>
  <select class="in" id="sg-r-${i}" data-sg="${i}|resp"><option value="">Responsable</option>${S.team.map(p=>`<option value="${p.id}" ${s.resp===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
  <input type="date" class="in" id="sg-v-${i}" data-sg="${i}|vence" value="${esc(s.vence||'')}">
  <select class="in" id="sg-p-${i}" data-sg="${i}|prio">${PRIO.map(([k,l])=>`<option value="${k}" ${s.prio===k?'selected':''}>${l}</option>`).join('')}</select></div>`).join('')}
  <div class="tools"><button class="btn pri" data-act="sugg-create">Crear ${sg.items.filter(s=>s.sel).length} tareas</button><button class="btn ghost" data-act="sugg-close">Descartar</button></div></div>`;
}
function linksBlock(coll,o){
  const ls=o.links||[],fs=o.files||[];const ro=S.canWrite===false;
  return `<div class="links">${ls.map((l,i)=>`<div class="link">${I.link}<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label||l.url)}</a><span class="kind">${linkKind(l.url)}</span>${ro?'':`<button class="x" data-act="del-link" data-c="${coll}" data-id="${o.id}" data-i="${i}" aria-label="Quitar link">×</button>`}</div>`).join('')}
  ${fs.map((f,i)=>`<div class="link">${I.note}<a href="#" data-act="open-file" data-p="${esc(f.id)}">${esc(f.name)}</a><span class="kind">archivo</span>${ro?'':`<button class="x" data-act="del-file" data-c="${coll}" data-id="${o.id}" data-i="${i}" aria-label="Quitar archivo">×</button>`}</div>`).join('')}
  ${!ls.length&&!fs.length?'<span class="hint">Sin links todavía. Pegá el link de Drive, Canva o la carpeta del cliente.</span>':''}
  <div class="addlink" data-w><input class="in" id="ln-l-${coll}" placeholder="Nombre (ej. Brief)"><input class="in" id="ln-u-${coll}" placeholder="https://drive.google.com/…"><button class="btn" data-act="add-link" data-c="${coll}" data-id="${o.id}">Agregar link</button>${assets?`<button class="btn ghost" data-act="pick-file" data-c="${coll}" data-id="${o.id}">Subir archivo</button>`:''}</div></div>`;
}

/* ----- Tareas ----- */
function filtered(){
  const q=S.f.q.toLowerCase();
  return S.tasks.filter(x=>(!S.f.who||(S.f.who==='_none'?!x.assignee:mine(x,S.f.who)))&&(!S.f.client||(S.f.client==='_int'?!x.clientId:x.clientId===S.f.client))&&(!S.f.prio||x.prio===S.f.prio)&&(!q||(x.title||'').toLowerCase().includes(q)||(x.desc||'').toLowerCase().includes(q))&&dueF(x));
}
function dueF(x){const d=S.f.due;if(!d)return true;const t=TODAY();if(d==='rev')return x.status==='revision';if(!open(x)||!x.due)return false;if(d==='venc')return x.due<t;if(d==='hoy')return x.due===t;if(d==='sem')return x.due>t&&x.due<=addDays(t,7);return true}
const DUEL={venc:'Vencidas',hoy:'Vencen hoy',sem:'Próximos 7 días',rev:'Esperando revisión'};
function vTareas(){
  const ts=filtered();
  const tools=`<div class="tools">
    <input class="in" id="tq" data-f="q" placeholder="Buscar tarea" value="${esc(S.f.q)}" style="width:160px">
    <select class="in" id="fwho" data-f="who"><option value="">Todo el equipo</option>${S.team.map(p=>`<option value="${p.id}" ${S.f.who===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}<option value="_none" ${S.f.who==='_none'?'selected':''}>Sin asignar</option></select>
    <select class="in" id="fcl" data-f="client"><option value="">Todos los clientes</option>${S.clients.map(c=>`<option value="${c.id}" ${S.f.client===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}<option value="_int" ${S.f.client==='_int'?'selected':''}>Internas</option></select>
    <select class="in" id="fpr" data-f="prio"><option value="">Toda prioridad</option>${PRIO.map(([k,l])=>`<option value="${k}" ${S.f.prio===k?'selected':''}>${l}</option>`).join('')}</select>
    <div class="seg"><button class="${S.f.mode==='tablero'?'on':''}" data-act="mode" data-m="tablero">Tablero</button><button class="${S.f.mode==='lista'?'on':''}" data-act="mode" data-m="lista">Lista</button></div>
    <button class="btn" data-w data-act="plan-open">Plan mensual</button><button class="btn pri" data-w data-act="new-task">${I.plus}Tarea</button></div>`;
  let body;
  if(loading())body=`<div class="panel empty">Cargando tareas…</div>`;
  else if(!S.tasks.length)body=`<div class="panel empty"><b>Todavía no hay tareas</b>Creálas desde una reunión para que queden vinculadas, o cargá una suelta.<button class="btn pri" data-w data-act="new-task">${I.plus}Crear tarea</button></div>`;
  else if(S.f.mode==='tablero'){
    body=`<div class="board">${STATUS.map(([k,l])=>{const col=sortTasks(ts.filter(x=>(x.status||'pendiente')===k));return `<div class="col" data-drop="${k}"><h4><span class="st st-${k}">${l}</span><span class="mono">${col.length}</span></h4>${col.map(card).join('')||`<div class="hint" style="padding:6px 2px">Sin tareas</div>`}</div>`}).join('')}</div>`;
  }else{
    const list=sortTasks(ts);
    body=mxBulkBar(list)+`<section class="panel tlist"><div class="hdr"><span style="flex:1">Tarea</span><span class="cell hide">Cliente</span><span class="cell" style="width:100px">Estado</span><span class="cell" style="width:120px">Vence</span></div><div class="rows">${list.map(x=>{const di=dueInfo(x);return `<div class="row${S.mx.selT[x.id]?' mx-on':''}" data-act="open-task" data-id="${x.id}"><button class="mx-ck${S.mx.selT[x.id]?' on':''}" data-w data-act="mx-sel" data-id="${x.id}" aria-label="Seleccionar" aria-pressed="${!!S.mx.selT[x.id]}">${S.mx.selT[x.id]?I.check:''}</button><span class="pri-m pri-${x.prio||'media'}"></span>${av(x.assignee)}<div class="main"><div class="ttl">${esc(x.title||'Tarea sin título')} ${ptag(x)} ${xt(x)}</div>${x.meetingId&&byId(S.meetings,x.meetingId)?`<div class="sub">De: ${esc(byId(S.meetings,x.meetingId).title||'reunión')}</div>`:''}</div><span class="cell hide">${cchip(x.clientId)||'<span class="hint">Interna</span>'}</span><span class="cell" style="width:100px"><span class="st st-${x.status||'pendiente'}">${STL[x.status||'pendiente']}</span></span><span class="cell" style="width:120px">${di?`<span class="due ${di.cls}">${di.txt}</span>`:'<span class="hint">—</span>'}</span></div>`}).join('')||'<div class="empty">Ninguna tarea coincide con los filtros.</div>'}</div></section>`;
  }
  const od=ts.filter(x=>open(x)&&x.due&&x.due<TODAY()).length;
  return `<div class="head"><div class="grow"><h1>Tareas</h1><p>${ts.filter(open).length} abiertas${od?` · <span style="color:var(--bad)">${od} vencidas</span>`:''}${S.f.due?` · <span class="chip" style="--h:340">${DUEL[S.f.due]}</span>`:''}${S.f.who||S.f.client||S.f.prio||S.f.q||S.f.due?` · <button class="btn ghost" style="padding:2px 6px" data-act="clear-f">Quitar filtros</button>`:''}</p></div>${tools}</div>${body}`;
}
function card(x){
  const di=dueInfo(x);const nl=(x.links||[]).length+(x.files||[]).length;
  return `<div class="card" draggable="${S.canWrite!==false}" data-drag="${x.id}" data-act="open-task" data-id="${x.id}"><div class="ttl">${esc(x.title||'Tarea sin título')}</div>
  <div class="meta">${cchip(x.clientId)}${ptag(x)}${xt(x)}${nl?`<span class="ic">${I.link}${nl}</span>`:''}</div>
  ${isPlan(x)?(()=>{const p=planProg(x);const my=S.f.who&&S.f.who!=='_none'?x.items.filter(i=>i.assignee===S.f.who&&i.status!=='hecha').length:0;return `<div class="pgr"><div class="bar"><i style="width:${p.t?p.d/p.t*100:0}%"></i></div>${my?`<span class="hint" style="white-space:nowrap">${my} tuya${my>1?'s':''}</span>`:''}</div>`})():''}
  <div class="meta"><span class="pri-m pri-${x.prio||'media'}" title="Prioridad ${esc(x.prio||'media')}"></span>${di?`<span class="due ${di.cls}">${di.txt}</span>`:'<span class="hint">Sin fecha</span>'}<span class="sp"></span>${av(x.assignee)}</div></div>`;
}

/* ----- Alcance ----- */
function meter(used,cap){
  if(!cap&&!used)return '<span class="na">—</span>';
  const over=used>cap,cls=over?'over':(cap&&used>=cap*.8?'warn':'');
  return `<div class="meter"><span class="v ${cls}">${used}<span class="muted">/${cap}</span>${over?` <span style="font-size:11px">+${used-cap}</span>`:''}</span><div class="bar"><i class="${cls}" style="width:${cap?Math.min(100,used/cap*100):100}%"></i></div></div>`;
}
function vAlcance(){
  const p=S.month,own=S.isOwner;const sc=scope();
  const withS=S.clients.filter(hasScope).sort((a,b)=>(a.group||a.name).localeCompare(b.group||b.name)||a.name.localeCompare(b.name));
  const noS=S.clients.filter(c=>!hasScope(c)&&c.active!==false);
  let tc=0,ta=0,tcl=0;
  const rows=withS.map(c=>{
    const bk=sc.cp[c.id+'|'+p]||{};const m=clientMonth(c.id,p);tc+=m.count;ta+=m.amount;if(m.count)tcl++;
    const on=S.xopen===c.id;
    const head=`<tr class="cl ${on?'on':''}" data-act="xopen" data-id="${c.id}"><td class="nm">${esc(c.name)}${c.group?`<span class="sub">${esc(c.group)}</span>`:''}</td>${PIECES.map(([k])=>`<td>${meter(bk[k]?bk[k].used:0,+(c.scope||{})[k]||0)}</td>`).join('')}<td>${m.count?`<span class="xtag">${m.count} extra${m.count>1?'s':''}</span>`:m.items.length?'<span class="xtag bon">Bonificado</span>':'<span class="na">—</span>'}</td>${own?`<td class="money">${m.amount?gs(m.amount):'<span class="na">—</span>'}</td>`:''}<td>${planTasks(c.id,p).length?`<button class="btn ghost" data-act="open-task" data-id="${planTasks(c.id,p)[0].id}" style="padding:3px 8px">✓ ${(()=>{const pt=planTasks(c.id,p);const it=pt.flatMap(t=>t.items||[]);return it.length?it.filter(i=>i.status==='hecha').length+'/'+it.length+' piezas':pt.length+' tareas'})()}</button>`:`<button class="btn" data-w data-act="plan-open" data-id="${c.id}" data-m="${p}" style="padding:3px 8px">Generar plan</button>`}</td></tr>`;
    if(!on)return head;
    const fee=finOf(c.id).fee;
    const det=`<tr class="xrow"><td colspan="${PIECES.length+3+(own?1:0)}"><div style="display:flex;flex-direction:column;gap:8px;padding-top:10px">
     <div class="secrow"><span class="hint">${c.coverNote?'Cobertura: '+esc(c.coverNote)+' · ':''}Correcciones incluidas: ${typeof c.corr==='number'?c.corr:'a definir'}${own&&fee?' · Fee '+gs(fee):''}</span><button class="btn ghost" data-act="open-client" data-id="${c.id}">Editar alcance y precios →</button></div>
     ${m.items.length?`<div class="xitems">${m.items.map(u=>{const e=sc.task[u.uid];const sid=u.uid.replace(/[^a-zA-Z0-9_-]/g,'_');const dec=u.item?`data-itemf="${u.task.id}|${u.item.id}|extraDecision"`:`data-bind="tasks|${u.task.id}|extraDecision"`;return `<div class="xitem"><div class="main" data-act="open-task" data-id="${u.task.id}">${esc(u.title||'Pieza')}${u.item?`<span class="hint" style="display:block;font-weight:400">en ${esc(u.task.title||'plan')}</span>`:''}</div><span class="ptag">${PL[u.type]||''}</span><span class="hint">${e.extra?`+${e.extra} fuera de alcance`:''}${e.corr?`${e.extra?' · ':''}+${e.corr} corrección`:''}</span>${av(u.assignee)}<span class="st st-${u.status||'pendiente'}">${STL[u.status||'pendiente']}</span><select class="in" id="xd-${sid}" ${dec} aria-label="Decisión" ${S.canWrite===false?'disabled':''}><option value="cobrar" ${u.extraDecision!=='bonificado'?'selected':''}>Cobrar</option><option value="bonificado" ${u.extraDecision==='bonificado'?'selected':''}>Bonificar</option></select>${own?`<span class="money" style="min-width:110px;text-align:right">${extraAmount(u)?gs(extraAmount(u)):'<span class="hint">sin precio</span>'}</span>`:''}</div>`}).join('')}</div>`:'<span class="hint">Sin extras este mes.</span>'}
    </div></td></tr>`;
    return head+det;
  }).join('');
  const untyped=S.tasks.filter(t=>t.clientId&&!t.type&&periodOf(t)===p).length;
  return `<div class="head"><div class="grow"><h1>Alcance</h1><p>${tcl?`${tcl} cliente${tcl>1?'s':''} con extras · ${tc} pieza${tc>1?'s':''} a cobrar${own&&ta?` · <b class="money">${gs(ta)}</b>`:''}`:'Ningún cliente pasó su alcance en este mes.'}</p></div>
   <div class="tools">${(()=>{const miss=withS.filter(c=>c.active!==false&&!planTasks(c.id,p).length).length;return miss?(S.confirm==='plans'?`<div class="confirm">¿Crear los planes de ${miss} clientes?<button class="btn danger" data-act="plan-all">Crear</button><button class="btn" data-act="cancel-confirm">Cancelar</button></div>`:`<button class="btn" data-w data-act="ask-del" data-k="plans">Generar planes faltantes (${miss})</button>`):''})()}<div class="month"><button class="btn ghost" data-act="month" data-n="-1" aria-label="Mes anterior">‹</button><b>${fmonth(p)}</b><button class="btn ghost" data-act="month" data-n="1" aria-label="Mes siguiente">›</button></div></div></div>
  ${withS.length?`<section class="panel scope"><table><thead><tr><th>Cliente</th>${PIECES.map(([,l])=>`<th>${l.replace(' inst./comercial','s')}</th>`).join('')}<th>Extras</th>${own?'<th>A cobrar</th>':''}<th>Plan</th></tr></thead><tbody>${rows}</tbody></table></section>`:`<div class="panel empty">${loading()?'Cargando…':'<b>Ningún cliente tiene alcance cargado</b>Abrí un cliente y completá cuántas piezas incluye por mes.'}</div>`}
  <p class="hint" style="margin-top:12px">Cuenta cada tarea con tipo de pieza, en el mes que consume, en orden de carga. Lo que pasa el límite queda como extra; podés bonificarlo.${untyped?` <b style="color:var(--warn)">${untyped} tarea${untyped>1?'s':''} de clientes este mes no tienen tipo de pieza y no cuentan.</b>`:''}</p>
  ${noS.length?`<p class="hint">Sin alcance definido: ${noS.map(c=>`<button class="btn ghost" style="padding:1px 6px" data-act="open-client" data-id="${c.id}">${esc(c.name)}</button>`).join(' ')}</p>`:''}`;
}
