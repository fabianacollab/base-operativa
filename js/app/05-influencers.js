/* Base · 05-influencers — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ----- Influencers ----- */
const DEL=[['post','Post'],['reel','Reel'],['tiktok','TikTok'],['historia','Historia']];
const DLL=Object.fromEntries(DEL);
const PST=[['pendiente','Pendiente'],['enviado','Enviado a aprobar'],['aprobado','Aprobado'],['posteado','Posteado']];
const CST=[['','Sin contrato'],['enviado','Contrato enviado'],['firmado','Contrato firmado'],['vencido','Contrato vencido']];
const ciOf=id=>byId(S.costosInf,id)||{id,cost:0,pays:{}};
const postOf=id=>byId(S.posteos,id)||{};
function slots(ct,m){const out=[];DEL.forEach(([k])=>{const n=+((ct.plan||{})[k])||0;for(let j=1;j<=n;j++)out.push({id:`${ct.id}__${m}__${k}${j}`,type:k,n:j})});return out}
function ctStats(ct,m){const sl=slots(ct,m);const done=sl.filter(x=>postOf(x.id).status==='posteado').length;const late=m<TODAY().slice(0,7)?sl.length-done:0;
  const sum=f=>sl.reduce((a,x)=>a+(+postOf(x.id)[f]||0),0);return{sl,done,late,reach:sum('reach'),views:sum('views'),inter:sum('inter'),clicks:sum('clicks')}}
