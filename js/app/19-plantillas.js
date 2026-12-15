/* Base · 19-plantillas — Plantillas de tareas y tareas que se repiten solas.
   Plantillas: colección `plantillas` {nombre, pasos:[{titulo, quien, dias, prio}]}. quien = rol de la cuenta (ejecutiva, post, reel, pauta) o id de persona.
   Repetidas: colección `recurrentes` {titulo, clientId, quien, frec:'semanal'|'mensual', dia (0-6 o 1-28), activo, desde}.
   Las tareas repetidas se crean con id fijo (rec_<id>_<fecha>), así nunca se duplican aunque dos personas abran Base a la vez. */
'use strict';
AG.colls.push('plantillas','recurrentes');S.plantillas=[];S.recurrentes=[];
S.pl={sel:null,apl:null,cli:'',fecha:'',del:null};
const PL_QUIEN=[['','Sin asignar'],['ejecutiva','Ejecutiva/o de la cuenta'],['post','Diseño de la cuenta'],['reel','Reels de la cuenta'],['pauta','Pauta de la cuenta']];
const PL_DEF=[
  {nombre:'Alta de cliente nuevo',pasos:[['Pedir accesos a redes y Meta Business','ejecutiva',0],['Pedir logos, manual y tipografías','ejecutiva',0],['Reunión de arranque','ejecutiva',3],['Completar ficha de marca','pauta',5],['Armar primer plan de contenidos','ejecutiva',7],['Crear acceso al portal','ejecutiva',7]]},
  {nombre:'Cierre de mes',pasos:[['Enviar reporte mensual al cliente','ejecutiva',0],['Revisar alcance y extras del mes','ejecutiva',0],['Planificar contenidos del mes siguiente','ejecutiva',2],['Revisar presupuesto de pauta del mes siguiente','pauta',2]]},
  {nombre:'Lanzamiento de campaña',pasos:[['Brief y objetivos con el cliente','ejecutiva',0],['Piezas de la campaña','post',4],['Reel de la campaña','reel',5],['Aprobación del cliente','ejecutiva',6],['Armar campaña en Meta','pauta',7],['Informe de resultados','pauta',21]]}];
