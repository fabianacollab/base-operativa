/* Base · 22-redes — Redes orgánicas por cliente (Instagram y Facebook vía Windsor.ai, función pauta-sync {organico}).
   APAGADO hasta que Dirección lo prenda (agcfg/modulos.redes = true). Cuentas en el doc del cliente: redesIg, redesFb. */
'use strict';
S.rd={m:'',data:{},busy:{},edit:false};
AG.gated=AG.gated||{};AG.gated.redes='redes';
function rdMes(){return S.rd.m||TODAY().slice(0,7)}
function rdRango(m){const h=iso(new Date(+m.slice(0,4),+m.slice(5),0));return{desde:m+'-01',hasta:h>TODAY()?TODAY():h}}
async function rdTraer(cid,red,cuenta,m){
  const k=cid+'|'+red+'|'+m;if(S.rd.busy[k]||S.rd.data[k])return S.rd.data[k];S.rd.busy[k]=1;
  try{S.rd.data[k]=await BO.fn('pauta-sync',Object.assign({organico:Object.assign({red,cuenta},rdRango(m))}))}catch(e){S.rd.data[k]={error:(e&&e.message)||'Error'}}
  delete S.rd.busy[k];if(S.view==='redes')render();return S.rd.data[k];
}
async function rdResumen(cid,desde,hasta){ // para el informe mensual
  const c=byId(S.clients,cid);if(!c)return null;const m=desde.slice(0,7);const out=[];
  for(const [red,f,l] of [['instagram','redesIg','Instagram'],['facebook','redesFb','Facebook']]){if(!c[f])continue;const d=await rdTraer(cid,red,c[f],m);if(!d||d.error||!d.total)continue;
    out.push({l:l+' · seguidores',v:d.total.seguidores},{l:l+' · alcance',v:d.total.alcance},{l:l+' · interacciones',v:d.total.interacciones})}
  return out.length?out:null;
}
function vRedes(){
  const m=rdMes();const L=S.clients.filter(c=>c.active!==false);
  const conCuenta=L.filter(c=>c.redesIg||c.redesFb);
  const cel=(c,red,f)=>{if(!c[f])return '<td class="hint">—</td>'.repeat(4);const k=c.id+'|'+red+'|'+m;const d=S.rd.data[k];if(!d){rdTraer(c.id,red,c[f],m);return `<td colspan="4" class="hint">Cargando…</td>`}
    if(d.error)return `<td colspan="4"><span class="due bad">${esc(d.error)}</span></td>`;const t=d.total||{};return ['seguidores','alcance','interacciones','visitas'].map(x=>`<td class="n mono">${infNum(t[x])}</td>`).join('')};
  return `<div class="head"><div class="grow"><h1>Redes orgánicas</h1><p>Seguidores, alcance e interacciones de Instagram y Facebook de cada cliente, sin pauta.</p></div>
   <div class="tools"><div class="ag-mnav"><button class="btn ghost" data-act="rd-m" data-n="-1" aria-label="Mes anterior">‹</button><b>${fmonth(m)}</b><button class="btn ghost" data-act="rd-m" data-n="1" aria-label="Mes siguiente">›</button></div><button class="btn" data-act="rd-edit">${S.rd.edit?'Listo':'Cuentas de cada cliente'}</button></div></div>
   ${S.rd.edit?`<section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Cuentas conectadas en Windsor</h3></div><div class="rows">${L.map(c=>`<div class="row ag-caprow"><b class="grow">${esc(c.name)}</b><label class="hint">Instagram ID <input class="in" style="width:170px" data-bind="clients|${c.id}|redesIg" value="${esc(c.redesIg||'')}"></label><label class="hint">Página de Facebook ID <input class="in" style="width:170px" data-bind="clients|${c.id}|redesFb" value="${esc(c.redesFb||'')}"></label></div>`).join('')}</div><div class="hint" style="padding:0 16px 14px">Los ID salen de Windsor.ai, después de tildar cada cuenta en los conectores Instagram y Facebook Pages.</div></section>`:''}
   ${conCuenta.length?`<section class="panel tbl"><table><thead><tr><th>Cliente</th><th>Red</th><th class="n">Seguidores</th><th class="n">Alcance</th><th class="n">Interacciones</th><th class="n">Visitas al perfil</th></tr></thead><tbody>
    ${conCuenta.flatMap(c=>[['instagram','redesIg','Instagram'],['facebook','redesFb','Facebook']].filter(([, f])=>c[f]).map(([red,f,l])=>`<tr><td class="cn">${esc(c.name)}</td><td>${l}</td>${cel(c,red,f)}</tr>`)).join('')}
   </tbody></table></section>`:`<div class="panel empty">Todavía no hay cuentas cargadas. Tocá "Cuentas de cada cliente".</div>`}`;
}
AG.views.redes=vRedes;
AG.acts.push((a,el)=>{
  if(a==='rd-m'){S.rd.m=shiftM(rdMes(),+el.dataset.n);render();return true}
  if(a==='rd-edit'){S.rd.edit=!S.rd.edit;if(!S.rd.edit)S.rd.data={};render();return true}
  return false;
});
