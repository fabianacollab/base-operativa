/* Base · 24-encuesta — Satisfacción de clientes: el cliente puntúa del 0 al 10 cada mes desde su portal.
   Colección `encuestas` (la escribe la función portal). Nota ≤ 6 avisa a Dirección y a la ejecutiva. */
'use strict';
AG.colls.push('encuestas');S.encuestas=[];
const encCls=n=>n>=9?'ok':n>=7?'warn':'bad';
function encDe(cid){return S.encuestas.filter(e=>e.clientId===cid).sort((a,b)=>(b.at||0)-(a.at||0))}
function encNps(L){if(!L.length)return null;const p=L.filter(e=>e.nota>=9).length,d=L.filter(e=>e.nota<=6).length;return Math.round((p-d)/L.length*100)}
AG.ficha.push((c,sec)=>{
  if(!isLead())return '';const L=encDe(c.id);
  if(!L.length)return '';
  const prom=L.slice(0,6).reduce((a,e)=>a+(+e.nota||0),0)/Math.min(6,L.length);
  return sec(`Satisfacción <span class="ag-sat ${encCls(prom)}">${prom.toFixed(1).replace('.',',')}</span>`,`<div class="rows">${L.slice(0,5).map(e=>`<div class="row"><span class="ag-sat ${encCls(e.nota)}">${e.nota}</span><div class="main"><div class="ttl">${fmonth(e.mes)} · ${esc(e.persona||'')}</div>${e.comentario?`<div class="sub">“${esc(e.comentario)}”</div>`:''}</div></div>`).join('')}</div>`);
});
AG.alerts.push(({lead})=>{
  if(!lead)return [];const lim=Date.now()-30*864e5;
  return S.encuestas.filter(e=>e.nota<=6&&(e.at||0)>lim).map(e=>({id:'enc-'+e.id,l:'bad',g:'Clientes',t:`${esc(e.cliente||(byId(S.clients,e.clientId)||{}).name||'Un cliente')} puso ${e.nota}/10 este mes`,d:e.comentario?'“'+esc(e.comentario.slice(0,140))+'”':'Llamalo para entender qué pasó.',cli:e.clientId}));
});
// Resumen en el Inicio de Dirección: promedio de satisfacción de los últimos 3 meses

AG.inicioDir.push(()=>{
  const lim=shiftM(TODAY().slice(0,7),-2);const L=S.encuestas.filter(e=>(e.mes||'')>=lim);if(!L.length)return '';
  const n=encNps(L);return `<div class="panel ag-note">Satisfacción de clientes (3 meses): <b>${(L.reduce((a,e)=>a+(+e.nota||0),0)/L.length).toFixed(1).replace('.',',')}</b> de 10 promedio en ${L.length} respuesta${L.length>1?'s':''} · NPS <b>${n>0?'+':''}${n}</b></div>`;
});
{const nt0=notifText;notifText=function(n){if(n.kind==='encuesta')return `${n.cliente||'Un cliente'} puso ${n.nota}/10 en la encuesta del mes${n.text?': "'+n.text+'"':''}`;return nt0(n)}}