const DIAS_L=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const plQuien=(q,cid)=>{if(!q)return '';if(byId(S.team,q))return q;const a=((byId(S.clients,cid)||{}).assign)||{};return a[q]||''};
const plQuienL=q=>byId(S.team,q)?byId(S.team,q).name:(PL_QUIEN.find(x=>x[0]===q)||['',''])[1]||'Sin asignar';
function vPlantillas(){
  const sel=S.pl.sel&&byId(S.plantillas,S.pl.sel);
  const R=S.recurrentes.slice().sort((a,b)=>(a.titulo||'').localeCompare(b.titulo||''));
  const qOpts=cur=>PL_QUIEN.concat(S.team.map(p=>[p.id,p.name])).map(([v,l])=>`<option value="${v}" ${cur===v?'selected':''}>${esc(l)}</option>`).join('');
  return `<div class="head"><div class="grow"><h1>Plantillas y tareas repetidas</h1><p>Armá una vez la lista de tareas de un proceso y aplicala a cualquier cliente. Las tareas repetidas se crean solas cada semana o cada mes.</p></div></div>
   <div class="grid2"><div class="stack">
    <section class="panel"><div class="ph"><h3>Plantillas</h3><div class="tools">${S.plantillas.length?'':`<button class="btn" data-w data-act="pl-def">Cargar 3 de ejemplo</button>`}<button class="btn pri" data-w data-act="pl-new">${I.plus}Plantilla</button></div></div>
     <div class="rows">${S.plantillas.map(p=>`<div class="row ${S.pl.sel===p.id?'on':''}" data-act="pl-open" data-id="${p.id}"><div class="main"><div class="ttl">${esc(p.nombre||'Plantilla sin nombre')}</div><div class="sub">${(p.pasos||[]).length} tareas</div></div><button class="btn" data-w data-act="pl-apl" data-id="${p.id}">Aplicar</button></div>`).join('')||'<div class="hint" style="padding:0 16px 14px">Todavía no hay plantillas.</div>'}</div></section>
    ${S.pl.apl?plAplicar(byId(S.plantillas,S.pl.apl)):''}
    ${sel?plEditor(sel,qOpts):''}
   </div><div class="stack">
    <section class="panel"><div class="ph"><h3>Tareas que se repiten</h3><button class="btn pri" data-w data-act="rc-new">${I.plus}Repetida</button></div>
     <div class="rows">${R.map(r=>{const k=`recurrentes|${r.id}|`;return `<div class="ag-rc ${r.activo===false?'off':''}"><input class="in" data-bind="${k}titulo" value="${esc(r.titulo)}" placeholder="Ej.: Reporte semanal de pauta" aria-label="Título">
      <select class="in" data-bind="${k}clientId" aria-label="Cliente"><option value="">Interna</option>${S.clients.filter(c=>c.active!==false).map(c=>`<option value="${c.id}" ${r.clientId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>
      <select class="in" data-bind="${k}quien" aria-label="Responsable">${qOpts(r.quien||'')}</select>
      <select class="in" data-rc="${r.id}|frec" aria-label="Cada cuánto"><option value="semanal" ${r.frec!=='mensual'?'selected':''}>Cada semana</option><option value="mensual" ${r.frec==='mensual'?'selected':''}>Cada mes</option></select>
      <select class="in" data-rc="${r.id}|dia" aria-label="Qué día">${r.frec==='mensual'?Array.from({length:28},(_,i)=>`<option value="${i+1}" ${+r.dia===i+1?'selected':''}>el día ${i+1}</option>`).join(''):[1,2,3,4,5,6,0].map(d=>`<option value="${d}" ${+r.dia===d?'selected':''}>los ${DIAS_L[d]}</option>`).join('')}</select>
      <div class="ag-rcb"><label class="ag-chk"><input type="checkbox" data-rc="${r.id}|activo" ${r.activo!==false?'checked':''}><span>Activa</span></label><button class="btn ghost danger" data-act="rc-del" data-id="${r.id}">${S.pl.del===r.id?'¿Borrar?':'Borrar'}</button></div></div>`}).join('')||'<div class="hint" style="padding:0 16px 14px">Ej.: “Reporte semanal” todos los lunes para cada cliente con pauta.</div>'}</div>
     <div class="hint" style="padding:0 16px 14px">Se crean una semana antes de la fecha. Si se borra una, no vuelve a aparecer.</div></section>
   </div></div>`;
}
function plEditor(p,qOpts){
  const ps=p.pasos||[];
  return `<section class="panel"><div class="ph"><h3>Editar plantilla</h3><button class="btn ghost" data-act="pl-open" data-id="">${I.close}</button></div><div class="ag-form">
   <div class="f"><label for="pl-n">Nombre</label><input class="in" id="pl-n" data-bind="plantillas|${p.id}|nombre" value="${esc(p.nombre)}"></div>
   <div class="ag-pasos">${ps.map((x,i)=>`<div class="ag-paso"><input class="in" data-pp="${p.id}|${i}|titulo" value="${esc(x.titulo)}" placeholder="Tarea" aria-label="Tarea ${i+1}"><select class="in" data-pp="${p.id}|${i}|quien" aria-label="Quién">${qOpts(x.quien||'')}</select><label class="hint">día <input class="in" type="number" min="0" max="90" style="width:64px" data-pp="${p.id}|${i}|dias" value="${+x.dias||0}"></label><button class="btn ghost" data-act="pl-paso-del" data-id="${p.id}" data-i="${i}" aria-label="Quitar">${I.close}</button></div>`).join('')}</div>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="pl-paso" data-id="${p.id}">${I.plus}Tarea</button><span style="flex:1"></span><button class="btn ghost danger" data-act="pl-del" data-id="${p.id}">${S.pl.del===p.id?'¿Borrar plantilla?':'Borrar plantilla'}</button></div>
   <div class="hint">"Día" es cuántos días después de la fecha de inicio vence cada tarea.</div></div></section>`;
}
function plAplicar(p){
  if(!p)return '';
  return `<section class="panel"><div class="ph"><h3>Aplicar “${esc(p.nombre||'plantilla')}”</h3><button class="btn ghost" data-act="pl-apl" data-id="">${I.close}</button></div><div class="ag-form">
   <div class="fields2"><div class="f"><label for="pl-cli">Cliente</label><select class="in" id="pl-cli" data-plui="cli"><option value="">Interna (Collab)</option>${S.clients.filter(c=>c.active!==false).map(c=>`<option value="${c.id}" ${S.pl.cli===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
    <div class="f"><label for="pl-f">Fecha de inicio</label><input class="in" type="date" id="pl-f" data-plui="fecha" value="${esc(S.pl.fecha||TODAY())}"></div></div>
   <div class="rows">${(p.pasos||[]).map(x=>`<div class="row"><div class="main"><div class="ttl">${esc(x.titulo||'Tarea')}</div><div class="sub">${esc(byId(S.team,plQuien(x.quien,S.pl.cli))?byId(S.team,plQuien(x.quien,S.pl.cli)).name:plQuienL(x.quien))}</div></div><span class="due">${fdate(addDays(S.pl.fecha||TODAY(),+x.dias||0))}</span></div>`).join('')}</div>
   <button class="btn pri" data-w data-act="pl-crear" data-id="${p.id}">Crear ${(p.pasos||[]).length} tareas</button></div></section>`;
}
async function plCrear(id){
  const p=byId(S.plantillas,id);if(!p)return;const cid=S.pl.cli,f0=S.pl.fecha||TODAY();let n=0;
  for(const x of p.pasos||[]){if(!(x.titulo||'').trim())continue;await create('tasks',{title:x.titulo.trim(),status:'pendiente',prio:x.prio||'media',assignee:plQuien(x.quien,cid),clientId:cid,due:addDays(f0,+x.dias||0),desc:'',links:[],files:[],log:[],plantilla:p.nombre||''});n++}
  S.pl.apl=null;toast(`${n} tareas creadas${cid?' para '+((byId(S.clients,cid)||{}).name||''):''}`);render();
}
function plPasos(id,fn){const p=byId(S.plantillas,id);if(!p)return;patch('plantillas',id,{pasos:fn((p.pasos||[]).map(x=>Object.assign({},x)))});render()}
// Generador de tareas repetidas (idempotente: id fijo por fecha)
let rcCorrido='';
function rcFechas(r,hasta){
  const out=[];let d=r.desde&&r.desde>TODAY()?r.desde:TODAY();
  for(;d<=hasta;d=addDays(d,1)){const x=pd(d);if(r.frec==='mensual'?x.getDate()===(+r.dia||1):x.getDay()===(r.dia==null||r.dia===''?1:+r.dia))out.push(d)}return out;
}
function rcGenerar(){
  if(!db||!isLead()||S.canWrite===false||!S.loaded.tasks||!('recurrentes' in S.loaded))return;const hoy=TODAY();if(rcCorrido===hoy+S.recurrentes.length)return;rcCorrido=hoy+S.recurrentes.length;
  const hasta=addDays(hoy,7);
  S.recurrentes.filter(r=>r.activo!==false&&(r.titulo||'').trim()).forEach(r=>{
    const hechas=r.hechas||{};
    rcFechas(r,hasta).forEach(d=>{const tid=`rec_${r.id}_${d}`;if(hechas[d]||byId(S.tasks,tid))return;
      const body={title:r.titulo.trim(),status:'pendiente',prio:'media',assignee:plQuien(r.quien,r.clientId),clientId:r.clientId||'',due:d,desc:'',links:[],files:[],log:[],recurrente:r.id,createdAt:Date.now(),updatedAt:Date.now()};
      S.tasks.push(Object.assign({id:tid},body));chain('tasks/'+tid,()=>db.doc('tasks/'+tid).set(body));
      hechas[d]=1;
    });
    const keep=Object.fromEntries(Object.entries(hechas).filter(([d])=>d>=addDays(hoy,-40)));
    if(JSON.stringify(keep)!==JSON.stringify(r.hechas||{}))patch('recurrentes',r.id,{hechas:keep},2000);
  });
}
AG.views.plantillas=vPlantillas;
AG.acts.push((a,el)=>{
  const id=el.dataset.id;
  switch(a){
    case 'pl-def':PL_DEF.forEach(p=>create('plantillas',{nombre:p.nombre,pasos:p.pasos.map(([titulo,quien,dias])=>({titulo,quien,dias}))}));setTimeout(render,50);return true;
    case 'pl-new':create('plantillas',{nombre:'',pasos:[{titulo:'',quien:'ejecutiva',dias:0}]}).then(nid=>{S.pl.sel=nid;S.pl.apl=null;render();setTimeout(()=>{const e=document.getElementById('pl-n');e&&e.focus()},60)});return true;
    case 'pl-open':S.pl.sel=id||null;S.pl.apl=null;S.pl.del=null;render();return true;
    case 'pl-apl':S.pl.apl=id||null;S.pl.sel=null;render();return true;
    case 'pl-crear':plCrear(id);return true;
    case 'pl-paso':plPasos(id,ps=>ps.concat([{titulo:'',quien:'ejecutiva',dias:ps.length?+ps[ps.length-1].dias||0:0}]));return true;
    case 'pl-paso-del':plPasos(id,ps=>ps.filter((_,i)=>i!==+el.dataset.i));return true;
    case 'pl-del':if(S.pl.del!==id){S.pl.del=id;render();return true}S.pl.del=null;S.pl.sel=null;remove('plantillas',id);render();return true;
    case 'rc-new':create('recurrentes',{titulo:'',clientId:'',quien:'ejecutiva',frec:'semanal',dia:1,activo:true,desde:TODAY(),hechas:{}}).then(()=>render());return true;
    case 'rc-del':if(S.pl.del!==id){S.pl.del=id;render();return true}S.pl.del=null;remove('recurrentes',id);render();return true;
  }
  return false;
});
AG.changes.push(el=>{
  const d=el.dataset;
  if(d.plui){S.pl[d.plui]=el.value;render();return true}
  if(d.pp){const [id,i,f]=d.pp.split('|');plPasos(id,ps=>{ps[+i][f]=f==='dias'?Math.max(0,Math.round(+el.value||0)):el.value;return ps});return true}
  if(d.rc){const [id,f]=d.rc.split('|');const v=f==='activo'?el.checked:f==='dia'?+el.value:el.value;const x={[f]:v};if(f==='frec')x.dia=v==='mensual'?1:1;if(f==='activo'&&v)x.desde=TODAY();patch('recurrentes',id,x);render();return true}
  return false;
});
document.addEventListener('input',e=>{const d=e.target.dataset;if(d&&d.pp&&e.target.tagName==='INPUT'&&e.target.type!=='number'){const [id,i,f]=d.pp.split('|');const p=byId(S.plantillas,id);if(!p)return;const ps=(p.pasos||[]).map(x=>Object.assign({},x));ps[+i][f]=e.target.value;patch('plantillas',id,{pasos:ps},600)}});
// corre después de cada render (barato: sale enseguida si ya corrió hoy)
{const r0=render;render=function(){r0();try{rcGenerar()}catch(e){console.error(e)}}}
