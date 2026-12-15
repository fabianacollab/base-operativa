/* Base · 23-ia — Collab IA para el equipo: copies para redes, resumen de reuniones y propuestas.
   APAGADO hasta que Dirección lo prenda (agcfg/modulos.ia = true) y se despliegue la función base-ia. */
'use strict';
AG.gated=AG.gated||{};AG.gated.ia='ia';
S.ia={t:'copy',f:{},res:'',busy:false,err:''};
const IA_T=[['copy','Copies para redes'],['reunion','Resumir una reunión'],['propuesta','Propuesta para un prospecto']];
function vIA(){
  const t=S.ia.t,f=S.ia.f;const cli=S.clients.filter(c=>c.active!==false);
  const sel=(id,opts,ph)=>`<select class="in" id="ia-${id}" data-ia="${id}"><option value="">${ph}</option>${opts.map(([v,l])=>`<option value="${v}" ${f[id]===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
  const form=t==='copy'?`<div class="fields2"><div class="f"><label for="ia-cli">Marca</label>${sel('cli',cli.map(c=>[c.id,c.name]),'Elegí la marca')}</div><div class="f"><label for="ia-pieza">Pieza</label>${sel('pieza',PIECES.map(([k,l])=>[l,l]),'Post')}</div></div>
     <div class="f"><label for="ia-tema">De qué se trata</label><textarea class="in" rows="3" id="ia-tema" data-ia="tema" placeholder="Ej.: promo 2x1 en helados de frutilla, solo este fin de semana">${esc(f.tema||'')}</textarea></div>
     <div class="f"><label for="ia-extra">Indicaciones (opcional)</label><input class="in" id="ia-extra" data-ia="extra" value="${esc(f.extra||'')}" placeholder="Tono divertido, sin emojis…"></div>`
   :t==='reunion'?`<div class="f"><label for="ia-reu">Reunión</label>${sel('reu',S.meetings.filter(m=>m.notes).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,30).map(m=>[m.id,`${m.date?fdate(m.date)+' · ':''}${m.title||'Reunión'}`]),'Elegí una reunión con notas')}</div>`
   :`<div class="f"><label for="ia-vta">Prospecto</label>${sel('vta',S.ventas.filter(vtOpen).map(v=>[v.id,v.name||'Sin nombre']),'Elegí un prospecto')}</div>`;
  return `<div class="head"><div class="grow"><h1>Collab IA</h1><p>Te ayuda con los textos. Usa la ficha de marca de cada cliente. Revisá siempre lo que escribe antes de usarlo.</p></div></div>
   <div class="seg ag-tabs">${IA_T.map(([k,l])=>`<button class="${t===k?'on':''}" data-act="ia-t" data-id="${k}">${l}</button>`).join('')}</div>
   <div class="grid2"><section class="panel"><div class="ag-form" style="padding-top:16px">${form}
     ${S.ia.err?`<div class="al bad"><b>!</b><div>${esc(S.ia.err)}</div></div>`:''}<button class="btn pri" data-act="ia-go" ${S.ia.busy?'disabled':''}>${S.ia.busy?'Escribiendo…':'Pedir a Collab IA'}</button></div></section>
    <section class="panel"><div class="ph"><h3>Resultado</h3>${S.ia.res?'<button class="btn" data-act="ia-copy">Copiar</button>':''}</div><div class="ag-iares">${S.ia.res?esc(S.ia.res):'<span class="hint">Acá aparece lo que escriba.</span>'}</div></section></div>`;
}
async function iaGo(){
  const t=S.ia.t,f=S.ia.f;let datos={},cid='';
  if(t==='copy'){const c=byId(S.clients,f.cli);if(!c||!(f.tema||'').trim()){S.ia.err='Elegí la marca y contá de qué se trata.';render();return}cid=c.id;datos={cliente:c.name,pieza:f.pieza||'Post',tema:f.tema,extra:f.extra||''}}
  else if(t==='reunion'){const m=byId(S.meetings,f.reu);if(!m){S.ia.err='Elegí una reunión.';render();return}cid=m.clientId||'';datos={titulo:m.title||'',cliente:(byId(S.clients,m.clientId)||{}).name||'',notas:m.notes||''}}
  else{const v=byId(S.ventas,f.vta);if(!v){S.ia.err='Elegí un prospecto.';render();return}datos={cliente:v.name||'',servicios:v.servicios||'',notas:v.notas||'',valor:S.isOwner&&vtVal(v.id)?gs(vtVal(v.id)):''}}
  S.ia.busy=true;S.ia.err='';render();
  try{const r=await BO.fn('base-ia',{tarea:t,datos,client_id:cid});S.ia.res=r.texto||''}catch(e){S.ia.err=(e&&e.message)||'No respondió'}
  S.ia.busy=false;render();
}
AG.views.ia=vIA;
AG.acts.push((a,el)=>{
  if(a==='ia-t'){S.ia.t=el.dataset.id;S.ia.err='';render();return true}
  if(a==='ia-go'){iaGo();return true}
  if(a==='ia-copy'){navigator.clipboard.writeText(S.ia.res).then(()=>toast('Copiado'));return true}
  return false;
});
AG.changes.push(el=>{if(!el.dataset.ia)return false;S.ia.f[el.dataset.ia]=el.value;render();return true});
document.addEventListener('input',e=>{const d=e.target.dataset;if(d&&d.ia&&e.target.tagName!=='SELECT')S.ia.f[d.ia]=e.target.value});
