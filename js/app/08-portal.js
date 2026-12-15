/* Base · 08-portal — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ----- Portal de clientes: accesos con contraseña, permisos y mensaje al cliente ----- */
S.po={state:'idle',accesos:[],notas:[],dir:false,err:'',nueva:null,del:null,busy:false};
const PO_PERM=[['montos','Ver montos invertidos'],['campanas','Ver campañas'],['ventas','Ver ventas']];
const poUrl=()=>new URL('portal.html',location.href).href.split('?')[0];
async function poLoad(){
  if(!window.BO||!BO.portal){S.po.state='missing';return}
  S.po.state='loading';
  try{const r=await BO.portal('admin_lista');Object.assign(S.po,{accesos:r.accesos||[],notas:r.notas||[],ia:r.ia||null,dir:!!r.dir,state:'ok',err:''})}
  catch(e){S.po.state=e.code==='missing'||/portal_accesos|does not exist|schema cache/i.test(e.message||'')?'missing':'error';S.po.err=(e&&e.message)||''}
  if(S.view==='portal')render();
}
function poMsg(n){const a=n.acceso;return `Hola ${a.nombre.split(' ')[0]}! Ya podés ver tu panel de publicidad en tiempo real:\n${poUrl()}\n\nMail: ${a.email}\nContraseña: ${n.clave}\n\nAdentro la podés cambiar desde tu inicial, arriba a la derecha. Cualquier duda nos escribís. Equipo Collab`}
function vPortal(){
  if(S.po.state==='idle')setTimeout(poLoad,0);
  const head=`<div class="head"><div class="grow"><h1>Portal de clientes</h1><p>Dale acceso a tus clientes para que vean su panel de publicidad con mail y contraseña. Cada cliente ve solo lo suyo y no puede cambiar nada.</p></div><div class="tools"><a class="btn" style="text-decoration:none;color:inherit" href="portal.html?demo" target="_blank" rel="noopener">Ver ejemplo del panel</a></div></div>`;
  if(S.po.state==='idle'||S.po.state==='loading')return head+'<div class="panel empty">Cargando…</div>';
  if(S.po.state==='missing')return head+`<div class="pz-demo" role="note"><b>Falta instalar.</b><span>Para crear accesos hay que instalar el portal en Supabase (unos 10 minutos). Las instrucciones están en la carpeta supabase/portal del repositorio. Mientras tanto podés ver cómo queda con "Ver ejemplo del panel".</span></div>`;
  if(S.po.state==='error')return head+`<div class="pz-demo" role="note"><b>No se pudo cargar.</b><span>${esc(S.po.err)}</span></div>`;
  const cls=S.clients.filter(c=>c.active!==false).sort((a,b)=>a.name.localeCompare(b.name));
  const ago=t=>t?pzAgo(t):'todavía no entró';
  const n=S.po.nueva;
  const crear=S.po.dir?`<section class="panel pz-sec" aria-labelledby="po-t1"><div class="ph"><h3 id="po-t1" class="sec-h">Dar acceso a un cliente</h3><span class="hint">La contraseña la genera Base y se muestra una sola vez</span></div>
   ${n?`<div class="po-ok" role="status"><b>Listo: ${esc(n.acceso.nombre)} (${esc(n.acceso.cliente)}) ya puede entrar.</b>
     <span>Enlace: <code>${esc(poUrl())}</code></span><span>Mail: <code>${esc(n.acceso.email)}</code> &nbsp; Contraseña: <code>${esc(n.clave)}</code></span>
     <span class="hint">Copiá el mensaje y mandáselo por WhatsApp. Cuando cierres este aviso la contraseña ya no se puede volver a ver (sí generar una nueva).</span>
     <div class="row"><button class="btn pri" data-act="po-copiar">Copiar mensaje para WhatsApp</button><button class="btn" data-act="po-cerrar">Listo, cerrar</button></div></div>`:''}
   <div class="po-new"><div class="f"><label for="po-cli">Cliente</label><select class="in" id="po-cli"><option value="">Elegí un cliente…</option>${cls.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
    <div class="f"><label for="po-nom">Nombre de la persona</label><input class="in" id="po-nom" placeholder="Ej. Laura Benítez" autocomplete="off"></div>
    <div class="f"><label for="po-em">Mail</label><input class="in" id="po-em" type="email" placeholder="laura@cafeaurora.com" autocomplete="off"></div>
    <button class="btn pri" data-act="po-crear" ${S.po.busy?'disabled':''}>${I.plus}Crear acceso</button></div>
   <div class="po-perms"><span class="hint">Qué puede ver:</span>${PO_PERM.map(([k,l])=>`<label><input type="checkbox" id="po-p-${k}" checked> ${l}</label>`).join('')}</div></section>`:'';
  const lista=S.po.dir?`<section class="panel pz-sec" aria-labelledby="po-t2"><div class="ph"><h3 id="po-t2" class="sec-h">Accesos</h3><span class="hint">${S.po.accesos.filter(a=>a.activo).length} activos</span></div>
   ${S.po.accesos.length?`<div class="tbl"><table class="po-t"><thead><tr><th>Persona</th><th>Cliente</th><th>Qué puede ver</th><th>Último ingreso</th><th>Estado</th><th></th></tr></thead><tbody>
   ${S.po.accesos.map(a=>{const pm=Object.assign({montos:true,campanas:true,ventas:true},a.permisos||{});const bl=a.bloqueado_hasta&&new Date(a.bloqueado_hasta)>new Date();
     return `<tr class="${a.activo?'':'off'}"><td class="cn">${esc(a.nombre)}<div class="hint">${esc(a.email)}</div></td><td>${esc(a.cliente)}</td>
     <td>${PO_PERM.map(([k,l])=>`<label class="po-chk"><input type="checkbox" data-act="po-perm" data-id="${a.id}" data-k="${k}" ${pm[k]?'checked':''}> ${l.replace('Ver ','')}</label>`).join('<br>')}</td>
     <td><span class="hint">${ago(a.ultimo_ingreso)}</span></td>
     <td><span class="pz-s ${!a.activo?'warn':bl?'bad':'ok'}">${!a.activo?'En pausa':bl?'Bloqueado 15 min':'Activo'}</span></td>
     <td style="white-space:nowrap"><button class="btn" data-act="po-ver" data-id="${a.id}">Ver como cliente</button> <button class="btn" data-act="po-clave" data-id="${a.id}">Nueva contraseña</button> <button class="btn" data-act="po-pausa" data-id="${a.id}">${a.activo?'Pausar':'Activar'}</button> <button class="btn ghost danger" data-act="po-borrar" data-id="${a.id}">${S.po.del===a.id?'¿Seguro? Quitar':'Quitar'}</button></td></tr>`}).join('')}
   </tbody></table></div>`:'<div class="empty">Todavía no diste acceso a ningún cliente</div>'}
   <p class="hint" style="padding:0 16px 14px;margin:0">"Pausar" lo saca al instante aunque tenga la sesión abierta. "Nueva contraseña" sirve si se la olvidó: la anterior deja de funcionar. Tras 5 contraseñas mal puestas se bloquea 15 minutos.</p></section>`:'';
  const ids=new Set([...S.po.accesos.map(a=>a.client_id),...((S.pz&&S.pz.cuentas)||[]).map(c=>c.client_id),...S.po.notas.map(x=>x.client_id)]);
  const conNota=cls.filter(c=>ids.has(c.id));
  const notas=`<section class="panel pz-sec" aria-labelledby="po-t3"><div class="ph"><h3 id="po-t3" class="sec-h">Mensaje del equipo para cada cliente</h3><span class="hint">Aparece en su panel como "Resumen de tu equipo"</span></div>
   ${conNota.length?conNota.map(c=>{const x=S.po.notas.find(z=>z.client_id===c.id)||{};return `<div class="po-nota"><div class="cn"><b>${esc(c.name)}</b>${x.actualizado?`<div class="hint">${esc(x.autor||'')} · ${pzAgo(x.actualizado)}</div>`:'<div class="hint">Sin mensaje</div>'}</div><textarea class="in" id="po-n-${c.id}" maxlength="1500" placeholder="Ej. Muy buena semana: bajó el costo por mensaje. Le pasamos más presupuesto a Desayunos.">${esc(x.texto||'')}</textarea><button class="btn" data-act="po-nota" data-id="${c.id}">Guardar</button></div>`}).join(''):'<div class="empty">Aparecen acá los clientes con acceso o con cuenta de Meta conectada</div>'}</section>`;
  if(S.pz&&S.pz.state==='idle')setTimeout(pzLoad,0);
  const ia=S.po.ia?`<section class="panel pz-sec" aria-labelledby="po-t4"><div class="ph"><h3 id="po-t4" class="sec-h">Lo que preguntan a Collab IA</h3><span class="hint">Últimas 30 preguntas de tus clientes</span></div>
   ${S.po.ia.length?S.po.ia.map(q=>{const ac=S.po.accesos.find(x=>x.id===q.acceso_id);const cl=S.clients.find(c=>c.id===q.client_id);return `<div class="po-nota"><div class="cn"><b>${esc(cl?cl.name:(ac&&ac.cliente)||'')}</b><div class="hint">${esc(ac?ac.nombre:'')} · ${pzAgo(q.creado)}</div></div><div><b>${esc(q.pregunta)}</b><div class="hint" style="white-space:pre-line;margin-top:4px">${esc(q.respuesta||'')}</div></div><span></span></div>`}).join(''):'<div class="empty">Todavía nadie le preguntó nada a Collab IA</div>'}</section>`:'';
  return head+crear+lista+notas+ia;
}
async function poAct(a,id,el){
  const v=x=>{const e=document.getElementById(x);return e?e.value.trim():''};
  const ac=S.po.accesos.find(x=>x.id===id);
  try{
    if(a==='po-cerrar'){S.po.nueva=null;render();return}
    if(a==='po-copiar'){await navigator.clipboard.writeText(poMsg(S.po.nueva));toast('Mensaje copiado');return}
    if(a==='po-ver'){window.open('portal.html?ver='+encodeURIComponent(id),'_blank','noopener');return}
    if(a==='po-crear'){const cl=S.clients.find(c=>c.id===v('po-cli'));if(!cl){toast('Elegí un cliente.',1);return}
      if(!v('po-nom')){toast('Escribí el nombre de la persona.',1);return}
      const permisos={};PO_PERM.forEach(([k])=>{const e=document.getElementById('po-p-'+k);permisos[k]=!e||e.checked});
      const body={client_id:cl.id,cliente:cl.name,nombre:v('po-nom'),email:v('po-em'),permisos};
      S.po.busy=true;render();
      const r=await BO.portal('admin_crear',body);
      S.po.busy=false;S.po.nueva={acceso:r.acceso,clave:r.clave};toast('Acceso creado')}
    if(a==='po-clave'){const r=await BO.portal('admin_clave',{id});S.po.nueva={acceso:ac,clave:r.clave};window.scrollTo(0,0);toast('Contraseña nueva generada')}
    if(a==='po-pausa'){await BO.portal('admin_editar',{id,activo:!ac.activo});toast(ac.activo?'Acceso en pausa':'Acceso activado')}
    if(a==='po-perm'){await BO.portal('admin_editar',{id,permisos:{[el.dataset.k]:el.checked}});toast('Guardado')}
    if(a==='po-borrar'){if(S.po.del!==id){S.po.del=id;render();return}S.po.del=null;await BO.portal('admin_borrar',{id});toast('Acceso quitado')}
    if(a==='po-nota'){await BO.portal('admin_nota',{client_id:id,texto:v('po-n-'+id)});toast('Mensaje guardado: el cliente ya lo ve')}
  }catch(e){S.po.busy=false;toast('No se pudo: '+((e&&e.message)||'error'),1)}
  await poLoad();
}
