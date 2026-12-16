/* Base · 17-capacidad — Carga del equipo por semana contra lo que cada persona puede hacer.
   Carga estimada = piezas y tareas abiertas que vencen esa semana × horas estimadas por tipo.
   Capacidad = horas por semana de la persona (ficha del equipo, capSem, 40 por defecto) menos vacaciones.
   Ajustes en la colección `agcfg` (doc 'capacidad': horas por tipo de pieza). */
'use strict';
AG.colls.push('agcfg');S.agcfg=[];
S.cap={edit:false,sem:0};
const CAP_DEF={post:1.5,historia:0.5,reel:3,carrusel:2,diseno:2,cobertura:4,tarea:1,video:5};
const CAP_TL=[...PIECES,['tarea','Tarea sin tipo'],['video','Video (audiovisual)']];
function agCfg(id){return byId(S.agcfg,id)||{}}
function agCfgSet(id,data){
  if(!db)return;const cur=agCfg(id);const o=Object.assign({},cur,data);delete o.id;
  const k=S.agcfg.findIndex(x=>x.id===id);if(k<0)S.agcfg.push(Object.assign({id},o));else S.agcfg[k]=Object.assign({id},o);
  const key='agcfg/'+id;clearTimeout(timers[key]);timers[key]=setTimeout(()=>chain(key,()=>db.doc(key).set(Object.assign({},o,{updatedAt:Date.now()}))),300);
}
const capH=k=>{const h=agCfg('capacidad').h||{};return k in h?+h[k]||0:(CAP_DEF[k]??1)};
function capLibres(p,desde,hasta){ // días hábiles sin vacaciones
  let n=0;for(let d=desde;d<=hasta;d=addDays(d,1)){const w=pd(d).getDay();if(w===0||w===6)continue;if((p.vac||[]).some(v=>v.desde&&v.hasta&&d>=v.desde&&d<=v.hasta))continue;n++}return n;
}
// Carga de una persona entre dos fechas. Lo atrasado (vencido antes de "desde") no entra acá: se muestra aparte.
function capWork(pid){return myWork(pid).filter(w=>w.status!=='cliente'&&w.due)}
const capHw=w=>{const k=w.k==='video'?'video':w.k==='item'?(w.i.type||'tarea'):(w.t.type||'tarea');return (+(w.t&&w.k==='task'&&w.t.qty)||1)*capH(k)};
function capCarga(pid,desde,hasta){return capWork(pid).filter(w=>w.due>=desde&&w.due<=hasta).reduce((a,w)=>a+capHw(w),0)}
function capAtraso(pid,antes){const L=capWork(pid).filter(w=>w.due<antes);return{n:L.length,h:L.reduce((a,w)=>a+capHw(w),0)}}
const CAP_NOPROD=['direccion','ejecutiva'];
const capHCli=()=>{const n=+(agCfg('capacidad').hCliente);return n>0?n:30};
function vCapacidad(){
  const t=TODAY(),wk0=hsMonday(t);const W=[0,1,2,3,4].map(i=>addDays(wk0,7*i));
  const lead=isLead();
  const act=S.team.filter(p=>p.active!==false);
  const conTrabajo=p=>capWork(p.id).length>0;
  const ppl=act.filter(p=>(p.name||'').trim()||conTrabajo(p)).filter(p=>capSem(p)>0||conTrabajo(p));
  const fuera=act.filter(p=>(p.name||'').trim()&&capSem(p)===0&&!conTrabajo(p));
  const rows=ppl.map(p=>{const cells=W.map(w=>{const end=addDays(w,6);const cap=capSem(p)*capLibres(p,w,end)/5;const load=capCarga(p.id,w,end);return{cap,load,r:cap?load/cap:0,sin:!capSem(p)}});return{p,cells,at:capAtraso(p.id,wk0)}});
  const prod=rows.filter(x=>!CAP_NOPROD.includes(rolOf(x.p)));
  const libre=prod.reduce((a,x)=>a+x.cells.slice(0,4).reduce((b,c)=>b+Math.max(0,c.cap-c.load),0),0);
  const sobre=rows.filter(x=>x.cells.slice(0,2).some(c=>c.r>1));
  const atr=rows.filter(x=>x.at.n).sort((a,b)=>b.at.n-a.at.n);
  const nCli=Math.floor(libre*0.7/capHCli());
  const nom=p=>esc((p.name||'').trim()||'Sin nombre');
  const cell=c=>{if(c.sin)return `<td class="n"><span class="mono hint" title="No tiene horas de producción cargadas">${hsFmt(c.load)} h</span></td>`;const cls=c.r>1?'bad':c.r>=.8?'warn':'ok';return `<td class="n"><div class="ag-cap ${cls}" title="${hsFmt(c.load)} h de ${hsFmt(c.cap)} h"><i style="width:${Math.min(100,c.r*100)}%"></i><span class="mono">${hsFmt(c.load)}/${hsFmt(c.cap)}</span></div></td>`};
  const atCell=a=>`<td class="n">${a.n?`<span class="mono" style="color:var(--warn)" title="${a.n} pendientes con fecha vencida (≈${hsFmt(a.h)} h)">${a.n}</span>`:'<span class="hint">—</span>'}</td>`;
  return `<div class="head"><div class="grow"><h1>Capacidad del equipo</h1><p>Cuántas horas de trabajo tiene cada persona por semana según sus tareas y piezas, contra las horas que puede trabajar.</p></div>
    <div class="tools">${lead?`<button class="btn" data-act="cap-edit">${S.cap.edit?'Listo':'Ajustar horas y vacaciones'}</button>`:''}</div></div>
   <div class="kpis"><div class="panel kpi"><span class="n">${hsFmt(Math.round(libre))}</span><span class="t">Horas libres de producción en 4 semanas</span></div><div class="panel kpi ${sobre.length?'bad':''}"><span class="n">${sobre.length}</span><span class="t">Personas pasadas de carga (2 semanas)</span></div><div class="panel kpi ${atr.length?'warn':''}"><span class="n">${atr.reduce((a,x)=>a+x.at.n,0)}</span><span class="t">Pendientes atrasados (no cuentan en las semanas)</span></div><div class="panel kpi"><span class="n">${nCli}</span><span class="t">Clientes nuevos que podrían entrar (≈${capHCli()} h/mes c/u)</span></div></div>
   ${sobre.length?`<div class="al bad" style="margin-bottom:12px"><b>!</b><div><div class="ttl">${esc(sobre.map(x=>firstName(x.p)).join(', '))} ${sobre.length>1?'tienen':'tiene'} más trabajo que horas</div><div class="hint">Repartí piezas con quien tenga lugar o mové fechas.</div></div></div>`:''}
   ${atr.length?`<div class="al warn" style="margin-bottom:12px"><b>!</b><div><div class="ttl">Hay pendientes con fecha vencida: ${atr.slice(0,4).map(x=>esc(firstName(x.p))+' '+x.at.n).join(', ')}${atr.length>4?'…':''}</div><div class="hint">Muchos pueden estar hechos y sin marcar. Marcalos como hechos o dales fecha nueva para que la carga sea real.</div></div>${lead?'<button class="btn" data-act="mx-venc" style="margin-left:auto">Reprogramar vencidas</button>':''}</div>`:''}
   <section class="panel tbl"><table><thead><tr><th>Persona</th><th class="n">Atrasado</th>${W.map((w,i)=>`<th class="n">${i===0?'Esta semana':'Sem. '+fdate(w).replace(/^\S+ /,'')}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(({p,cells,at})=>`<tr><td class="cn">${nom(p)}<div class="hint" style="font-size:12px">${capSem(p)} h/sem${(p.vac||[]).some(v=>v.hasta>=t)?' · vacaciones '+(p.vac||[]).filter(v=>v.hasta>=t).map(v=>fdate(v.desde)+'–'+fdate(v.hasta)).join(', '):''}</div></td>${atCell(at)}${cells.map(cell).join('')}</tr>`).join('')}
   </tbody></table></section>
   <div class="hint" style="margin-top:8px">Cada semana cuenta lo que vence en esa semana. Lo atrasado se muestra aparte. Lo que está "con el cliente" no cuenta. Dirección y ejecutivas no suman a las horas libres de producción. Las horas por pieza son estimadas${lead?' y las podés ajustar':''}.${fuera.length?' Sin horas de producción (0 h/sem): '+fuera.map(nom).join(', ')+'.':''}</div>
   ${S.cap.edit&&lead?capEditor(act.filter(p=>(p.name||'').trim())):''}`;
}
function capEditor(ppl){
  return `<div class="grid2" style="margin-top:16px"><section class="panel"><div class="ph"><h3>Horas por semana y vacaciones</h3></div><div class="rows">
   ${ppl.map(p=>`<div class="row ag-caprow" style="flex-wrap:wrap;gap:8px 14px"><b style="flex-basis:100%">${esc(p.name)}</b><label class="hint">h/sem (0 = no produce) <input class="in" type="number" min="0" max="60" step="1" style="width:70px" data-capsem="${p.id}" value="${capSem(p)}"></label>
     <label class="hint">Vacaciones <input class="in" type="date" data-vac="${p.id}|desde" value="${esc(((p.vac||[])[0]||{}).desde||'')}"> a <input class="in" type="date" data-vac="${p.id}|hasta" value="${esc(((p.vac||[])[0]||{}).hasta||'')}"></label></div>`).join('')}
   </div></section>
   <section class="panel"><div class="ph"><h3>Horas estimadas por pieza</h3></div><div class="rows">
   <div class="row"><span class="grow">Horas por mes de un cliente nuevo</span><input class="in" type="number" min="1" max="300" step="1" style="width:80px" data-caphcli="1" value="${capHCli()}" aria-label="Horas por mes de un cliente nuevo"></div>
   ${CAP_TL.map(([k,l])=>`<div class="row"><span class="grow">${esc(l)}</span><input class="in" type="number" min="0" max="40" step="0.5" style="width:80px" data-caph="${k}" value="${capH(k)}" aria-label="Horas para ${esc(l)}"></div>`).join('')}
   </div></section></div>`;
}
AG.views.capacidad=vCapacidad;
AG.acts.push(a=>{if(a==='cap-edit'){S.cap.edit=!S.cap.edit;render();return true}return false});
AG.changes.push(el=>{
  const d=el.dataset;
  if(d.capsem){patch('team',d.capsem,{capSem:Math.max(0,Math.min(60,Math.round(+el.value||0)))});render();return true}
  if(d.caphcli){agCfgSet('capacidad',{hCliente:Math.max(1,Math.round(+el.value||30))});render();return true}
  if(d.caph){agCfgSet('capacidad',{h:Object.assign({},agCfg('capacidad').h||{},{[d.caph]:Math.max(0,+el.value||0)})});render();return true}
  if(d.vac){const [pid,f]=d.vac.split('|');const p=byId(S.team,pid);if(!p)return true;const v=Object.assign({},(p.vac||[])[0]||{},{[f]:el.value});
    if(v.desde&&v.hasta&&v.hasta<v.desde)[v.desde,v.hasta]=[v.hasta,v.desde];patch('team',pid,{vac:v.desde||v.hasta?[v]:[]});render();return true}
  return false;
});
AG.alerts.push(({t,lead})=>{
  if(!lead)return [];const wk=hsMonday(t),end=addDays(wk,6);
  const L=S.team.filter(p=>p.active!==false).filter(p=>{const cap=capSem(p)*capLibres(p,wk,end)/5;return capCarga(p.id,wk,end)>cap*1.1&&cap>0});
  return L.length?[{id:'cap-'+wk+L.map(p=>p.id).join(''),l:'warn',g:'Equipo',t:`${L.length} persona${L.length>1?'s':''} con más trabajo que horas esta semana`,d:L.map(p=>esc(firstName(p))).join(', ')+'. Mirá Capacidad para repartir.',go:'capacidad'}]:[];
});