const infName=id=>{const i=byId(S.influencers,id);return i?i.name:'Influencer'};
function curCamp(){const cs=S.campanas.slice().sort((a,b)=>(a.name||'').localeCompare(b.name||''));let c=byId(S.campanas,S.camp)||cs[0];if(c)S.camp=c.id;return c}
function curMonth(c){const ms=c.months||[];if(S.infMonth&&ms.includes(S.infMonth))return S.infMonth;const t=TODAY().slice(0,7);S.infMonth=ms.includes(t)?t:ms[0];return S.infMonth}
function vInfluencers(){
  const c=curCamp();const own=S.isOwner;
  if(!c)return `<div class="head"><div class="grow"><h1>Influencers</h1><p>Campañas, entregables, posteos, métricas y pagos.</p></div><div class="tools" data-w><button class="btn pri" data-act="new-camp">${I.plus}Nueva campaña</button></div></div><div class="panel empty">${loading()?'Cargando…':'<b>Sin campañas</b>Creá una campaña y sumá a los influencers con su plan mensual.'}</div>`;
  const m=curMonth(c)||TODAY().slice(0,7);const tab=S.infTab||'seg';
  const cts=S.contrataciones.filter(x=>x.campaignId===c.id).sort((a,b)=>(+b.price||0)-(+a.price||0));
  const st=cts.map(ct=>({ct,s:ctStats(ct,m),ci:ciOf(ct.id)}));
  const tot=st.reduce((a,x)=>a+x.s.sl.length,0),done=st.reduce((a,x)=>a+x.s.done,0),late=st.reduce((a,x)=>a+x.s.late,0);
  const inv=cts.reduce((a,x)=>a+(+x.price||0),0);const cost=st.reduce((a,x)=>a+(+x.ci.cost||0),0);const known=st.filter(x=>+x.ci.cost>0);
  const mg=known.reduce((a,x)=>a+(+x.ct.price||0)-(+x.ci.cost),0);const unpaid=st.filter(x=>+x.ci.cost>0&&((x.ci.pays||{})[m]||{}).status!=='pagado');
  const cl=byId(S.clients,c.clientId);
  const tabs=[['seg','Seguimiento'],['rep','Reporte del mes'],['base','Base de influencers']];
  let body='';
  if(tab==='seg'){
    body=cts.length?`<section class="panel tbl"><table><thead><tr><th>Influencer</th><th>Plan del mes</th><th>Avance</th><th>Contrato</th><th class="n">Precio mes</th>${own?'<th class="n">Costo</th><th class="n">Margen</th><th>Pago del mes</th>':''}</tr></thead><tbody>
    ${st.map(({ct,s,ci})=>{const inf=byId(S.influencers,ct.influencerId)||{};const pr=+ct.price||0,co=+ci.cost||0;const pay=((ci.pays||{})[m]||{}).status||'pendiente';
      return `<tr class="it" data-act="open-ct" data-id="${ct.id}"><td><div class="infl"><span class="av" style="--h:${hue(inf.id||ct.id)}">${esc(initials(inf.name))}</span><div><span class="cn">${esc(inf.name||'Influencer')}</span><span class="sc">${inf.followers?esc(inf.followers)+' seguidores':''}${ct.code?' · código activo':''}</span></div></div></td>
      <td><div class="plan">${DEL.filter(([k])=>+(ct.plan||{})[k]).map(([k,l])=>`<span class="ptag">${(ct.plan||{})[k]} ${l}${+(ct.plan||{})[k]>1&&k!=='tiktok'?'s':''}</span>`).join('')||'<span class="hint">Sin plan</span>'}</div></td>
      <td><div class="pgr"><div class="bar"><i class="${s.late?'late':''}" style="width:${s.sl.length?s.done/s.sl.length*100:0}%"></i></div><span class="mono" style="font-size:12px">${s.done}/${s.sl.length}</span></div>${s.late?`<span class="due bad">${s.late} atrasado${s.late>1?'s':''}</span>`:''}</td>
      <td>${ct.contract==='firmado'?'<span class="tag on">Firmado</span>':ct.contract==='enviado'?'<span class="ist ist-estimado">Enviado</span>':ct.contract==='vencido'?'<span class="ist ist-por_cotizar">Vencido</span>':'<span class="ist ist-por_cotizar">Sin contrato</span>'}</td>
      <td class="n">${nf(pr)}</td>${own?`<td class="n">${co?nf(co):'<span class="due warn">falta</span>'}</td><td class="n">${co?`${nf(pr-co)}<br><span class="mg ${(pr-co)/co*100<20?'low':'ok'}">+${Math.round((pr-co)/co*100)}%</span>`:'—'}</td><td>${co?`<span class="ist ${pay==='pagado'?'ist-cotizado':'ist-por_cotizar'}">${pay==='pagado'?'Pagado':'Pendiente'}</span>`:'—'}</td>`:''}</tr>`}).join('')}
    </tbody><tfoot><tr><td>Total ${cts.length} influencers</td><td></td><td class="mono">${done}/${tot}</td><td></td><td class="n">${nf(inv)}</td>${own?`<td class="n">${nf(cost)}</td><td class="n">${nf(mg)}</td><td></td>`:''}</tr></tfoot></table></section>`
    :`<div class="panel empty">Sumá el primer influencer a esta campaña.</div>`;
  }else if(tab==='rep'){
    const T={reach:0,views:0,inter:0,clicks:0};st.forEach(x=>['reach','views','inter','clicks'].forEach(k=>T[k]+=x.s[k]));
    body=`<section class="panel"><div class="sech"><h3>Reporte de ${fmonth(m).toLowerCase()} · ${esc(c.name)}</h3><div class="tools"><button class="btn" data-act="copy-rep">Copiar para Excel</button>${downloads?'<button class="btn" data-act="dl-rep">Descargar CSV</button>':''}</div></div>
    <p class="hint" style="margin:0 14px 10px">Se completa con las métricas que cargás en cada posteo. Engagement = interacciones / alcance. Costo por interacción, sobre la inversión del cliente.</p>
    <div class="tbl"><table style="min-width:780px"><thead><tr><th>Influencer</th><th class="n">Posteados</th><th class="n">Alcance</th><th class="n">Vistas</th><th class="n">Interacciones</th><th class="n">Engagement</th><th class="n">Clics / registros</th><th class="n">Inversión</th><th class="n">Costo x interacción</th></tr></thead><tbody>
    ${st.map(({ct,s})=>`<tr class="it" data-act="open-ct" data-id="${ct.id}"><td class="cn">${esc(infName(ct.influencerId))}</td><td class="n">${s.done}/${s.sl.length}</td><td class="n">${nf(s.reach)}</td><td class="n">${nf(s.views)}</td><td class="n">${nf(s.inter)}</td><td class="n">${s.reach?(s.inter/s.reach*100).toFixed(1)+'%':'—'}</td><td class="n">${nf(s.clicks)}</td><td class="n">${nf(ct.price)}</td><td class="n">${s.inter?nf((+ct.price||0)/s.inter):'—'}</td></tr>`).join('')}
    </tbody><tfoot><tr><td>Total</td><td class="n">${done}/${tot}</td><td class="n">${nf(T.reach)}</td><td class="n">${nf(T.views)}</td><td class="n">${nf(T.inter)}</td><td class="n">${T.reach?(T.inter/T.reach*100).toFixed(1)+'%':'—'}</td><td class="n">${nf(T.clicks)}</td><td class="n">${nf(inv)}</td><td class="n">${T.inter?nf(inv/T.inter):'—'}</td></tr></tfoot></table></div></section>`;
  }else{
    body=`<div class="cards">${S.influencers.slice().sort((a,b)=>(a.name||'').localeCompare(b.name||'')).map(i=>{const ins=S.contrataciones.filter(x=>x.influencerId===i.id);const ct=ins[0];return `<button class="panel ccard" ${ct?`data-act="open-ct" data-id="${ct.id}"`:''}><h3><span class="av" style="--h:${hue(i.id)}">${esc(initials(i.name))}</span>${esc(i.name||'Influencer')}</h3><div class="sub">${esc([i.followers?i.followers+' seguidores':'',i.niche,i.zone].filter(Boolean).join(' · '))||'&nbsp;'}</div><div class="hint">${ins.map(x=>{const cc=byId(S.campanas,x.campaignId);return cc?esc(cc.name):''}).filter(Boolean).join(' · ')||'Sin campañas'}</div></button>`}).join('')}</div>`;
  }
  return `<div class="head"><div class="grow"><h1>Influencers</h1><p>${cl?esc(cl.name)+' · ':''}${(c.months||[]).map(fmonth).join(', ')}</p></div>
   <div class="tools"><select class="in" id="camp-sel" data-ui="camp">${S.campanas.map(x=>`<option value="${x.id}" ${x.id===c.id?'selected':''}>${esc(x.name||'Campaña')}</option>`).join('')}</select>
   <div class="seg">${(c.months||[]).map(x=>`<button class="${x===m?'on':''}" data-act="inf-month" data-m="${x}">${MESL[+x.slice(5)-1].slice(0,3)}</button>`).join('')}</div>
   <button class="btn" data-w data-act="new-ct">${I.plus}Influencer</button><button class="btn ghost" data-w data-act="new-camp">Nueva campaña</button></div></div>
  <div class="kstrip">
   <div class="panel kpi"><span class="n">${done}/${tot}</span><span class="t">Entregables posteados en ${MESL[+m.slice(5)-1].toLowerCase()}</span></div>
   <div class="panel kpi ${late?'bad':''}"><span class="n">${late}</span><span class="t">Atrasados de meses anteriores</span></div>
   <div class="panel kpi"><span class="n">${gs(inv)}</span><span class="t">Inversión del cliente en el mes</span></div>
   <div class="panel kpi">${own?`<span class="n">${gs(mg)}</span><span class="t">Margen del mes${known.length<cts.length?` (${cts.length-known.length} sin costo)`:''}${unpaid.length?` · ${unpaid.length} pago${unpaid.length>1?'s':''} pendiente${unpaid.length>1?'s':''}`:''}</span>`:`<span class="n">${cts.filter(x=>x.contract==='firmado').length}/${cts.length}</span><span class="t">Contratos firmados</span>`}</div>
  </div>
  <div class="tools" style="margin-bottom:14px"><div class="seg">${tabs.map(([k,l])=>`<button class="${tab===k?'on':''}" data-act="inf-tab" data-t="${k}">${l}</button>`).join('')}</div></div>
  ${body}`;
}
function repTable(){
  const c=curCamp();const m=curMonth(c);const L=[[c.name,fmonth(m)],[],['Influencer','Posteados','Previstos','Alcance','Vistas','Interacciones','Engagement %','Clics / registros','Inversión Gs.','Costo por interacción Gs.']];
  S.contrataciones.filter(x=>x.campaignId===c.id).forEach(ct=>{const s=ctStats(ct,m);L.push([infName(ct.influencerId),s.done,s.sl.length,s.reach,s.views,s.inter,s.reach?(s.inter/s.reach*100).toFixed(1):'',s.clicks,Math.round(+ct.price||0),s.inter?Math.round((+ct.price||0)/s.inter):''])});
  return L;
}
function ctForm(ct){
  const ro=S.canWrite===false?'disabled':'';const inf=byId(S.influencers,ct.influencerId)||{id:ct.influencerId};const c=byId(S.campanas,ct.campaignId)||{months:[]};
  const bi=`influencers|${inf.id}|`,bc=`contrataciones|${ct.id}|`;const ms=c.months||[];
  let m=S.ctMonth&&ms.includes(S.ctMonth)?S.ctMonth:curMonth(c);S.ctMonth=m;
  const ci=ciOf(ct.id);const own=S.isOwner;
  return `<input class="ttl-in" id="f-name" data-bind="${bi}name" value="${esc(inf.name||'')}" placeholder="Nombre del influencer" ${ro}>
  <div class="fields2">
   <div class="f"><label for="f-fol">Seguidores</label><input class="in" id="f-fol" data-bind="${bi}followers" value="${esc(inf.followers||'')}" ${ro}></div>
   <div class="f"><label for="f-zone">Zona / nicho</label><input class="in" id="f-zone" data-bind="${bi}zone" value="${esc(inf.zone||'')}" placeholder="Ej. CDE · lifestyle" ${ro}></div>
   <div class="f"><label for="f-ig">Instagram</label><input class="in" id="f-ig" data-bind="${bi}ig" value="${esc(inf.ig||'')}" ${ro}></div>
   <div class="f"><label for="f-ct">Contacto</label><input class="in" id="f-ct" data-bind="${bi}contact" value="${esc(inf.contact||'')}" ${ro}></div>
  </div>
  ${inf.ig||ct.code?`<div class="tools">${inf.ig?`<a class="lnk" href="${esc(normUrl(inf.ig))}" target="_blank" rel="noopener">Ver perfil de Instagram ↗</a>`:''}${ct.code?`<a class="lnk" href="${esc(normUrl(ct.code))}" target="_blank" rel="noopener">Ver código activo ↗</a>`:''}</div>`:''}
  <div class="f"><span class="lbl">Plan mensual en ${esc(c.name||'la campaña')}</span><div class="sgrid" style="grid-template-columns:repeat(4,minmax(0,1fr))">${DEL.map(([k,l])=>`<div class="f"><label for="pl-${k}">${l}${k==='tiktok'?' (réplica)':'s'}</label><input type="number" min="0" class="in" id="pl-${k}" data-plan="${ct.id}|${k}" value="${esc((ct.plan||{})[k]||0)}" ${ro}></div>`).join('')}</div></div>
  <div class="fields2">
   <div class="f"><label for="c-price">Precio al cliente por mes (Gs.)</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="c-price" data-bind="${bc}price" value="${gsF(ct.price)}" ${ro}></span></div>
   <div class="f"><label for="c-code">Link del código activo</label><input class="in" id="c-code" data-bind="${bc}code" value="${esc(ct.code||'')}" placeholder="https://tiomono.app/i/…" ${ro}></div>
   <div class="f"><label for="c-cst">Contrato</label>${sel('c-cst',bc+'contract',CST,ct.contract||'',ro)}</div>
   <div class="f"><label for="c-clink">Link del contrato</label><input class="in" id="c-clink" data-bind="${bc}contractLink" value="${esc(ct.contractLink||'')}" placeholder="Drive" ${ro}></div>
   <div class="f" style="grid-column:1/-1"><label for="c-prod">Producción</label><input class="in" id="c-prod" data-bind="${bc}prod" value="${esc(ct.prod||'')}" placeholder="Ej. Hace el influ" ${ro}></div>
  </div>
  ${own?`<div class="fin"><div class="secrow"><span class="lbl">Costo y pagos</span><span class="lock">Solo lo ve dirección</span></div>
   <div class="fields2"><div class="f"><label for="ci-cost">Costo real por mes (Gs.)</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="ci-cost" data-ci="${ct.id}|cost" value="${gsF(ci.cost)}"></span></div>
   <div class="f"><span class="lbl">Margen por mes</span><b class="money" style="padding:7px 0">${+ci.cost?`${gs((+ct.price||0)-(+ci.cost))} <span class="mg ${((+ct.price||0)-(+ci.cost))/(+ci.cost)*100<20?'low':'ok'}">(+${Math.round(((+ct.price||0)-(+ci.cost))/(+ci.cost)*100)}%)</span>`:'Cargá el costo'}</b></div></div>
   <div class="sgrid">${ms.map(x=>`<div class="f"><label for="pay-${x}">Pago ${MESL[+x.slice(5)-1].toLowerCase()}</label><select class="in" id="pay-${x}" data-pay="${ct.id}|${x}"><option value="pendiente" ${((ci.pays||{})[x]||{}).status!=='pagado'?'selected':''}>Pendiente</option><option value="pagado" ${((ci.pays||{})[x]||{}).status==='pagado'?'selected':''}>Pagado</option></select></div>`).join('')}</div></div>`:''}
  <div class="f"><div class="secrow"><span class="lbl">Entregables</span><div class="seg">${ms.map(x=>`<button class="${x===m?'on':''}" data-act="ct-month" data-m="${x}">${MESL[+x.slice(5)-1].slice(0,3)}</button>`).join('')}</div></div>
  <div>${slots(ct,m).map(sl=>{const po=postOf(sl.id);const meta=`${sl.id}|${ct.id}|${m}|${sl.type}|${sl.n}`;return `<div class="slot"><b>${DLL[sl.type]} ${sl.n}</b>
    <select class="in" id="ps-${sl.id}" data-post="${meta}|status" aria-label="Estado" ${ro}>${PST.map(([k,l])=>`<option value="${k}" ${(po.status||'pendiente')===k?'selected':''}>${l}</option>`).join('')}</select>
    <input type="date" class="in" id="pd-${sl.id}" data-post="${meta}|date" value="${esc(po.date||'')}" aria-label="Fecha" ${ro}>
    <input class="in" id="pl-${sl.id}" data-post="${meta}|link" value="${esc(po.link||'')}" placeholder="Link del posteo" ${ro}>
    <div class="met">${[['reach','Alcance'],['views','Vistas'],['inter','Interacc.'],['clicks','Clics/reg.']].map(([k,l])=>`<input type="number" min="0" class="in" id="pm-${k}-${sl.id}" data-post="${meta}|${k}" value="${esc(po[k]??'')}" placeholder="${l}" aria-label="${l}" ${ro}>`).join('')}</div></div>`}).join('')||'<span class="hint">Cargá el plan mensual para ver los entregables.</span>'}</div></div>
  <div class="f"><label for="c-notes">Notas</label><textarea class="in" id="c-notes" rows="3" data-bind="${bc}notes" data-delay="900" ${ro}>${esc(ct.notes||'')}</textarea></div>`;
}
function postPatch(meta,field,val){
  if(!db)return;const [id,ctid,m,type,n]=meta;const ct=byId(S.contrataciones,ctid);const po=postOf(id);
  const o={contratId:ctid,campaignId:ct?ct.campaignId:'',month:m,type,n:+n,status:po.status||'pendiente',date:po.date||'',link:po.link||'',reach:+po.reach||0,views:+po.views||0,inter:+po.inter||0,clicks:+po.clicks||0};
  o[field]=['reach','views','inter','clicks'].includes(field)?(+val||0):val;
  if(field==='link'&&val&&o.status!=='posteado'){o.status='posteado';if(!o.date)o.date=TODAY()}
  if(field==='status'&&val==='posteado'&&!o.date)o.date=TODAY();
  const k=S.posteos.findIndex(x=>x.id===id);const lo=Object.assign({id},o);if(k<0)S.posteos.push(lo);else S.posteos[k]=lo;
  const key='posteos/'+id;clearTimeout(timers[key]);timers[key]=setTimeout(()=>chain(key,()=>db.doc(key).set(Object.assign({},o,{updatedAt:Date.now()}))),500);
}
function ciPatch(ctid,field,val,month){
  if(!db)return;const c=ciOf(ctid);const o={cost:+c.cost||0,pays:JSON.parse(JSON.stringify(c.pays||{}))};
  if(field==='cost')o.cost=+val||0;else o.pays[month]={status:val,date:val==='pagado'?TODAY():''};
  const k=S.costosInf.findIndex(x=>x.id===ctid);const lo=Object.assign({id:ctid},o);if(k<0)S.costosInf.push(lo);else S.costosInf[k]=lo;
  const key='costosInf/'+ctid;clearTimeout(timers[key]);timers[key]=setTimeout(()=>chain(key,()=>db.doc(key).set(Object.assign({},o,{updatedAt:Date.now()}))),500);
}
function csvOf(rows){return '﻿'+rows.map(r=>r.map(v=>{v=String(v??'');return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(';')).join('\r\n')}
