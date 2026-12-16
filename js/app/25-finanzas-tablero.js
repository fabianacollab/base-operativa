/* Base · 25-finanzas-tablero — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables.
   Administración: planilla mensual real (ingresos por marca y egresos), tablero anual, proyección del año siguiente y notas.
   Todo vive en la colección privada "finanzas" (solo dirección):
   lib_AAAA-MM = planilla del mes {ing:[{id,marca,concepto,monto,estado,tipo,nota}], egr:[{id,detalle,cat,monto,estado,fecha,nota}], nota}
   _notas_AAAA = notas y objetivos del año · _proy_AAAA = supuestos de la proyección de ese año.
   Si un mes tiene planilla, los números de ese mes (Resumen, Tablero, alertas) salen de la planilla y no del cálculo automático. */
'use strict';
const libOf=m=>byId(S.fin,'lib_'+m);
const LIB_EST={cobrado:'Cobrado',pendiente:'Pendiente',no_cobrado:'No cobrado'};
const LIB_TIPO={fee:'Fee mensual',proyecto:'Proyecto'};
const LIB_CATS=['Equipo','Socias','Producción y freelancers','Comisiones','Herramientas','Contadora','Impuestos','Tarjeta de crédito','Regalos y varios','Deuda de meses anteriores','Otros'];
// Categoría sugerida a partir del detalle del egreso (se puede cambiar a mano)
function libCat(d){
  const s=norm(d||'');
  if(/salario (fabi|angie)/.test(s))return 'Socias';
  if(/comision|fee migue/.test(s))return 'Comisiones';
  if(/^iva\b|\birp\b|\bire\b|impuesto/.test(s))return 'Impuestos';
  if(/contador/.test(s))return 'Contadora';
  if(/tarjeta/.test(s))return 'Tarjeta de crédito';
  if(/herramienta|disco|software|licencia/.test(s))return 'Herramientas';
  if(/egreso (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/.test(s))return 'Deuda de meses anteriores';
  if(/regalo|pasaje|despacho|encomienda|viatico/.test(s))return 'Regalos y varios';
  if(/fotograf|actor|reels|dron|jornada|cobertura|produccion|pelu|lucas|\bfio\b|joyero|filmmaker (?!cde)|branding|pago fotos/.test(s))return 'Producción y freelancers';
  if(/salario|sueldo|filmmaker|planner|disenador|coordinador|ejecutiv|^olier$/.test(s))return 'Equipo';
  return 'Otros';
}
const libCli=marca=>{const n=norm(marca||'');if(!n)return null;const c=S.clients.find(c=>{const k=norm(c.name||'');return k&&(k===n||n.startsWith(k)||k.startsWith(n))});return c?c.id:null};
// Líneas de la planilla con la misma forma que las de Cobros/Pagos, para que Resumen, alertas y Mejoras las usen igual
function libSum(m,L){
  const inc=(L.ing||[]).map(x=>({id:'lib_'+m+'_'+x.id,lib:true,marca:x.marca||'',clientId:libCli(x.marca),kind:LIB_TIPO[x.tipo]||'Ingreso',tipo:x.tipo||'fee',concept:x.concepto||x.marca||'',amount:+x.monto||0,
    status:x.estado==='cobrado'?'cobrado':x.estado==='no_cobrado'?'no_cobrado':'por_facturar',libEst:x.estado||'pendiente'}));
  const exp=(L.egr||[]).map(x=>({id:'lib_'+m+'_'+x.id,lib:true,kind:x.cat||libCat(x.detalle),concept:x.detalle||'',detail:x.fecha?'Pagado el '+x.fecha:'',amount:+x.monto||0,status:x.estado==='pagado'?'pagado':'pendiente'}));
  const s=(a,f)=>a.reduce((t,x)=>t+(f?f(x):x.amount),0);
  const r={inc,exp,lib:true,I:s(inc),Ic:s(inc.filter(x=>x.status==='cobrado')),E:s(exp),Ep:s(exp.filter(x=>x.status==='pagado')),nom:s(exp.filter(x=>x.kind==='Equipo'||x.kind==='Socias'))};
  r.R=r.I-r.E;r.mg=r.I?r.R/r.I*100:null;return r;
}
const mm=n=>{n=+n||0;const a=Math.abs(n),sg=n<0?'−':'';return a>=1e6?sg+(a/1e6).toFixed(a>=1e7?0:1).replace(/\.0$/,'').replace('.',',')+' M':a>=1e3?sg+Math.round(a/1e3)+' mil':sg+a};
const yMonths=y=>Array.from({length:12},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}`);

/* ----- Datos del año (para tablero, alertas y proyección) ----- */
function yearData(y){
  const hoy=TODAY().slice(0,7);
  const R=yMonths(y).map(p=>Object.assign({p,has:!!libOf(p),fut:p>hoy},admSum(p)));
  const real=R.filter(r=>r.has||!r.fut);
  const brands={};
  real.forEach((r,i)=>r.inc.forEach(x=>{const k=x.marca||((byId(S.clients,x.clientId)||{}).name)||'Sin cliente';const b=brands[k]=brands[k]||{k,tot:0,fee:0,proy:0,m:{},last:''};
    b.tot+=x.amount;if(x.tipo==='proyecto'||x.kind==='Evento')b.proy+=x.amount;else b.fee+=x.amount;
    const c=b.m[r.p]=b.m[r.p]||{a:0,st:{}};c.a+=x.amount;c.st[x.libEst||(x.status==='cobrado'?'cobrado':'pendiente')]=1;if(x.amount>0&&r.p>b.last)b.last=r.p}));
  const cats={};real.forEach(r=>r.exp.forEach(x=>cats[x.kind]=(cats[x.kind]||0)+x.amount));
  const T=k=>real.reduce((t,r)=>t+r[k],0);
  const proy=real.reduce((t,r)=>t+r.inc.filter(x=>x.tipo==='proyecto'||x.kind==='Evento').reduce((a,x)=>a+x.amount,0),0);
  return {y,R,real,brands:Object.values(brands).sort((a,b)=>b.tot-a.tot),cats,I:T('I'),E:T('E'),Ic:T('Ic'),Ep:T('Ep'),proy,libN:R.filter(r=>r.has).length};
}
// Fees que siguen activos al cierre del año: lo que se cobró como fee en el último mes con planilla
function feesVivos(D){
  const last=[...D.R].reverse().find(r=>r.has&&r.inc.length)||[...D.real].reverse()[0];if(!last)return [];
  const g={};last.inc.filter(x=>x.tipo!=='proyecto'&&x.kind!=='Evento'&&x.amount>0&&x.status!=='no_cobrado').forEach(x=>{const k=x.marca||((byId(S.clients,x.clientId)||{}).name)||x.concept;g[k]=(g[k]||0)+x.amount});
  return Object.entries(g).map(([k,v])=>({k,v})).sort((a,b)=>b.v-a.v);
}
const FIJAS=['Equipo','Socias','Herramientas','Contadora','Impuestos','Tarjeta de crédito'];
function costosFijosProm(D){const L=D.real.filter(r=>r.E).slice(-3);if(!L.length)return 0;return Math.round(L.reduce((t,r)=>t+r.exp.filter(x=>FIJAS.includes(x.kind)).reduce((a,x)=>a+x.amount,0),0)/L.length)}
function costoVarPct(D){const v=['Producción y freelancers','Comisiones','Regalos y varios'].reduce((t,k)=>t+(D.cats[k]||0),0);return D.proy?Math.min(90,Math.round(v/D.proy*100)):35}

/* ----- Alertas del año: lo que dicen los números ----- */
function yearAlerts(D){
  const A=[],meta=+finCfg().meta||30,R=D.real.filter(r=>r.I||r.E);if(!R.length)return A;
  const neg=R.filter(r=>r.R<0),U=D.I-D.E,mg=D.I?U/D.I*100:0;
  A.push({l:mg<meta?'bad':'ok',t:`Utilidad ${D.y}: ${gs(U)} · margen ${pct(mg)}`,d:mg<meta?`La meta es ${meta}%. Con estos ingresos, la utilidad sana sería ${gs(D.I*meta/100)}: faltaron ${gs(D.I*meta/100-U)}.`:`Arriba de la meta del ${meta}%.`});
  if(neg.length)A.push({l:neg.length>=R.length/2?'bad':'warn',t:`${neg.length} de ${R.length} meses cerraron en negativo`,d:neg.map(r=>`${MESL[+r.p.slice(5)-1].toLowerCase()} (${mm(r.R)})`).join(', ')+'. Un mes negativo se paga con la caja o con deuda.'});
  const best=[...R].sort((a,b)=>b.R-a.R)[0];
  if(best&&U>0&&best.R>U*.6)A.push({l:'warn',t:`${MESL[+best.p.slice(5)-1]} explica casi toda la utilidad del año`,d:`Ese mes dejó ${gs(best.R)}${best.inc.length?`, sobre todo por ${esc([...best.inc].sort((a,b)=>b.amount-a.amount)[0].concept)}`:''}. Sin ese mes el año habría dado ${gs(U-best.R)}. Depender de proyectos grandes y sueltos es riesgoso.`});
  const fv=feesVivos(D),fees=fv.reduce((t,x)=>t+x.v,0),cf=costosFijosProm(D);
  if(fees&&cf)A.push({l:fees<cf?'bad':'ok',t:`Los fees mensuales cubren el ${pct(fees/cf*100)} de los costos fijos`,d:`Fees activos: ${gs(fees)} por mes. Costos fijos (equipo, socias, herramientas, contadora, impuestos): ${gs(cf)} por mes.${fees<cf?` Cada mes arrancás ${gs(cf-fees)} abajo y necesitás proyectos para no perder.`:''}`});
  const eq=(D.cats.Equipo||0)+(D.cats.Socias||0);if(D.I&&eq/D.I>.6)A.push({l:'warn',t:`Equipo y socias se llevan el ${pct(eq/D.I*100)} de lo facturado`,d:`En agencias sanas suele quedar entre 40% y 55%. Equipo ${gs(D.cats.Equipo||0)} · socias ${gs(D.cats.Socias||0)}.`});
  const last3=D.real.slice(-3).map(r=>r.p);
  const perdidos=D.brands.filter(b=>b.fee>0&&b.last&&!last3.includes(b.last)&&b.last<last3[0]);
  if(perdidos.length)A.push({l:'warn',t:`${perdidos.length} marca${perdidos.length>1?'s':''} con fee dejaron de pagar en el año`,d:perdidos.map(b=>`${esc(b.k)} (último cobro ${MESL[+b.last.slice(5)-1].toLowerCase()})`).join(', ')+'. Vale la pena saber por qué se fueron y si se pueden recuperar.'});
  const top=D.brands[0];if(top&&D.I&&top.tot/D.I>.25)A.push({l:'warn',t:`${esc(top.k)} fue el ${pct(top.tot/D.I*100)} de los ingresos del año`,d:'Lo ideal es que ninguna marca pase del 20-25%: si se va, el golpe es grande.'});
  const pend=R.reduce((t,r)=>t+r.inc.filter(x=>x.status==='por_facturar').reduce((a,x)=>a+x.amount,0),0);
  if(pend)A.push({l:'warn',t:`${gs(pend)} pendientes de cobro`,d:R.filter(r=>r.inc.some(x=>x.status==='por_facturar'&&x.amount)).map(r=>`${MESL[+r.p.slice(5)-1].toLowerCase()}: ${r.inc.filter(x=>x.status==='por_facturar'&&x.amount).map(x=>esc(x.marca||x.concept)).join(', ')}`).join(' · ')});
  const nc=R.flatMap(r=>r.inc.filter(x=>x.status==='no_cobrado').map(x=>`${esc(x.marca||x.concept)} (${MESL[+r.p.slice(5)-1].slice(0,3).toLowerCase()})`));
  if(nc.length)A.push({l:'bad',t:`Marcadas como no cobradas: ${nc.length}`,d:nc.join(', ')});
  return A;
}

/* ----- Tablero del año ----- */
function admTablero(m){
  const meta=+finCfg().meta||30,y=+m.slice(0,4),D=yearData(y),hoy=TODAY().slice(0,7);
  const R=D.R,mx=Math.max(1,...R.map(r=>Math.max(r.I,r.E))),U=D.I-D.E,real=D.real.filter(r=>r.I||r.E);
  const pos=real.filter(r=>r.R>=0).length,neg=real.length-pos;
  const vivos=feesVivos(D);const cats=Object.entries(D.cats).sort((a,b)=>b[1]-a[1]),cmx=Math.max(1,...cats.map(c=>c[1]));
  const notas=byId(S.fin,'_notas_'+y)||{};
  const cell=(b,p)=>{const c=b.m[p];if(!c)return '<td class="mx-c none"></td>';const st=c.st.no_cobrado&&!c.a?'nc':c.st.pendiente?'pe':'ok';
    return `<td class="mx-c ${st}" title="${esc(b.k)} · ${fmonth(p)}: ${gs(c.a)} · ${st==='ok'?'cobrado':st==='pe'?'pendiente':'no cobrado'}">${c.a?mm(c.a).replace(' M','M').replace(' mil','k'):st==='nc'?'✕':'0'}</td>`};
  return `<div class="tools" style="margin-bottom:12px"><div class="month"><button class="btn ghost" data-act="adm-year" data-n="-1" aria-label="Año anterior">‹</button><b>${y}</b><button class="btn ghost" data-act="adm-year" data-n="1" aria-label="Año siguiente">›</button></div>
   <span class="hint">${D.libN?`${D.libN} de 12 meses con planilla real.`:'Sin planilla cargada: los números salen de Cobros y Pagos.'} Tocá un mes para ver el detalle.</span><button class="btn" data-act="adm-tab" data-t="proy">Proyección ${y+1} →</button></div>
  <div class="kstrip k6">
   <div class="panel kpi"><span class="n">${gs(D.I)}</span><span class="t">Ingresos ${y}</span></div>
   <div class="panel kpi"><span class="n">${gs(D.E)}</span><span class="t">Egresos ${y}</span></div>
   <div class="panel kpi ${U<0?'bad':''}"><span class="n">${gs(U)}</span><span class="t">Utilidad ${y}</span></div>
   <div class="panel kpi ${D.I&&U/D.I*100<meta?'bad':''}"><span class="n">${D.I?pct(U/D.I*100):'—'}</span><span class="t">Margen · meta ${meta}%</span></div>
   <div class="panel kpi ${neg>pos?'bad':neg?'warn':''}"><span class="n">${pos} <small>+</small> / ${neg} <small>−</small></span><span class="t">Meses positivos / negativos</span></div>
   <div class="panel kpi"><span class="n">${vivos.length}</span><span class="t">Marcas con fee hoy · ${gs(vivos.reduce((t,x)=>t+x.v,0))}/mes</span></div>
  </div>
  <section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Lo que dicen los números de ${y}</h3><span class="hint">Alertas calculadas con la planilla</span></div>${alHtml(yearAlerts(D))}</section>
  <section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Mes a mes</h3><span class="hint"><i class="lg in"></i>Ingresos <i class="lg eg"></i>Egresos · abajo, la utilidad</span></div>
   <div class="ychart">${R.map(r=>`<button class="yc ${r.fut&&!r.has?'fut':''} ${r.p===m?'on':''}" data-act="adm-goto-m" data-m="${r.p}" title="${fmonth(r.p)}: ingresos ${gs(r.I)}, egresos ${gs(r.E)}, utilidad ${gs(r.R)}"><div class="yb"><i class="in" style="height:${r.I/mx*100}%"></i><i class="eg" style="height:${r.E/mx*100}%"></i></div><span class="ym">${MESL[+r.p.slice(5)-1].slice(0,3)}</span><span class="yp ${r.I||r.E?(r.R<0?'bad':'ok'):''}">${r.I||r.E?(r.R>=0?'+':'')+mm(r.R).replace(' M','M').replace(' mil','k'):'—'}</span></button>`).join('')}</div></section>
  <section class="panel tbl adm" style="margin-bottom:16px"><table style="min-width:980px"><thead><tr><th>Mes</th><th class="n">Ingresos</th><th class="n">Egresos</th><th class="n">Utilidad</th><th class="n">Margen</th><th>Resultado</th><th class="n">Marcas que pagaron</th><th>Nota del mes</th></tr></thead><tbody>
   ${R.map(r=>{const L=libOf(r.p)||{};const pag=new Set(r.inc.filter(x=>x.status==='cobrado'&&x.amount>0).map(x=>x.marca||x.clientId)).size;const ok=r.I||r.E;
     return `<tr class="it ${r.fut&&!r.has?'off':''}" data-act="adm-goto-m" data-m="${r.p}"><td class="cn">${MESL[+r.p.slice(5)-1]}${r.has?'':r.fut?' <span class="ptag">sin datos</span>':' <span class="ptag">automático</span>'}</td><td class="n money">${nf(r.I)}</td><td class="n money">${nf(r.E)}</td><td class="n money" style="color:${r.R<0?'var(--bad)':'var(--ok)'}">${ok?nf(r.R):''}</td><td class="n">${ok&&r.I?`<span class="mg mgt ${r.mg<meta?'bad':'ok'}">${pct(r.mg)}</span>`:'—'}</td>
     <td>${ok?`<span class="pz-s ${r.R<0?'bad':'ok'}">${r.R<0?'Negativo':'Positivo'}</span>`:''}</td><td class="n">${ok?pag:''}</td><td class="hint" style="max-width:260px">${esc((L.nota||'').slice(0,90))}${(L.nota||'').length>90?'…':''}</td></tr>`}).join('')}
  </tbody><tfoot><tr><td>Total ${y}</td><td class="n">${nf(D.I)}</td><td class="n">${nf(D.E)}</td><td class="n">${nf(U)}</td><td class="n">${D.I?pct(U/D.I*100):'—'}</td><td>${pos} positivos · ${neg} negativos</td><td></td><td></td></tr></tfoot></table></section>
  <section class="panel tbl" style="margin-bottom:16px"><div class="ph"><h3>Marcas por mes</h3><span class="hint"><i class="lg okc"></i>Cobrado <i class="lg pec"></i>Pendiente <i class="lg ncc"></i>No cobrado</span></div>
   <table class="mx" style="min-width:1100px"><thead><tr><th>Marca</th>${R.map(r=>`<th class="n"><button class="lnk" style="all:unset;cursor:pointer" data-act="adm-goto-m" data-m="${r.p}">${MESL[+r.p.slice(5)-1].slice(0,3)}</button></th>`).join('')}<th class="n">Total</th><th class="n">% del año</th></tr></thead><tbody>
   ${D.brands.map(b=>`<tr><td class="cn">${esc(b.k)}${b.fee&&!b.proy?'':b.proy&&!b.fee?' <span class="ptag">proyectos</span>':''}</td>${R.map(r=>cell(b,r.p)).join('')}<td class="n money"><b>${nf(b.tot)}</b></td><td class="n">${D.I?pct(b.tot/D.I*100):''}</td></tr>`).join('')||'<tr><td colspan="15" class="hint">Sin ingresos cargados.</td></tr>'}
   </tbody><tfoot><tr><td>Marcas que pagaron</td>${R.map(r=>`<td class="n">${new Set(r.inc.filter(x=>x.status==='cobrado'&&x.amount>0).map(x=>x.marca||x.clientId)).size||''}</td>`).join('')}<td></td><td></td></tr></tfoot></table></section>
  <div class="grid2" style="margin-bottom:16px"><section class="panel"><div class="ph"><h3>De dónde vino la plata</h3></div>
   <div class="bars"><div class="brow"><span class="nm">Fees mensuales</span><div class="bar"><i class="ok" style="width:${D.I?(D.I-D.proy)/D.I*100:0}%"></i></div><span class="money">${gs(D.I-D.proy)}</span></div>
   <div class="brow"><span class="nm">Proyectos y eventos</span><div class="bar"><i style="width:${D.I?D.proy/D.I*100:0}%"></i></div><span class="money">${gs(D.proy)}</span></div></div>
   <p class="hint" style="padding:0 16px 14px;margin:0">Los fees son la base que se repite todos los meses; los proyectos suben el año pero no se pueden contar de antemano.</p></section>
  <section class="panel"><div class="ph"><h3>En qué se fue la plata</h3><span class="hint">% sobre lo facturado</span></div><div class="bars">${cats.map(([k,v])=>`<div class="brow"><span class="nm">${esc(k)}</span><div class="bar"><i class="b" style="width:${v/cmx*100}%"></i></div><span class="money">${gs(v)} · ${D.I?pct(v/D.I*100):''}</span></div>`).join('')||'<span class="hint">Sin egresos.</span>'}</div></section></div>
  <section class="panel"><div class="ph"><h3>Notas y objetivos de ${y}</h3><span class="hint">Solo lo ve dirección</span></div>
   <div style="padding:0 16px 16px"><textarea class="in" rows="5" id="fd-_notas_${y}-texto" data-fd="_notas_${y}|texto|tx" placeholder="Qué aprendimos, qué cambiar, objetivos para el año que viene…">${esc(notas.texto||'')}</textarea></div></section>`;
}

/* ----- Planilla del mes (reemplaza la planilla de Google) ----- */
function admPlanilla(m){
  const L=libOf(m);
  if(!L){const prev=libOf(shiftM(m,-1));
    return `<div class="panel empty" style="margin-bottom:14px"><b>${fmonth(m)} todavía no tiene planilla</b>La planilla es el registro real del mes: qué marcas pagaron, cuánto y en qué se gastó. Mientras no exista, Base usa lo que calcula en Cobros y Pagos.
     <div style="display:flex;gap:8px;justify-content:center;margin-top:14px;flex-wrap:wrap">${prev?`<button class="btn pri" data-act="lib-new" data-t="prev">Copiar fees y gastos fijos de ${fmonth(shiftM(m,-1)).toLowerCase()}</button>`:''}<button class="btn" data-act="lib-new" data-t="base">Traer de Cobros y Pagos</button><button class="btn ghost" data-act="lib-new" data-t="vacia">Empezar vacía</button></div></div>`}
  const r=libSum(m,L),id=L.id,meta=+finCfg().meta||30;
  const estSel=(i,x,k,opts)=>`<select class="in" id="lb-${k}-${i}" data-lib="${id}|${k}|${i}|estado|tx">${Object.entries(opts).map(([v,l])=>`<option value="${v}" ${(x.estado||Object.keys(opts)[0])===v?'selected':''}>${l}</option>`).join('')}</select>`;
  const gsCell=(i,x,k)=>`<span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" style="width:150px;text-align:right" id="lb-${k}-m-${i}" data-lib="${id}|${k}|${i}|monto|gs" value="${gsF(x.monto)}" placeholder="0" aria-label="Monto"></span>`;
  const tx=(i,x,k,f,ph,w)=>`<input class="in" id="lb-${k}-${f}-${i}" data-lib="${id}|${k}|${i}|${f}|tx" value="${esc(x[f]||'')}" placeholder="${ph}" ${w?`style="width:${w}"`:''} aria-label="${ph}">`;
  const brands=[...new Set(FD('lib_').flatMap(l=>(l.ing||[]).map(x=>x.marca)).filter(Boolean).concat(S.clients.map(c=>c.name)))].sort();
  return `<div class="kstrip">
   <div class="panel kpi"><span class="n">${gs(r.I)}</span><span class="t">Ingresos · cobrado ${gs(r.Ic)}</span></div>
   <div class="panel kpi"><span class="n">${gs(r.E)}</span><span class="t">Egresos · pagado ${gs(r.Ep)}</span></div>
   <div class="panel kpi ${r.R<0?'bad':''}"><span class="n">${gs(r.R)}</span><span class="t">Utilidad del mes · ${r.R<0?'negativo':'positivo'}</span></div>
   <div class="panel kpi ${r.I&&r.mg<meta?'bad':''}"><span class="n">${r.I?pct(r.mg):'—'}</span><span class="t">Margen · meta ${meta}%</span></div></div>
  <datalist id="lib-marcas">${brands.map(b=>`<option value="${esc(b)}">`).join('')}</datalist>
  <section class="panel tbl adm" style="margin-bottom:16px"><div class="ph"><h3>Ingresos de ${fmonth(m).toLowerCase()}</h3><span class="hint">${(L.ing||[]).length} líneas</span></div><table style="min-width:1000px"><thead><tr><th>Marca</th><th>Concepto</th><th>Tipo</th><th class="n">Monto</th><th>Estado</th><th>Nota</th><th></th></tr></thead><tbody>
   ${(L.ing||[]).map((x,i)=>`<tr class="lb-${x.estado||'pendiente'}"><td><input class="in" list="lib-marcas" id="lb-ing-marca-${i}" data-lib="${id}|ing|${i}|marca|tx" value="${esc(x.marca||'')}" placeholder="Marca" style="width:170px" aria-label="Marca"></td><td>${tx(i,x,'ing','concepto','Concepto')}</td>
    <td>${estSel(i,{estado:x.tipo},'ing',LIB_TIPO).replace(`|estado|tx`,`|tipo|tx`).replace(`id="lb-ing-${i}"`,`id="lb-ing-t-${i}"`)}</td><td class="n">${gsCell(i,x,'ing')}</td><td>${estSel(i,x,'ing',LIB_EST)}</td><td>${tx(i,x,'ing','nota','Nota','160px')}</td>
    <td><button class="btn ghost danger" data-act="lib-rm" data-k="ing" data-i="${i}" aria-label="Quitar">×</button></td></tr>`).join('')||'<tr><td colspan="7" class="hint">Sin ingresos.</td></tr>'}
  </tbody><tfoot><tr><td>Total</td><td></td><td></td><td class="n">${nf(r.I)}</td><td colspan="3" class="hint">cobrado ${nf(r.Ic)} · pendiente ${nf(r.I-r.Ic)}</td></tr></tfoot></table>
  <div style="padding:10px 14px;border-top:1px solid var(--line)"><button class="btn" data-act="lib-add" data-k="ing">${I.plus}Ingreso</button></div></section>
  <section class="panel tbl adm" style="margin-bottom:16px"><div class="ph"><h3>Egresos de ${fmonth(m).toLowerCase()}</h3><span class="hint">${(L.egr||[]).length} líneas</span></div><table style="min-width:1000px"><thead><tr><th>Detalle</th><th>Categoría</th><th class="n">Monto</th><th>Estado</th><th>Fecha de pago</th><th>Nota</th><th></th></tr></thead><tbody>
   ${(L.egr||[]).map((x,i)=>`<tr class="lb-${x.estado||'pendiente'}"><td>${tx(i,x,'egr','detalle','Detalle')}</td><td><select class="in" id="lb-egr-c-${i}" data-lib="${id}|egr|${i}|cat|tx">${LIB_CATS.map(c=>`<option ${(x.cat||libCat(x.detalle))===c?'selected':''}>${c}</option>`).join('')}</select></td>
    <td class="n">${gsCell(i,x,'egr')}</td><td>${estSel(i,x,'egr',{pagado:'Pagado',pendiente:'Pendiente'})}</td><td>${tx(i,x,'egr','fecha','dd/mm','90px')}</td><td>${tx(i,x,'egr','nota','Nota','160px')}</td>
    <td><button class="btn ghost danger" data-act="lib-rm" data-k="egr" data-i="${i}" aria-label="Quitar">×</button></td></tr>`).join('')||'<tr><td colspan="7" class="hint">Sin egresos.</td></tr>'}
  </tbody><tfoot><tr><td>Total</td><td></td><td class="n">${nf(r.E)}</td><td colspan="4" class="hint">pagado ${nf(r.Ep)} · pendiente ${nf(r.E-r.Ep)}</td></tr></tfoot></table>
  <div style="padding:10px 14px;border-top:1px solid var(--line)"><button class="btn" data-act="lib-add" data-k="egr">${I.plus}Egreso</button></div></section>
  <section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Nota del mes</h3></div><div style="padding:0 16px 16px"><textarea class="in" rows="3" id="fd-${id}-nota" data-fd="${id}|nota|tx" placeholder="Qué pasó este mes: cliente nuevo, evento, atraso de pago, gasto extraordinario…">${esc(L.nota||'')}</textarea></div></section>
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost danger" data-act="lib-del">${S.admDel==='lib_'+m?'¿Borrar la planilla de este mes? Volvés al cálculo automático':'Borrar planilla de este mes'}</button></div>`;
}
function libNew(m,how){
  const id='lib_'+m,nid=p=>p+Math.random().toString(36).slice(2,7);let ing=[],egr=[];
  if(how==='prev'){const P=libOf(shiftM(m,-1))||{};
    ing=(P.ing||[]).filter(x=>x.tipo!=='proyecto'&&+x.monto>0).map(x=>({id:nid('i'),marca:x.marca,concepto:x.concepto,tipo:'fee',monto:+x.monto,estado:'pendiente',nota:''}));
    egr=(P.egr||[]).filter(x=>FIJAS.includes(x.cat||libCat(x.detalle))&&!/^iva|irp|ire/i.test(x.detalle||'')).map(x=>({id:nid('e'),detalle:x.detalle,cat:x.cat||libCat(x.detalle),monto:+x.monto||0,estado:'pendiente',fecha:'',nota:''}))}
  if(how==='base'){admMemo={};const inc=incomeLines(m).filter(x=>!x.hidden),exp=expenseLines(m).filter(x=>!x.hidden);
    ing=inc.map(x=>({id:nid('i'),marca:(byId(S.clients,x.clientId)||{}).name||'',concepto:x.concept,tipo:x.kind==='Fee mensual'?'fee':'proyecto',monto:x.amount,estado:x.status==='cobrado'?'cobrado':'pendiente',nota:''}));
    egr=exp.map(x=>({id:nid('e'),detalle:x.concept+(x.detail?' · '+x.detail:''),cat:x.kind==='Equipo'?'Equipo':libCat(x.concept),monto:x.amount,estado:x.status==='pagado'?'pagado':'pendiente',fecha:'',nota:''}))}
  fdPatch(id,{kind:'lib',month:m,ing,egr,nota:''},0);
}

