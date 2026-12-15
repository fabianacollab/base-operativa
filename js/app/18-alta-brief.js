/* Base · 18-alta-brief — Alta de clientes (lista de pasos en la ficha) y briefs que se convierten en tareas.
   Alta: campo alta {paso:true} en el doc del cliente. Se muestra hasta completar todos los pasos.
   Briefs: colección `briefs` {clientId, titulo, tipo, objetivo, publico, mensaje, entregables, fecha, referencias, estado, taskId}. */
'use strict';
AG.colls.push('briefs');S.briefs=[];
S.br={sel:null,del:null};
const ALTA=[['contrato','Contrato firmado y fechas cargadas'],['accesos','Accesos a redes y Meta Business'],['marca','Logos, manual y tipografías en Drive'],['ficha','Ficha de marca completa (Pauta)'],['alcance','Alcance del mes cargado'],['equipo','Equipo de la cuenta asignado'],['arranque','Reunión de arranque hecha'],['portal','Acceso al portal creado'],['plan','Primer plan de contenidos armado']];
const BR_TIPO=[['contenido','Contenido para redes'],['campana','Campaña de pauta'],['video','Video / rodaje'],['evento','Evento / activación'],['diseno','Diseño (institucional, impresos)'],['otro','Otro']];
const BR_EST=[['nuevo','Nuevo'],['en_curso','En curso'],['hecho','Hecho']];
function altaAuto(c){ // pasos que Base puede marcar solo
  const a={};if(c.contractStart)a.contrato=true;const sc=c.scope||{};if(Object.values(sc).some(v=>+v>0))a.alcance=true;
  const asg=c.assign||{};if(asg.ejecutiva||asg.post)a.equipo=true;
  if(S.meetings.some(m=>m.clientId===c.id&&m.date&&m.date<=TODAY()))a.arranque=true;
  if(S.tasks.some(t=>t.clientId===c.id&&isPlan(t)))a.plan=true;
  if(S.po&&S.po.state==='ok'&&(S.po.accesos||[]).some(x=>x.client_id===c.id))a.portal=true;
  return a;
}
const altaEstado=c=>{const au=altaAuto(c),m=c.alta||{};const ok=ALTA.filter(([k])=>m[k]===true||(m[k]!==false&&au[k]));return{ok,au,m,n:ok.length,total:ALTA.length}};
const altaPend=c=>c.active!==false&&!c.altaLista&&c.createdAt&&Date.now()-c.createdAt<120*864e5&&altaEstado(c).n<ALTA.length;
AG.fichaTop.push((c,sec)=>{
  if(c.altaLista||!(c.createdAt&&Date.now()-c.createdAt<120*864e5))return '';const e=altaEstado(c);
  return `<section class="panel ag-alta"><div class="ph"><h3>Alta del cliente <span class="mono muted" style="font-size:13px;font-weight:500">${e.n}/${e.total}</span></h3><button class="btn ghost" data-act="alta-ok" data-id="${c.id}">${e.n===e.total?'Listo, ocultar':'Ocultar'}</button></div>
   <div class="ag-altabar"><i style="width:${e.n/e.total*100}%"></i></div>
   <div class="ag-altal">${ALTA.map(([k,l])=>{const on=e.ok.some(x=>x[0]===k);return `<label class="ag-chk ${on?'on':''}"><input type="checkbox" data-alta="${c.id}|${k}" ${on?'checked':''}><span>${l}</span>${e.au[k]&&e.m[k]!==false?'<small class="hint">automático</small>':''}</label>`}).join('')}</div></section>`;
});
AG.ficha.push((c,sec)=>{
  const L=S.briefs.filter(b=>b.clientId===c.id).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));const sel=S.br.sel&&byId(S.briefs,S.br.sel);
  if(sel&&sel.clientId===c.id)return sec('Brief',brEditor(sel));
  return sec(`Briefs <span class="mono muted" style="font-size:13px;font-weight:500">${L.length||''}</span>`,`<div class="rows">${L.slice(0,6).map(b=>`<div class="row" data-act="br-open" data-id="${b.id}"><div class="main"><div class="ttl">${esc(b.titulo||'Brief sin título')}</div><div class="sub">${esc((BR_TIPO.find(x=>x[0]===b.tipo)||['',''])[1])}${b.fecha?' · para el '+fdate(b.fecha):''}</div></div><span class="st ${b.estado==='hecho'?'st-hecha':b.estado==='en_curso'?'st-en_curso':'st-pendiente'}">${(BR_EST.find(x=>x[0]===(b.estado||'nuevo'))||[])[1]}</span></div>`).join('')||'<div class="hint" style="padding:0 16px 12px">Cuando el cliente pida algo nuevo, cargalo como brief: queda todo en un lugar y se convierte en tarea.</div>'}</div>
   <div style="padding:0 16px 14px"><button class="btn" data-w data-act="br-new" data-id="${c.id}">${I.plus}Nuevo brief</button></div>`);
});
function brEditor(b){
  const k=`briefs|${b.id}|`,ro=S.canWrite===false?'disabled':'';
  const ta=(f,l,ph)=>`<div class="f"><label for="br-${f}">${l}</label><textarea class="in" rows="2" id="br-${f}" data-bind="${k}${f}" placeholder="${ph||''}" ${ro}>${esc(b[f]||'')}</textarea></div>`;
  const t=b.taskId&&byId(S.tasks,b.taskId);
  return `<div class="ag-form">
   <div class="f"><label for="br-titulo">Qué pidió</label><input class="in" id="br-titulo" data-bind="${k}titulo" value="${esc(b.titulo)}" placeholder="Ej.: campaña Día de la Madre" ${ro}></div>
   <div class="fields2"><div class="f"><label for="br-tipo">Tipo</label><select class="in" id="br-tipo" data-bind="${k}tipo" ${ro}>${BR_TIPO.map(([v,l])=>`<option value="${v}" ${b.tipo===v?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="f"><label for="br-fecha">Para cuándo</label><input class="in" type="date" id="br-fecha" data-bind="${k}fecha" value="${esc(b.fecha||'')}" ${ro}></div></div>
   ${ta('objetivo','Objetivo','Qué tiene que lograr: vender, dar a conocer, conseguir mensajes…')}
   ${ta('publico','A quién le hablamos','Edad, zona, intereses')}
   ${ta('mensaje','Mensaje principal y tono','Qué tiene que quedar claro')}
   ${ta('entregables','Qué hay que entregar','Ej.: 3 posts, 1 reel, 5 historias')}
   ${ta('referencias','Referencias y links','Ejemplos que le gustan, Drive con material')}
   <div class="f"><label for="br-est">Estado</label><select class="in" id="br-est" data-bind="${k}estado" ${ro}>${BR_EST.map(([v,l])=>`<option value="${v}" ${(b.estado||'nuevo')===v?'selected':''}>${l}</option>`).join('')}</select></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap">${t?`<button class="btn" data-act="open-task" data-id="${t.id}">Ver la tarea</button>`:`<button class="btn pri" data-w data-act="br-tarea" data-id="${b.id}">Crear tarea con este brief</button>`}<button class="btn ghost" data-act="br-open" data-id="">Volver</button><span style="flex:1"></span><button class="btn ghost danger" data-w data-act="br-del" data-id="${b.id}">${S.br.del===b.id?'¿Borrar brief?':'Borrar'}</button></div></div>`;
}
async function brTarea(id){
  const b=byId(S.briefs,id);if(!b)return;
  const desc=[['Objetivo',b.objetivo],['Público',b.publico],['Mensaje y tono',b.mensaje],['Entregables',b.entregables],['Referencias',b.referencias]].filter(x=>x[1]).map(([l,v])=>l+': '+v).join('\n\n');
  const asg=(byId(S.clients,b.clientId)||{}).assign||{};
  const tid=await create('tasks',{title:b.titulo||'Brief',desc,status:'pendiente',prio:'media',assignee:asg.ejecutiva||'',clientId:b.clientId,due:b.fecha||'',links:[],files:[],briefId:id});
  if(!tid)return;patch('briefs',id,{taskId:tid,estado:'en_curso'});toast('Tarea creada desde el brief');render();
}
AG.acts.push((a,el)=>{
  const id=el.dataset.id;
  switch(a){
    case 'alta-ok':patch('clients',id,{altaLista:true});render();return true;
    case 'br-new':create('briefs',{clientId:id,titulo:'',tipo:'contenido',estado:'nuevo',by:meKey()}).then(nid=>{if(nid){S.br.sel=nid;render();setTimeout(()=>{const e=document.getElementById('br-titulo');e&&e.focus()},60)}});return true;
    case 'br-open':S.br.sel=id||null;S.br.del=null;render();return true;
    case 'br-tarea':brTarea(id);return true;
    case 'br-del':if(S.br.del!==id){S.br.del=id;render();return true}S.br.del=null;S.br.sel=null;remove('briefs',id);render();return true;
  }
  return false;
});
AG.changes.push(el=>{if(!el.dataset.alta)return false;const [cid,k]=el.dataset.alta.split('|');const c=byId(S.clients,cid);if(!c)return true;
  patch('clients',cid,{alta:Object.assign({},c.alta||{},{[k]:el.checked})});render();return true});
AG.alerts.push(({lead})=>{
  if(!lead)return [];const L=S.clients.filter(altaPend).filter(c=>c.createdAt<Date.now()-7*864e5);
  return L.length?[{id:'alta-'+L.map(c=>c.id+altaEstado(c).n).join('').slice(-24),l:'warn',g:'Clientes',t:`${L.length} cliente${L.length>1?'s':''} nuevo${L.length>1?'s':''} con el alta sin terminar`,d:L.slice(0,3).map(c=>`${esc(c.name)} (${altaEstado(c).n}/${ALTA.length})`).join(', '),go:'clientes'}]:[];
});
