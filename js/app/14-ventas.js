/* Base · 14-ventas — Ventas (CRM): prospectos por etapa, próximo paso, presupuesto y alta del cliente.
   Los prospectos viven en la colección `ventas` (sin montos). El valor estimado por mes se guarda aparte,
   en la colección privada `finanzas` (id vta_<prospecto>), así solo Dirección ve plata. */
'use strict';
AG.colls.push('ventas');S.ventas=[];
S.vt={sel:null,q:'',lost:false,del:null};
const VT_ET=[['nuevo','Nuevo'],['contacto','Contactado'],['reunion','Reunión'],['propuesta','Propuesta enviada'],['ganado','Ganado'],['perdido','Perdido']];
const VT_EL=Object.fromEntries(VT_ET);
const VT_PROB={nuevo:10,contacto:20,reunion:40,propuesta:60,ganado:100,perdido:0};
const VT_ORI=[['','Sin dato'],['referido','Referido'],['instagram','Instagram'],['facebook','Facebook'],['web','Página web'],['whatsapp','WhatsApp'],['evento','Evento'],['linkedin','LinkedIn'],['otro','Otro']];
const vtVal=id=>+((byId(S.fin,'vta_'+id)||{}).monto)||0;
const vtOpen=v=>!['ganado','perdido'].includes(v.etapa||'nuevo');
function vtLog(v,txt){return (v.log||[]).concat([{at:Date.now(),by:meKey(),t:txt}]).slice(-60)}
function vtStats(){
  const t=TODAY(),m=t.slice(0,7);const L=S.ventas;
  const ab=L.filter(vtOpen);const prox=ab.filter(v=>v.prox&&v.prox<=t);
  const cerr=L.filter(v=>['ganado','perdido'].includes(v.etapa)&&(v.cerrado||'').slice(0,7)>=shiftM(m,-5));
  const gan=cerr.filter(v=>v.etapa==='ganado');
  return{ab,prox,ganMes:L.filter(v=>v.etapa==='ganado'&&(v.cerrado||'').slice(0,7)===m),tasa:cerr.length?Math.round(gan.length/cerr.length*100):null,
    pond:ab.reduce((a,v)=>a+vtVal(v.id)*VT_PROB[v.etapa||'nuevo']/100,0),total:ab.reduce((a,v)=>a+vtVal(v.id),0)};
}
function vVentas(){
  const own=S.isOwner,t=TODAY(),st=vtStats();
  const sel=S.vt.sel&&byId(S.ventas,S.vt.sel);
  const q=norm(S.vt.q||'');
  const L=S.ventas.filter(v=>!q||norm([v.name,v.contacto,v.servicios].join(' ')).includes(q));
  const kp=(n,txt,cls)=>`<div class="panel kpi ${cls||''}"><span class="n">${n}</span><span class="t">${txt}</span></div>`;
  const cols=VT_ET.filter(([k])=>k!=='perdido'||S.vt.lost);
  const card=v=>{const p=v.resp&&byId(S.team,v.resp);const late=v.prox&&v.prox<t&&vtOpen(v);const val=own?vtVal(v.id):0;
    return `<div class="card ${S.vt.sel===v.id?'sel':''}" data-act="vt-open" data-id="${v.id}"><div class="ttl">${esc(v.name||'Prospecto sin nombre')}</div>
      ${v.servicios?`<div class="hint" style="font-size:12.5px">${esc(v.servicios)}</div>`:''}
      <div class="meta">${p?`<span class="av" style="--h:${hue(p.id)}" title="${esc(p.name)}">${esc(initials(p.name))}</span>`:''}${v.prox&&vtOpen(v)?`<span class="due ${late?'bad':v.prox===t?'warn':''}">${late?'Atrasado · ':''}${fdate(v.prox)}</span>`:''}<span style="flex:1"></span>${val?`<span class="mono" style="font-size:12px">${gsF(val)}</span>`:''}</div></div>`};
  const board=`<div class="board ag-board" style="grid-template-columns:repeat(${cols.length},minmax(210px,1fr))">${cols.map(([k,l])=>{const c=L.filter(v=>(v.etapa||'nuevo')===k).sort((a,b)=>(a.prox||'9').localeCompare(b.prox||'9'));
    const sum=own?c.reduce((a,v)=>a+vtVal(v.id),0):0;
    return `<div class="col"><h4><span class="st ag-et-${k}">${l}</span><span class="mono">${c.length}</span>${sum?`<span class="mono" style="margin-left:auto;font-size:11.5px">${gsF(sum)}</span>`:''}</h4>${c.map(card).join('')||'<div class="hint" style="padding:6px 2px">Vacío</div>'}${k==='nuevo'?`<button class="btn ghost" data-w data-act="vt-new" style="justify-content:flex-start">${I.plus}Prospecto</button>`:''}</div>`}).join('')}</div>`;
  return `<div class="head"><div class="grow"><h1>Ventas</h1><p>Prospectos desde el primer contacto hasta que firman. Cuando ganás uno, se crea el cliente en un toque.</p></div>
    <div class="tools"><input class="in" id="vt-q" placeholder="Buscar prospecto" value="${esc(S.vt.q)}" style="max-width:200px"><button class="btn" data-act="vt-lost">${S.vt.lost?'Ocultar perdidos':'Ver perdidos'}</button><button class="btn pri" data-w data-act="vt-new">${I.plus}Nuevo prospecto</button></div></div>
    <div class="kpis">${kp(st.ab.length,'Prospectos abiertos')}${kp(st.prox.length,'Próximo paso para hoy o atrasado',st.prox.length?'warn':'')}${kp(st.ganMes.length,'Ganados este mes')}${kp(st.tasa==null?'—':st.tasa+'%','Tasa de cierre (6 meses)')}</div>
    ${own&&st.total?`<div class="panel ag-note">Si se cierran todos los abiertos suman <b class="mono">${gs(st.total)}</b> por mes. Según la etapa de cada uno, lo esperable es <b class="mono">${gs(st.pond)}</b> por mes.</div>`:''}
    ${sel?`<div class="grid2 ag-split"><div>${board}</div>${vtDetalle(sel)}</div>`:board}`;
}
function vtDetalle(v){
  const own=S.isOwner,b=`ventas|${v.id}|`,ro=S.canWrite===false?'disabled':'';
  const ppts=own&&typeof pptList==='function'?pptList():[];
  const cl=v.clientId&&byId(S.clients,v.clientId);
  const opt=(arr,cur)=>arr.map(([k,l])=>`<option value="${k}" ${String(cur||'')===k?'selected':''}>${esc(l)}</option>`).join('');
  return `<section class="panel ag-det"><div class="ph"><h3>${esc(v.name||'Prospecto')}</h3><button class="btn ghost" data-act="vt-open" data-id="" aria-label="Cerrar">${I.close}</button></div>
   <div class="ag-form">
    <div class="f"><label for="vt-n">Empresa o marca</label><input class="in" id="vt-n" data-bind="${b}name" value="${esc(v.name)}" ${ro}></div>
    <div class="fields2"><div class="f"><label for="vt-et">Etapa</label><select class="in" id="vt-et" data-vt="${v.id}|etapa" ${ro}>${opt(VT_ET,v.etapa||'nuevo')}</select></div>
     <div class="f"><label for="vt-r">Responsable</label><select class="in" id="vt-r" data-bind="${b}resp" ${ro}><option value="">Sin asignar</option>${S.team.map(p=>`<option value="${p.id}" ${v.resp===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></div></div>
    <div class="fields2"><div class="f"><label for="vt-c">Contacto</label><input class="in" id="vt-c" data-bind="${b}contacto" value="${esc(v.contacto)}" placeholder="Nombre y cargo" ${ro}></div>
     <div class="f"><label for="vt-t">Teléfono o WhatsApp</label><input class="in" id="vt-t" type="tel" data-bind="${b}tel" value="${esc(v.tel)}" ${ro}></div></div>
    <div class="fields2"><div class="f"><label for="vt-e">Mail</label><input class="in" id="vt-e" type="email" data-bind="${b}email" value="${esc(v.email)}" ${ro}></div>
     <div class="f"><label for="vt-o">Cómo llegó</label><select class="in" id="vt-o" data-bind="${b}origen" ${ro}>${opt(VT_ORI,v.origen)}</select></div></div>
    <div class="f"><label for="vt-s">Qué servicios le interesan</label><input class="in" id="vt-s" data-bind="${b}servicios" value="${esc(v.servicios)}" placeholder="Ej.: redes + pauta + 1 rodaje" ${ro}></div>
    ${own?`<div class="f"><label for="vt-v">Valor estimado por mes (Gs.) · solo lo ve Dirección</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="vt-v" data-fd="vta_${v.id}|monto|gs" value="${gsF(vtVal(v.id))}" ${ro}></span></div>`:''}
    <div class="fields2"><div class="f"><label for="vt-p">Próximo paso (fecha)</label><input class="in" type="date" id="vt-p" data-bind="${b}prox" value="${esc(v.prox||'')}" ${ro}></div>
     <div class="f"><label for="vt-pn">Qué hay que hacer</label><input class="in" id="vt-pn" data-bind="${b}proxNota" value="${esc(v.proxNota)}" placeholder="Ej.: mandar propuesta" ${ro}></div></div>
    ${own?`<div class="f"><label for="vt-ppt">Presupuesto</label><select class="in" id="vt-ppt" data-bind="${b}pptId" ${ro}><option value="">Sin presupuesto</option>${ppts.map(p=>`<option value="${p.id}" ${v.pptId===p.id?'selected':''}>N.º ${String(p.num||'').padStart(3,'0')} · ${esc(p.cliente||p.titulo||'')} · ${fdate(p.fecha)}</option>`).join('')}</select></div>`:''}
    ${v.etapa==='perdido'?`<div class="f"><label for="vt-m">Por qué se perdió</label><input class="in" id="vt-m" data-bind="${b}motivo" value="${esc(v.motivo)}" placeholder="Precio, eligió otra agencia, no respondió…" ${ro}></div>`:''}
    <div class="f"><label for="vt-no">Notas</label><textarea class="in" id="vt-no" rows="3" data-bind="${b}notas" ${ro}>${esc(v.notas||'')}</textarea></div>
    ${v.etapa==='ganado'?(cl?`<div class="al ok"><b>✓</b><div><div class="ttl">Ya es cliente</div><button class="btn" data-act="mx-cli" data-id="${cl.id}">Ver ficha de ${esc(cl.name)}</button></div></div>`
      :`<div class="al"><b>★</b><div><div class="ttl">¡Ganado! Creá el cliente</div><div class="hint">Se crea con el nombre, el contacto y el mail. Después completás el alcance.</div><button class="btn pri" data-w data-act="vt-cliente" data-id="${v.id}" style="margin-top:8px">Crear cliente</button></div></div>`):''}
    <div class="ag-log"><span class="lbl">Historial</span>${(v.log||[]).slice().reverse().slice(0,8).map(x=>`<div class="hint">${fdate(new Date(x.at).toISOString().slice(0,10))} · ${esc(x.t)}</div>`).join('')||'<div class="hint">Sin movimientos</div>'}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost danger" data-w data-act="vt-del" data-id="${v.id}">${S.vt.del===v.id?'¿Borrar prospecto?':'Borrar'}</button></div>
   </div></section>`;
}
async function vtNew(){
  const id=await create('ventas',{name:'',etapa:'nuevo',resp:(myTeam()||{}).id||'',prox:TODAY(),log:[{at:Date.now(),by:meKey(),t:'Creó el prospecto'}]});
  if(!id)return;S.vt.sel=id;render();setTimeout(()=>{const e=document.getElementById('vt-n');e&&e.focus()},60);
}
async function vtCliente(id){
  const v=byId(S.ventas,id);if(!v||v.clientId)return;
  const cid=await create('clients',{name:v.name||'Cliente nuevo',contact:v.contacto||'',email:v.email||'',service:v.servicios||'',active:true,contractStart:TODAY(),scope:{},fromVenta:id});
  if(!cid)return;
  if(S.isOwner&&vtVal(id))fdPatch(cid,Object.assign({},finOf(cid),{fee:vtVal(id)}),0);
  patch('ventas',id,{clientId:cid,log:vtLog(v,'Creó el cliente')});
  S.clients.sort((a,b)=>(a.name||'').localeCompare(b.name||''));
  toast('Cliente creado. Completá el alcance en su ficha.');render();
}
AG.views.ventas=vVentas;
AG.acts.push((a,el)=>{
  const id=el.dataset.id;
  switch(a){
    case 'vt-new':vtNew();return true;
    case 'vt-open':S.vt.sel=id||null;S.vt.del=null;render();return true;
    case 'vt-lost':S.vt.lost=!S.vt.lost;render();return true;
    case 'vt-cliente':vtCliente(id);return true;
    case 'vt-del':if(S.vt.del!==id){S.vt.del=id;render();return true}S.vt.del=null;S.vt.sel=null;remove('ventas',id);if(byId(S.fin,'vta_'+id))fdDel('vta_'+id);toast('Prospecto borrado');render();return true;
  }
  return false;
});
AG.changes.push(el=>{
  if(!el.dataset.vt)return false;
  const [id,f]=el.dataset.vt.split('|');const v=byId(S.ventas,id);if(!v)return true;
  const d={[f]:el.value};
  if(f==='etapa'){d.log=vtLog(v,'Pasó a '+VT_EL[el.value]);if(['ganado','perdido'].includes(el.value))d.cerrado=TODAY();else d.cerrado=''}
  patch('ventas',id,d);render();return true;
});
document.addEventListener('input',e=>{if(e.target.id==='vt-q'){S.vt.q=e.target.value;render()}});
AG.counts.push(()=>{const n=S.ventas.filter(v=>vtOpen(v)&&v.prox&&v.prox<=TODAY()).length;return{ventas:n?`<span class="ct warn">${n}</span>`:''}});
AG.alerts.push(({t,lead})=>{
  if(!lead)return [];const L=S.ventas.filter(v=>vtOpen(v)&&v.prox&&v.prox<t);
  return L.length?[{id:'vt-'+L.map(v=>v.id).join('').slice(-20),l:'warn',g:'Ventas',t:`${L.length} prospecto${L.length>1?'s':''} con el próximo paso atrasado`,d:L.slice(0,4).map(v=>esc(v.name||'Sin nombre')).join(', ')+'.',go:'ventas'}]:[];
});