/* ----- Proyección del año siguiente y cómo llegar a la meta ----- */
function proyCfg(y,D){
  const c=byId(S.fin,'_proy_'+y)||{};const fv=feesVivos(D);
  return {id:'_proy_'+y,fees:c.fees||Object.fromEntries(fv.map(x=>[x.k,{on:true,v:x.v}])),aumento:c.aumento??5,proyPct:c.proyPct??70,nuevos:c.nuevos??1,ticket:c.ticket??(fv.length?Math.round(fv.reduce((t,x)=>t+x.v,0)/fv.length/100000)*100000:3000000),
    paquete:c.paquete||'',costoFijo:c.costoFijo??costosFijosProm(D),sueldos:c.sueldos??5,costoVar:c.costoVar??costoVarPct(D),objetivo:c.objetivo??0,extra:c.extra||[]};
}
function proyCalc(y,D,c){
  const fees=Object.values(c.fees).filter(x=>x.on).reduce((t,x)=>t+(+x.v||0),0)*(1+(+c.aumento||0)/100);
  const proyMes=D.proy*(+c.proyPct||0)/100/12;
  const pk=c.paquete&&byId(S.fin,c.paquete);const pkK=pk?(String(pk.id).startsWith('cmb_')?cmbCalc(pk):{precio:+pk.precio||0,costo:+pk.costo||0}):null;
  const tk=pkK?pkK.precio:+c.ticket||0,tkC=pkK?pkK.costo:tk*(+c.costoVar||0)/100;
  const fijo=(+c.costoFijo||0)*(1+(+c.sueldos||0)/100);
  const extraI=(c.extra||[]).filter(x=>x.t==='i'),extraE=(c.extra||[]).filter(x=>x.t==='e');
  const R=yMonths(y).map((p,i)=>{const nuevos=(+c.nuevos||0)*(Math.floor(i/3)+1);const Iv=fees+proyMes+nuevos*tk+extraI.filter(x=>+x.mes===i+1||!+x.mes).reduce((t,x)=>t+(+x.v||0),0);
    const Ev=fijo+proyMes*(+c.costoVar||0)/100+nuevos*tkC+extraE.filter(x=>+x.mes===i+1||!+x.mes).reduce((t,x)=>t+(+x.v||0),0);return {p,nuevos,I:Iv,E:Ev,R:Iv-Ev}});
  const I=R.reduce((t,r)=>t+r.I,0),E=R.reduce((t,r)=>t+r.E,0);return {R,I,E,U:I-E,mg:I?(I-E)/I*100:0,fees,proyMes,tk,tkC,fijo,pk};
}
function admProy(m){
  const meta=+finCfg().meta||30,y0=+m.slice(0,4),D=yearData(y0),y=y0+1,c=proyCfg(y,D),P=proyCalc(y,D,c),id=c.id;
  const U0=D.I-D.E,obj=Math.max(+c.objetivo||0,P.I*meta/100),gap=obj-P.U;
  const gsIn=(f,v,w)=>`<span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="fd-${id}-${f}" data-fd="${id}|${f}|gs" value="${gsF(v)}" placeholder="0" ${w?`style="width:${w}"`:''}></span>`;
  const nIn=(f,v,a)=>`<input type="number" class="in" id="fd-${id}-${f}" data-fd="${id}|${f}|num" value="${esc(v)}" ${a||''}>`;
  const pkOpts=cmbList().map(x=>`<option value="${x.id}" ${c.paquete===x.id?'selected':''}>Combo ${esc(x.name)} · ${gs(cmbCalc(x).precio)}</option>`).join('')+srvList().filter(s=>/mes/i.test(s.unidad||'')).map(s=>`<option value="${s.id}" ${c.paquete===s.id?'selected':''}>${esc(s.name)} · ${gs(s.precio)}</option>`).join('');
  const ganN=P.tk-P.tkC,mesesProm=6.5;
  const nNeed=gap>0&&ganN>0?Math.ceil(gap/(ganN*mesesProm)):0,subir=gap>0&&P.fees?gap/(P.fees*12)*100:0,recorte=gap>0?gap/12:0;
  return `<div class="tools" style="margin-bottom:12px"><span class="hint">Proyección ${y} armada con los números reales de ${y0}. Cambiá los supuestos y todo se recalcula.</span></div>
  <div class="kstrip k6">
   <div class="panel kpi"><span class="n">${gs(P.I)}</span><span class="t">Ingresos ${y} proyectados · ${D.I?(P.I>=D.I?'+':'')+pct((P.I/D.I-1)*100)+' vs '+y0:''}</span></div>
   <div class="panel kpi"><span class="n">${gs(P.E)}</span><span class="t">Egresos ${y} proyectados</span></div>
   <div class="panel kpi ${P.U<0?'bad':''}"><span class="n">${gs(P.U)}</span><span class="t">Utilidad ${y} · en ${y0} fue ${gs(U0)}</span></div>
   <div class="panel kpi ${P.mg<meta?'bad':''}"><span class="n">${pct(P.mg)}</span><span class="t">Margen proyectado · meta ${meta}%</span></div>
   <div class="panel kpi"><span class="n">${gs(P.fees)}</span><span class="t">Fees fijos por mes</span></div>
   <div class="panel kpi ${P.fees<P.fijo?'warn':''}"><span class="n">${gs(P.fijo)}</span><span class="t">Costos fijos por mes${P.fees<P.fijo?' · los fees no alcanzan':''}</span></div>
  </div>
  <section class="panel" style="margin-bottom:16px"><div class="ph"><h3>Cómo llegar a la meta en ${y}</h3><span class="hint">Meta: ${meta}% de margen${+c.objetivo?` o ${gs(c.objetivo)} de utilidad`:''}</span></div>
   ${gap<=0?alHtml([{l:'ok',t:`Con estos supuestos ${y} cierra con ${pct(P.mg)} de margen`,d:`Utilidad proyectada ${gs(P.U)}, arriba del objetivo de ${gs(obj)}. Lo importante es sostener los fees y no perder clientes.`}])
   :alHtml([{l:'bad',t:`Faltan ${gs(gap)} de utilidad para llegar al objetivo (${gs(obj)})`,d:'Cualquiera de estos caminos, o una mezcla, cierra la brecha:'},
     {l:'warn',t:`Sumar ${nNeed} cliente${nNeed!==1?'s':''} nuevo${nNeed!==1?'s':''} ${P.pk?`con ${esc(P.pk.name)}`:`de ${gs(P.tk)}/mes`} en el primer semestre`,d:`Cada uno deja ${gs(ganN)} por mes de ganancia${P.pk?' (precio y costo del catálogo de Presupuestos)':` (con ${c.costoVar}% de costo)`}. Si entran a mitad de año, aportan unos 6 meses.`},
     {l:'warn',t:`Subir los fees actuales un ${pct(subir)} más`,d:`Sobre ${gs(P.fees)} por mes de fees. Conviene hacerlo en enero, con aviso y mostrando resultados.`},
     {l:'warn',t:`Bajar ${gs(recorte)} por mes de costos`,d:`Revisá freelancers fijos que no estén a full, herramientas y producción que no se cobra aparte. Los costos fijos proyectados son ${gs(P.fijo)} por mes.`},
     {l:'warn',t:'Cobrar la producción aparte en cada proyecto',d:`En ${y0} producción, comisiones y varios fueron ${gs(['Producción y freelancers','Comisiones','Regalos y varios'].reduce((t,k)=>t+(D.cats[k]||0),0))}. Si cada presupuesto los incluye con margen (pestaña Presupuestos te avisa), dejan de comerse la utilidad.`}])}</section>
  <div class="grid2" style="margin-bottom:16px"><section class="panel"><div class="ph"><h3>Fees que siguen en ${y}</h3><span class="hint">Destildá las marcas que creés que se van</span></div>
   <div class="rows">${Object.entries(c.fees).map(([k,x],i)=>`<div class="row" style="cursor:default;gap:10px"><label style="display:flex;gap:8px;align-items:center;flex:1"><input type="checkbox" data-pfee="${id}|${esc(k)}|on" ${x.on?'checked':''}> ${esc(k)}</label><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" style="width:150px;text-align:right" id="pf-${i}" data-pfee="${id}|${esc(k)}|v" value="${gsF(x.v)}" aria-label="Fee de ${esc(k)}"></span></div>`).join('')||'<div class="empty">No hay fees activos en la planilla.</div>'}
   <div class="row" style="cursor:default;gap:8px"><input class="in" id="pf-new-k" placeholder="Agregar marca que ya sabés que entra" style="flex:1"><span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="pf-new-v" placeholder="Fee" style="width:130px"></span><button class="btn" data-act="pf-add">${I.plus}</button></div></div></section>
  <section class="panel"><div class="ph"><h3>Supuestos</h3></div><div class="tcgrid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
   <div class="f"><label for="fd-${id}-aumento">Aumento de fees (%)</label>${nIn('aumento',c.aumento,'min="0" max="100" step="0.5"')}</div>
   <div class="f"><label for="fd-${id}-proyPct">Proyectos y eventos (% de lo de ${y0})</label>${nIn('proyPct',c.proyPct,'min="0" max="300"')}<span class="hint">${y0}: ${gs(D.proy)} en el año</span></div>
   <div class="f"><label for="fd-${id}-nuevos">Clientes nuevos por trimestre</label>${nIn('nuevos',c.nuevos,'min="0" max="10"')}</div>
   <div class="f"><label for="fd-${id}-paquete">Paquete de los clientes nuevos</label><select class="in" id="fd-${id}-paquete" data-fd="${id}|paquete|tx"><option value="">Fee promedio (escribilo abajo)</option>${pkOpts}</select></div>
   ${c.paquete?'':`<div class="f"><label for="fd-${id}-ticket">Fee de cada cliente nuevo</label>${gsIn('ticket',c.ticket)}</div>`}
   <div class="f"><label for="fd-${id}-costoFijo">Costos fijos por mes (hoy)</label>${gsIn('costoFijo',c.costoFijo)}<span class="hint">Promedio de los últimos 3 meses: equipo, socias, herramientas, contadora e impuestos</span></div>
   <div class="f"><label for="fd-${id}-sueldos">Aumento de sueldos y costos (%)</label>${nIn('sueldos',c.sueldos,'min="0" max="100" step="0.5"')}</div>
   <div class="f"><label for="fd-${id}-costoVar">Costo de producción de proyectos (%)</label>${nIn('costoVar',c.costoVar,'min="0" max="100"')}<span class="hint">En ${y0}: ${costoVarPct(D)}% de lo facturado en proyectos</span></div>
   <div class="f"><label for="fd-${id}-objetivo">Utilidad objetivo ${y} (opcional)</label>${gsIn('objetivo',c.objetivo)}</div>
  </div></section></div>
  <section class="panel tbl adm"><table style="min-width:900px"><thead><tr><th>Mes ${y}</th><th class="n">Clientes nuevos</th><th class="n">Ingresos</th><th class="n">Egresos</th><th class="n">Utilidad</th><th class="n">Margen</th><th class="n">${y0} real</th></tr></thead><tbody>
   ${P.R.map((r,i)=>{const o=D.R[i];return `<tr><td class="cn">${MESL[i]}</td><td class="n">${r.nuevos||''}</td><td class="n money">${nf(r.I)}</td><td class="n money">${nf(r.E)}</td><td class="n money" style="color:${r.R<0?'var(--bad)':'var(--ok)'}">${nf(r.R)}</td><td class="n"><span class="mg mgt ${r.I&&r.R/r.I*100<meta?'bad':'ok'}">${r.I?pct(r.R/r.I*100):'—'}</span></td><td class="n money hint">${o&&(o.I||o.E)?nf(o.R):''}</td></tr>`}).join('')}
  </tbody><tfoot><tr><td>Total ${y}</td><td></td><td class="n">${nf(P.I)}</td><td class="n">${nf(P.E)}</td><td class="n">${nf(P.U)}</td><td class="n">${pct(P.mg)}</td><td class="n">${nf(U0)}</td></tr></tfoot></table></section>
  <p class="hint" style="margin-top:10px">Cómo se calcula: fees que siguen × (1 + aumento) todos los meses; proyectos repartidos en partes iguales con su costo de producción; clientes nuevos que entran al inicio de cada trimestre; costos fijos con el aumento de sueldos. Es una guía para decidir, no una promesa: cargá las planillas de ${y} y comparalo mes a mes en el Tablero.</p>`;
}

/* ----- Acciones y cambios de esta parte ----- */
function libAct(a,el){
  const m=S.admMonth||TODAY().slice(0,7),id='lib_'+m,L=libOf(m);
  switch(a){
    case 'lib-new':libNew(m,el.dataset.t);toast('Planilla de '+fmonth(m).toLowerCase()+' creada');render();return true;
    case 'lib-add':{if(!L)return true;const k=el.dataset.k,nid=(k==='ing'?'i':'e')+Date.now().toString(36);
      const row=k==='ing'?{id:nid,marca:'',concepto:'',tipo:'fee',monto:0,estado:'pendiente',nota:''}:{id:nid,detalle:'',cat:'Otros',monto:0,estado:'pendiente',fecha:'',nota:''};
      fdPatch(id,{[k]:(L[k]||[]).concat([row])},0);render();setTimeout(()=>{const e=document.getElementById(`lb-${k}-${k==='ing'?'marca':'detalle'}-${(L[k]||[]).length}`);e&&e.focus()},60);return true}
    case 'lib-rm':{if(!L)return true;const k=el.dataset.k;fdPatch(id,{[k]:(L[k]||[]).filter((_,i)=>i!==+el.dataset.i)},0);render();return true}
    case 'lib-del':if(S.admDel!==id){S.admDel=id;render();return true}S.admDel=null;fdDel(id);toast('Planilla borrada: el mes vuelve al cálculo automático');render();return true;
    case 'pf-add':{const y=+m.slice(0,4)+1,D=yearData(+m.slice(0,4)),c=proyCfg(y,D);const k=(document.getElementById('pf-new-k')||{}).value||'',v=gsP((document.getElementById('pf-new-v')||{}).value);
      if(!k.trim()||!v){toast('Escribí la marca y el fee.',1);return true}fdPatch(c.id,{fees:Object.assign({},c.fees,{[k.trim()]:{on:true,v}})},0);render();return true}
  }
  return false;
}
function libChange(el){
  if(el.dataset.lib){const [id,k,i,f,t]=el.dataset.lib.split('|');const L=byId(S.fin,id);if(!L)return true;let v=t==='gs'?gsP(el.value):el.value.trim();
    const rows=(L[k]||[]).map((x,j)=>{if(j!==+i)return x;const o=Object.assign({},x,{[f]:v});if(k==='egr'&&f==='detalle'&&(!x.cat||x.cat===libCat(x.detalle)||x.cat==='Otros'))o.cat=libCat(v);return o});
    fdPatch(id,{[k]:rows},0);render();return true}
  if(el.dataset.pfee){const [id,k,f]=el.dataset.pfee.split('|');const y=+id.slice(6),c=proyCfg(y,yearData(y-1));const cur=Object.assign({on:true,v:0},c.fees[k]||{});
    cur[f]=f==='on'?el.checked:gsP(el.value);fdPatch(id,{fees:Object.assign({},c.fees,{[k]:cur})},0);render();return true}
  return false;
}
