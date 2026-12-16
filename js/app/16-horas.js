/* Base · 16-horas — Carga de horas por cliente y rentabilidad real de cada cuenta.
   Colección `horas`: {persona, clientId ('' = interno), fecha, horas, nota}.
   Costo hora de cada persona = nómina del mes ÷ horas que trabaja al mes (capacidad semanal × 4,33).
   La rentabilidad (fee vs. costo de horas) solo la ve Dirección. */
'use strict';
AG.colls.push('horas');S.horas=[];
S.hs={tab:'mias',wk:null,m:'',f:{fecha:'',cli:'',h:'',nota:''},del:null};
const capSem=p=>{const v=(p||{}).capSem;if(v===0||v==='0')return 0;const n=+v;return n>0?n:40};
const hsMonday=d=>{const x=pd(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return iso(x)};
const hsFmt=n=>{n=Math.round((+n||0)*4)/4;return String(n).replace('.',',')};
function hsCostoHora(pid){const n=+((byId(S.nomina,pid)||{}).amount)||0;const c=capSem(byId(S.team,pid));return n&&c?n/(c*4.33):0}
function vHoras(){
  const p=me();const lead=isLead(),own=S.isOwner;
  const tabs=[['mias','Mis horas'],...(lead?[['equipo','Equipo']]:[]),...(own?[['rent','Rentabilidad']]:[])];
  if(!tabs.some(x=>x[0]===S.hs.tab))S.hs.tab='mias';
  const body=S.hs.tab==='equipo'?hsEquipo():S.hs.tab==='rent'?hsRent():hsMias(p);
  return `<div class="head"><div class="grow"><h1>Horas</h1><p>${own?'Cuánto tiempo lleva cada cliente y si el fee realmente deja ganancia.':'Anotá en qué cliente trabajaste. Lleva 10 segundos y ayuda a cotizar mejor.'}</p></div></div>
   ${tabs.length>1?`<div class="seg ag-tabs">${tabs.map(([k,l])=>`<button class="${S.hs.tab===k?'on':''}" data-act="hs-tab" data-id="${k}">${l}</button>`).join('')}</div>`:''}${body}`;
}
function hsMias(p){
  if(!p)return `<div class="panel empty">Tu usuario no está vinculado a una persona del equipo. Pedile a Dirección que lo vincule en Equipo.</div>`;
  const t=TODAY();const wk=S.hs.wk||hsMonday(t);S.hs.wk=wk;const end=addDays(wk,6);
  const L=S.horas.filter(h=>h.persona===p.id&&h.fecha>=wk&&h.fecha<=end).sort((a,b)=>(b.fecha+b.createdAt).localeCompare(a.fecha+a.createdAt));
  const tot=L.reduce((a,h)=>a+(+h.horas||0),0);const f=S.hs.f;
  const cli=S.clients.filter(c=>c.active!==false);
  const porCli={};L.forEach(h=>porCli[h.clientId||'']=(porCli[h.clientId||'']||0)+(+h.horas||0));
  return `<section class="panel"><div class="ph"><h3>Cargar horas</h3></div>
    <form class="ag-hform" id="hs-form"><input class="in" type="date" id="hs-fecha" value="${esc(f.fecha||t)}" max="${addDays(t,1)}" aria-label="Fecha">
     <select class="in" id="hs-cli" aria-label="Cliente"><option value="">Interno (Collab)</option>${cli.map(c=>`<option value="${c.id}" ${f.cli===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>
     <input class="in" id="hs-h" type="number" inputmode="decimal" min="0.25" max="16" step="0.25" placeholder="Horas" value="${esc(f.h)}" aria-label="Horas" required>
     <input class="in" id="hs-nota" placeholder="Qué hiciste (opcional)" value="${esc(f.nota)}" aria-label="Qué hiciste">
     <button class="btn pri" data-w>Agregar</button></form></section>
   <section class="panel" style="margin-top:16px"><div class="ph"><h3>Semana del ${fdate(wk)} · <span class="mono">${hsFmt(tot)} h</span> de ${capSem(p)}</h3><div class="ag-mnav"><button class="btn ghost" data-act="hs-wk" data-n="-7" aria-label="Semana anterior">‹</button><button class="btn ghost" data-act="hs-wk" data-n="7" aria-label="Semana siguiente">›</button></div></div>
    ${Object.keys(porCli).length?`<div class="ag-bars">${Object.entries(porCli).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div><span>${esc(k?(byId(S.clients,k)||{}).name||'Cliente':'Interno')}</span><i style="width:${Math.min(100,v/Math.max(tot,1)*100)}%"></i><b class="mono">${hsFmt(v)} h</b></div>`).join('')}</div>`:''}
    <div class="rows">${L.map(h=>`<div class="row"><span class="mono" style="width:44px">${hsFmt(h.horas)} h</span><div class="grow"><b>${esc(h.clientId?(byId(S.clients,h.clientId)||{}).name||'Cliente':'Interno')}</b>${h.nota?` · <span class="hint">${esc(h.nota)}</span>`:''}</div><span class="hint">${fdate(h.fecha)}</span><button class="btn ghost danger" data-act="hs-del" data-id="${h.id}">${S.hs.del===h.id?'¿Borrar?':'Borrar'}</button></div>`).join('')||'<div class="hint" style="padding:0 16px 14px">Todavía no cargaste horas esta semana.</div>'}</div></section>`;
}
function hsMes(m){return S.horas.filter(h=>(h.fecha||'').slice(0,7)===m)}
function hsEquipo(){
  const m=S.hs.m||TODAY().slice(0,7);S.hs.m=m;const H=hsMes(m);
  const ppl=S.team.filter(p=>H.some(h=>h.persona===p.id)||p.active!==false);
  const cls=[...new Set(H.map(h=>h.clientId||''))].sort((a,b)=>{const s=k=>H.filter(h=>(h.clientId||'')===k).reduce((x,h)=>x+(+h.horas||0),0);return s(b)-s(a)});
  const sum=(pid,cid)=>H.filter(h=>h.persona===pid&&(cid==null||(h.clientId||'')===cid)).reduce((a,h)=>a+(+h.horas||0),0);
  return `${hsMnav(m)}<section class="panel tbl"><table><thead><tr><th>Persona</th><th class="n">Total</th>${cls.map(c=>`<th class="n">${esc(c?(byId(S.clients,c)||{}).name||'Cliente':'Interno')}</th>`).join('')}</tr></thead><tbody>
   ${ppl.map(p=>{const tt=sum(p.id);return `<tr><td class="cn">${esc(p.name)}${tt?'':' <span class="due warn">sin carga</span>'}</td><td class="n mono">${hsFmt(tt)}</td>${cls.map(c=>{const v=sum(p.id,c);return `<td class="n mono">${v?hsFmt(v):''}</td>`}).join('')}</tr>`}).join('')}
   </tbody></table></section><div class="hint" style="margin-top:8px">Si alguien no carga horas, la rentabilidad de sus clientes queda más alta de lo real.</div>`;
}
function hsMnav(m){return `<div class="ag-mnav" style="margin-bottom:12px"><button class="btn ghost" data-act="hs-m" data-n="-1" aria-label="Mes anterior">‹</button><b>${fmonth(m)}</b><button class="btn ghost" data-act="hs-m" data-n="1" aria-label="Mes siguiente">›</button></div>`}
function hsRentData(m){
  const H=hsMes(m);const meta=+finCfg().meta||30;
  return S.clients.filter(c=>c.active!==false||H.some(h=>h.clientId===c.id)).map(c=>{
    const hs=H.filter(h=>h.clientId===c.id);const horas=hs.reduce((a,h)=>a+(+h.horas||0),0);
    const costo=hs.reduce((a,h)=>a+(+h.horas||0)*hsCostoHora(h.persona),0);const fee=+finOf(c.id).fee||0;
    const mg=fee?(fee-costo)/fee*100:null;return{c,horas,costo,fee,mg,low:mg!=null&&horas>0&&mg<meta,vh:horas?fee/horas:null};
  }).sort((a,b)=>(a.mg??999)-(b.mg??999));
}
function hsRent(){
  const m=S.hs.m||TODAY().slice(0,7);S.hs.m=m;const R=hsRentData(m);const meta=+finCfg().meta||30;
  const sinNom=S.team.filter(p=>p.active!==false&&!hsCostoHora(p.id)&&S.horas.some(h=>h.persona===p.id)).map(p=>p.name);
  const tot=R.reduce((a,x)=>({fee:a.fee+x.fee,costo:a.costo+x.costo,horas:a.horas+x.horas}),{fee:0,costo:0,horas:0});
  return `${hsMnav(m)}<div class="kpis"><div class="panel kpi mx-fin"><span class="n">${gs(tot.fee)}</span><span class="t">Fees del mes</span></div><div class="panel kpi mx-fin"><span class="n">${gs(tot.costo)}</span><span class="t">Costo de las horas cargadas</span></div><div class="panel kpi"><span class="n">${hsFmt(tot.horas)}</span><span class="t">Horas cargadas</span></div><div class="panel kpi ${R.filter(x=>x.low).length?'warn':''}"><span class="n">${R.filter(x=>x.low).length}</span><span class="t">Clientes bajo la meta de ${meta}%</span></div></div>
   ${sinNom.length?`<div class="al warn" style="margin-bottom:12px"><b>!</b><div><div class="ttl">Falta el sueldo de ${esc(sinNom.join(', '))}</div><div class="hint">Cargalo en Administración > Nómina para calcular el costo de sus horas.</div></div></div>`:''}
   <section class="panel tbl"><table><thead><tr><th>Cliente</th><th class="n">Fee</th><th class="n">Horas</th><th class="n">Costo horas</th><th class="n">Ganancia</th><th class="n">Margen</th><th class="n">Fee por hora</th></tr></thead><tbody>
   ${R.map(x=>`<tr><td class="cn">${esc(x.c.name)}</td><td class="n">${x.fee?gsF(x.fee):'<span class="hint">sin fee</span>'}</td><td class="n mono">${x.horas?hsFmt(x.horas):'—'}</td><td class="n">${x.costo?gsF(x.costo):'—'}</td><td class="n">${x.fee&&x.horas?gsF(x.fee-x.costo):'—'}</td><td class="n">${x.mg!=null&&x.horas?`<span class="mg ${x.low?'low':'ok'}">${pct(x.mg)}</span>`:'—'}</td><td class="n">${x.vh?gsF(x.vh):'—'}</td></tr>`).join('')}
   </tbody></table></section><div class="hint" style="margin-top:8px">El costo de cada hora sale del sueldo de la persona dividido por las horas que trabaja al mes (${'capacidad semanal × 4,33'}). Solo cuenta las horas que el equipo cargó.</div>`;
}
AG.views.horas=vHoras;
AG.acts.push((a,el)=>{
  const id=el.dataset.id;
  switch(a){
    case 'hs-tab':S.hs.tab=id;render();return true;
    case 'hs-wk':S.hs.wk=addDays(S.hs.wk||hsMonday(TODAY()),+el.dataset.n);render();return true;
    case 'hs-m':S.hs.m=shiftM(S.hs.m||TODAY().slice(0,7),+el.dataset.n);render();return true;
    case 'hs-del':if(S.hs.del!==id){S.hs.del=id;render();return true}S.hs.del=null;remove('horas',id);render();return true;
  }
  return false;
});
document.addEventListener('submit',async e=>{
  if(e.target.id!=='hs-form')return;e.preventDefault();
  const p=me();if(!p)return;const g=k=>document.getElementById(k).value;
  const h=Math.round((+String(g('hs-h')).replace(',','.')||0)*4)/4;if(!(h>0&&h<=16)){toast('Poné entre 0,25 y 16 horas.',1);return}
  S.hs.f={fecha:g('hs-fecha'),cli:g('hs-cli'),h:'',nota:''};
  await create('horas',{persona:p.id,clientId:g('hs-cli'),fecha:g('hs-fecha')||TODAY(),horas:h,nota:g('hs-nota').trim().slice(0,200)});
  S.hs.wk=hsMonday(g('hs-fecha')||TODAY());render();toast('Horas cargadas');setTimeout(()=>{const x=document.getElementById('hs-h');x&&x.focus()},50);
});
AG.alerts.push(({t,p})=>{
  if(!p||new Date().getDay()!==5)return [];const wk=hsMonday(t);const n=S.horas.filter(h=>h.persona===p.id&&h.fecha>=wk).length;
  return n?[]:[{id:'hs-'+wk,l:'warn',g:'Horas',t:'Todavía no cargaste horas esta semana',d:'Cargalas antes del fin de semana, así cotizamos mejor.',go:'horas'}];
});
