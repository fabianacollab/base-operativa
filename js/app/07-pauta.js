/* Base · 07-pauta — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ===== Pauta (módulo nuevo) =====
   Lee las tablas pauta_* de Supabase (ver supabase/pauta/). El robot "pauta-sync" trae los
   números de Meta Ads (API oficial, solo lectura) cada hora. Mientras no haya cuentas
   conectadas, o si las tablas todavía no están instaladas, muestra DATOS DE EJEMPLO. */
const PZ_OBJ={auto:'Automático',mensajes:'conversaciones',leads:'leads (formulario)',registros:'registros web',ventas:'compras',visitas:'visitas a la web',perfil:'visitas al perfil de Instagram',clics:'clics en el enlace',llamadas:'llamadas',turnos:'turnos',interacciones:'interacciones',thruplay:'ThruPlay (video)',reproducciones:'reproducciones de video',seguidores:'seguidores',alcance:'alcance',carrito:'agregados al carrito',pago:'pagos iniciados',contenido:'vistas de contenido',conversiones:'conversiones (Google/TikTok)'};
S.pz={state:'idle',cuentas:[],met:[],ventas:[],err:'',del:null,busy:false,sel:'mes',cDesde:'',cHasta:'',sinRango:false,presOk:null,ads:[],adf:'todos',adc:'',adAll:false};
const pzPer=()=>TODAY().slice(0,7);
// Objetivos de una cuenta: la lista guardada (2 o más, ej. formularios + marca) o el objetivo único de siempre.
const pzObjs=c=>Array.isArray(c.objetivos)&&c.objetivos.length?c.objetivos:[{tipo:c.objetivo,meta:c.meta,presupuesto:c.presupuesto}];
// Nombre de cada tipo de resultado (singular, plural). Cada campaña cuenta el suyo, como en el Administrador de anuncios.
const PZ_TIPO={mensajes:['conversación','conversaciones'],leads:['lead','leads'],registros:['registro','registros'],ventas:['compra','compras'],turnos:['turno','turnos'],llamadas:['llamada','llamadas'],visitas:['visita','visitas'],perfil:['visita al perfil','visitas al perfil'],clics:['clic en el enlace','clics en el enlace'],interacciones:['interacción','interacciones'],thruplay:['ThruPlay','ThruPlays'],reproducciones:['reproducción','reproducciones'],seguidores:['seguidor','seguidores'],alcance:['persona alcanzada','personas alcanzadas'],carrito:['agregado al carrito','agregados al carrito'],pago:['pago iniciado','pagos iniciados'],contenido:['vista de contenido','vistas de contenido'],conversiones:['conversión','conversiones']};
const pzRes=(n,t)=>{const l=PZ_TIPO[t]||[t||'resultado',t||'resultados'];return pzNum(n)+' '+(Math.round(n)===1?l[0]:l[1])};
const pzDesg=o=>Object.entries(o||{}).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).map(([t,v])=>pzRes(v,t)).join(' · ');
/* ----- Períodos: hoy, semana, mes, trimestre, meses anteriores o fechas a elección ----- */
const pzD=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const pzAdd=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const pzFecha=s=>{const d=pzD(s);return `${d.getDate()} ${MESL[d.getMonth()].slice(0,3).toLowerCase()}${d.getFullYear()!==pzD(TODAY()).getFullYear()?' '+d.getFullYear():''}`};
function pzRangos(){
  const t=pzD(TODAY()),Y=t.getFullYear(),M=t.getMonth(),dw=(t.getDay()+6)%7,q=Math.floor(M/3)*3;
  return [['mes','Este mes',new Date(Y,M,1),t],['hoy','Hoy',t,t],['ayer','Ayer',pzAdd(t,-1),pzAdd(t,-1)],
    ['7d','Últimos 7 días',pzAdd(t,-6),t],['30d','Últimos 30 días',pzAdd(t,-29),t],
    ['sem','Esta semana',pzAdd(t,-dw),t],['sem_ant','Semana pasada',pzAdd(t,-dw-7),pzAdd(t,-dw-1)],
    ['trim','Este trimestre',new Date(Y,q,1),t],['trim_ant','Trimestre pasado',new Date(Y,q-3,1),new Date(Y,q,0)],
    ['anio','Este año',new Date(Y,0,1),t]].map(([k,l,a,b])=>({k,l,desde:iso(a),hasta:iso(b)}));
}
function pzMeses(){const t=pzD(TODAY());return Array.from({length:12},(_,i)=>{const d=new Date(t.getFullYear(),t.getMonth()-1-i,1);const p=iso(d).slice(0,7);return {k:'m:'+p,l:fmonth(p),p}})}
// Período elegido: {label, desde, hasta, modo ('actual' = mes en curso, 'mes' = mes cerrado, 'rango' = otro), periodo, meses}
function pzRango(){
  const hoy=TODAY(),cur=pzPer();let r;
  if(S.pz.sel.startsWith('m:')){const p=S.pz.sel.slice(2);const [y,m]=p.split('-').map(Number);r={label:fmonth(p),desde:p+'-01',hasta:iso(new Date(y,m,0)),periodo:p}}
  else if(S.pz.sel==='custom'){let a=S.pz.cDesde||hoy,b=S.pz.cHasta||hoy;if(a>b)[a,b]=[b,a];r={label:`${pzFecha(a)} al ${pzFecha(b)}`,desde:a,hasta:b}}
  else{const x=pzRangos().find(x=>x.k===S.pz.sel)||pzRangos()[0];r={label:x.l,desde:x.desde,hasta:x.hasta};if(x.k==='mes')r.periodo=cur}
  if(r.hasta>hoy)r.hasta=hoy;
  r.modo=r.periodo?(r.periodo===cur?'actual':'mes'):'rango';
  // Meses enteros dentro del período (para sumar las ventas que se cargan por mes)
  const ms=[];for(let d=pzD(r.desde.slice(0,7)+'-01');iso(d)<=r.hasta;d=new Date(d.getFullYear(),d.getMonth()+1,1)){
    const p=iso(d).slice(0,7),fin=iso(new Date(d.getFullYear(),d.getMonth()+1,0));if(iso(d)>=r.desde&&(fin<=r.hasta||(p===cur&&r.hasta===hoy)))ms.push(p)}
  r.meses=r.periodo?[r.periodo]:ms;
  r.dias=Math.round((pzD(r.hasta)-pzD(r.desde))/864e5)+1;
  return r;
}
// Mes cuyas ventas se editan abajo: el mes elegido, o el actual si el período no es un mes.
const pzEditPer=()=>{const r=pzRango();return r.periodo||pzPer()};
// Cuentas del mismo cliente (ej. Tío Mono con 3 cuentas publicitarias): se ven juntas en un solo tablero
function pzGrupo(c){if(!c)return [];const cs=(S.pz.cuentas||[]).filter(x=>x.activo!==false);const g=c.client_id?cs.filter(x=>x.client_id===c.client_id):[];return g.length?g:[c]}
function pzCliSel(){const cs=(S.pz.cuentas||[]).slice().sort((a,b)=>String(a.cliente).localeCompare(String(b.cliente)));
  const cur=pzGrupo(cs.find(x=>x.cuenta_id===S.pz.det)).map(x=>x.cuenta_id),vis=new Set();
  const ops=cs.filter(c=>{const k=c.client_id||c.cuenta_id;if(vis.has(k))return false;vis.add(k);return true}).map(c=>{const g=pzGrupo(c),f=g[0]||c;
    return `<option value="${esc(f.cuenta_id)}" ${cur.includes(f.cuenta_id)?'selected':''}>${esc(c.cliente)}${g.length>1?` · ${g.length} cuentas`:''}</option>`});
  return `<select class="in" id="pz-cli" data-pz="1" aria-label="Cliente"><option value="">Todos los clientes</option>${ops.join('')}</select>`}
function pzPeriod(el){
  if(el.id==='pz-mon'||el.id==='pz-tc'){if(el.id==='pz-mon')S.pz.ver=el.value==='USD'?'USD':'PYG';else{const t=pzParse(el.value);if(t>0)S.pz.tc=t}
    try{localStorage.setItem('pz-ver',S.pz.ver);localStorage.setItem('pz-tc',String(S.pz.tc))}catch(e){}render();return}
  if(el.id==='pz-cli'){S.pz.det=el.value||null;S.pz.inf=null;S.pz.infK=null;if(S.pz.det)pzInforme();render();window.scrollTo(0,0);return}
  if(el.id==='pz-adf'||el.id==='pz-adc'){S.pz[el.id==='pz-adf'?'adf':'adc']=el.value;S.pz.adAll=false;render();return}
  if(el.id==='pz-per'){S.pz.sel=el.value;if(el.value==='custom'&&!S.pz.cDesde){S.pz.cDesde=pzPer()+'-01';S.pz.cHasta=TODAY()}}
  if(el.id==='pz-desde')S.pz.cDesde=el.value;
  if(el.id==='pz-hasta')S.pz.cHasta=el.value;
  S.pz.presOk=null;pzLoad();if(S.pz.det){S.pz.inf=null;pzInforme()}
}
async function pzLoad(){
  if(!window.BO||!BO.pauta){S.pz.state='missing';return}
  if(S.pz.state!=='ok')S.pz.state='loading';
  try{const r=await BO.pauta.load(pzRango(),pzEditPer());Object.assign(S.pz,r,{state:'ok',err:''})}
  catch(e){S.pz.state=/PGRST205|42P01|does not exist|schema cache/i.test((e&&(e.code+' '+e.message))||'')?'missing':'error';S.pz.err=(e&&e.message)||''}
  if(S.view==='pauta')render();
}
/* Moneda para ver Pauta: Gs. o US$ (cada usuario elige; se guarda en este navegador).
   Cada cuenta trae su moneda de Meta; si es otra, se convierte con la cotización cargada (1 US$ = Gs. X). */
const pzLS=(k,v)=>{try{return localStorage.getItem(k)||v}catch(e){return v}};
S.pz.ver=pzLS('pz-ver','PYG');S.pz.tc=+pzLS('pz-tc',0)||6000;
const pzMon=c=>c==='USD'?'USD':'PYG';
function pzConv(n,cur){n=+n||0;const de=pzMon(cur),a=S.pz.ver;return de===a?n:a==='PYG'?n*S.pz.tc:n/S.pz.tc}
function pzMoney(n,cur,d=0){const v=pzConv(n,cur);return S.pz.ver==='PYG'?gs(Math.round(v)):usd(v,Math.abs(v)<1000&&(d||pzMon(cur)!=='USD')?2:d)}
function pzMonSel(){return `<select class="in" id="pz-mon" data-pz="1" aria-label="Moneda" title="Ver los montos en guaraníes o en dólares"><option value="PYG" ${S.pz.ver==='PYG'?'selected':''}>Ver en Gs.</option><option value="USD" ${S.pz.ver==='USD'?'selected':''}>Ver en US$</option></select>`+
  ((S.pz.cuentas||[]).some(c=>pzMon(c.moneda)!==S.pz.ver)?`<label class="pz-tc hint">1 US$ = Gs. <input class="in" id="pz-tc" data-pz="1" type="text" inputmode="numeric" value="${pzNum(S.pz.tc)}" aria-label="Cotización del dólar en guaraníes"></label>`:'')}
// Montos: acepta "2.500.000", "2500000" o "1.500,50"
const pzParse=s=>{s=String(s||'').trim();if(s==='')return null;const n=Number(s.replace(/[^\d,.-]/g,'').replace(/\./g,'').replace(',','.'));return isFinite(n)?n:null};
function pzAgo(t){if(!t)return 'todavía sin datos';const m=Math.round((Date.now()-new Date(t).getTime())/60000);return m<1?'recién':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} días`}
const PZ_DEMO={
  clients:[
    // sales/revenue = ventas reales esperadas en el mes completo (las carga el cliente)
    // perf = qué tan bien rinde respecto a lo esperado a esta altura del mes; pace = qué tan rápido gasta
    {name:'Café Aurora',goal:'mensajes de WhatsApp',target:500,perf:1.11,budget:1500,pace:1.02,sales:96,revenue:3700,ficha:90},
    {name:'Inmobiliaria Río',goal:'leads calificados',target:150,perf:.86,budget:3000,pace:1.09,sales:4,revenue:11200,ficha:60},
    {name:'Clínica Norte',goal:'turnos agendados',target:80,perf:.97,budget:1400,pace:1.08,sales:41,revenue:4100,ficha:40},
    {name:'Moda Lúa',goal:'ventas online',target:220,perf:1.05,budget:1600,pace:1.26,sales:73,revenue:6230,ficha:85},
    {name:'Ferretería Central',goal:'llamadas',target:150,perf:1.2,budget:1300,pace:.68,sales:0,revenue:0,ficha:20}
  ],
  camps:[
    {name:'Desayunos · mensajes',client:'Café Aurora',spend:410,ctr:3.1,freq:2.1,cpa:2.1,read:['Escalar','ok']},
    {name:'Colección verano · ventas',client:'Moda Lúa',spend:380,ctr:1.9,freq:1.8,cpa:15.2,read:['Escalar','ok']},
    {name:'Turnos · dermatología',client:'Clínica Norte',spend:340,ctr:2.2,freq:2.6,cpa:22.6,read:['Revisar','warn']},
    {name:'Proyecto Luque · leads',client:'Inmobiliaria Río',spend:720,ctr:.9,freq:3.8,cpa:31,read:['Cambiar público','bad']},
    {name:'Video promo',client:'Café Aurora',spend:160,ctr:1.2,freq:4.2,cpa:4.4,read:['Renovar creativo','bad']}
  ]
};
const usd=(n,d=0)=>'US$ '+(Number(n)||0).toLocaleString('es-PY',{minimumFractionDigits:d,maximumFractionDigits:d});
const pzNum=(n,d=0)=>(Number(n)||0).toLocaleString('es-PY',{minimumFractionDigits:d,maximumFractionDigits:d});
function pzMonth(r){const d=new Date();const days=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();r=r||{modo:'actual'};
  if(r.modo==='actual')return {modo:'actual',day:d.getDate(),days,frac:d.getDate()/days};
  return {modo:r.modo,day:r.dias,days:r.dias,frac:1}}
// Cálculo central: sirve igual con datos de ejemplo o reales (done = logrado, spent = gastado).
function pzCalc(c,m){
  const done=c.done!=null?c.done:Math.round(c.target*m.frac*c.perf);
  const spent=c.spent!=null?c.spent:Math.round(c.budget*m.frac*c.pace);
  const forecast=Math.round(done/m.frac);
  const fc=m.modo==='rango'?['info','']:!c.target?['info','Sin meta cargada']
    :m.modo==='mes'?(done>=c.target?['ok','Cumplió la meta']:['bad',`No llegó: faltaron ${pzNum(c.target-done)}`])
    :forecast>=c.target?['ok','Supera la meta']:forecast>=c.target*.95?['warn',`Justo, faltan ${pzNum(c.target-forecast)}`]:['bad',`No llega: faltan ${pzNum(c.target-forecast)}`];
  const ratio=c.budget?spent/(c.budget*m.frac):1;
  const runOut=ratio>1.15?Math.max(1,Math.min(m.days,Math.floor(c.budget/(spent/m.day)))):null;
  const pace=m.modo==='rango'?['info','']:!c.budget?['info','Sin presupuesto cargado']
    :m.modo==='mes'?(ratio>1.05?['warn',`Se pasó ${Math.round((ratio-1)*100)}% del presupuesto`]:ratio<.85?['info',`Sobraron ${pzMoney(c.budget-spent,c.moneda)}`]:['ok','Dentro del presupuesto'])
    :ratio>1.15?['bad',`Rápido: se agota el día ${runOut}`]:ratio>1.05?['warn','Algo rápido']:ratio<.85?['info',`Lento: sobrarían ${pzMoney(c.budget-spent/m.frac,c.moneda)}`]:['ok','En línea'];
  const sales=c.salesDone!=null?c.salesDone:Math.round(c.sales*m.frac*c.perf),revenue=c.revenueDone!=null?c.revenueDone:Math.round(c.revenue*m.frac*c.perf);
  const sAll=c.spentAll!=null?c.spentAll:spent;const roas=sAll?revenue/sAll:0;
  let health=100;
  if(m.modo==='rango'){}else if(fc[0]==='bad')health-=35;else if(fc[0]==='warn')health-=15;
  if(pace[0]==='bad')health-=20;else if(pace[0]==='warn')health-=8;else if(pace[0]==='info')health-=5;
  if(!sales&&!c.noSales)health-=6;if(c.ficha!=null&&c.ficha<50)health-=8;if(c.error)health-=25;
  return {...c,sales,revenue,done,spent,forecast,fc,pace,ratio,roas,health:Math.max(0,health),cps:sales?sAll/sales:null,cpr:done?(c.mainSpent!=null?c.mainSpent:spent)/done:null};
}
function pzAlerts(rows,m,camps){
  const a=[];
  rows.forEach(r=>{
    if(r.error)a.push(['bad','Urgente','No se pudieron traer los datos de Meta',r.name,r.error]);
    if(m.modo!=='actual')return;
    if(r.fc[0]==='bad')a.push(['bad','Urgente',`No llega a la meta: cierre estimado ${pzNum(r.forecast)} de ${pzNum(r.target)} ${r.goal}`,r.name+(r.obj?' · '+r.goal:''),'Pronóstico de cierre de mes']);
    if(r.pace[0]==='bad')a.push(['bad','Urgente',r.pace[1].replace('Rápido: se agota','El presupuesto se agota'),r.name+(r.obj?' · '+r.goal:''),'Ritmo de gasto']);
    if(r.pace[0]==='info'&&r.budget)a.push(['warn','Revisar',r.pace[1].replace('Lento: s','S')+' a fin de mes',r.name+(r.obj?' · '+r.goal:''),'Ritmo de gasto']);
    if(!r.sales&&!r.noSales)a.push(['warn','Revisar','Faltan las ventas reales del mes',r.name,'Pedirle al cliente cuántas ventas cerró']);
  });
  const cli=Object.fromEntries(S.pz.state==='ok'?S.pz.cuentas.filter(c=>c.activo!==false).map(c=>[c.cuenta_id,c.cliente]):[]);
  (S.pz.state==='ok'?S.pz.ads||[]:[]).filter(x=>cli[x.cuenta_id]).forEach(x=>{const vivo=x.estado_campana!=='PAUSED'&&!['PAUSED','ADSET_PAUSED','CAMPAIGN_PAUSED'].includes(x.estado_conjunto);
    if(x.estado==='DISAPPROVED'&&vivo)a.push(['bad','Urgente',`Anuncio rechazado: ${x.nombre||x.ad_id}`,cli[x.cuenta_id],x.motivo||'Revisar en el Administrador de anuncios']);
    if(x.estado==='WITH_ISSUES'&&vivo)a.push(['warn','Revisar',`Anuncio con problemas: ${x.nombre||x.ad_id}`,cli[x.cuenta_id],'Meta marca un problema de entrega; revisar en el Administrador de anuncios']);
    if(x.estado==='PENDING_BILLING_INFO')a.push(['bad','Urgente','Falta medio de pago en la cuenta',cli[x.cuenta_id],x.nombre||'']);});
  if(m.modo==='actual')camps.filter(c=>c.freq>3).forEach(c=>a.push(['warn','Revisar',`Creativo con fatiga (frecuencia ${pzNum(c.freq,1)})`,c.client,c.name]));
  return a.sort((x,y)=>(x[0]==='bad'?0:1)-(y[0]==='bad'?0:1));
}
function pzData(m){
  const real=S.pz.state==='ok'&&S.pz.cuentas.some(c=>c.activo!==false);
  if(!real)return {real,rows:PZ_DEMO.clients.map(c=>pzCalc(c,m)),camps:PZ_DEMO.camps,cur:'USD'};
  const cs=S.pz.cuentas.filter(c=>c.activo!==false);
  const rows=cs.flatMap(c=>{const acc=S.pz.met.find(x=>x.cuenta_id===c.cuenta_id&&x.nivel==='cuenta')||{};
    // Resultados por tipo, sumando las campañas (registros, visitas, mensajes…). El objetivo de la cuenta es el principal.
    const ms=S.pz.met.filter(x=>x.cuenta_id===c.cuenta_id&&x.nivel==='campana');const conTipo=ms.some(x=>x.tipo);const byT={};
    ms.forEach(x=>{const t=x.tipo||(PZ_TIPO[c.objetivo]?c.objetivo:'mensajes');const o=byT[t]||(byT[t]={res:0,gasto:0});o.res+=+x.resultados||0;o.gasto+=+x.gasto||0});
    // Objetivo "Automático": el tipo de resultado donde más se invirtió
    const obj=PZ_TIPO[c.objetivo]?c.objetivo:((Object.entries(byT).sort((a,b)=>b[1].gasto-a[1].gasto)[0]||[])[0]||(acc.tipo)||'mensajes');
    const main=byT[obj]||{res:0,gasto:0};const otros=Object.fromEntries(Object.entries(byT).filter(([t,o])=>t!==obj&&o.res>0).map(([t,o])=>[t,o.res]));const r=pzRango();const vs=S.pz.ventas.filter(x=>x.cuenta===c.id&&r.meses.includes(x.periodo));const v={ventas:vs.reduce((a,x)=>a+(+x.ventas||0),0),ingresos:vs.reduce((a,x)=>a+(+x.ingresos||0),0)};
    // Varios objetivos (ej. 70 % formularios + 30 % marca): una fila por objetivo, cada una con las campañas de su tipo
    const ob=pzObjs(c);
    if(ob.length>1){const mis=new Set(ob.map(o=>o.tipo));const fuera=Object.fromEntries(Object.entries(byT).filter(([t,o])=>!mis.has(t)&&o.res>0).map(([t,o])=>[t,o.res]));
      return ob.map((o,i)=>{const b=byT[o.tipo]||{res:0,gasto:0};const pct=+c.presupuesto&&+o.presupuesto?Math.round(o.presupuesto/c.presupuesto*100):null;
        return pzCalc({cid:c.cuenta_id,red:c.red||'meta',name:c.cliente,obj:{i,n:ob.length,pct},goal:PZ_OBJ[o.tipo]||o.tipo,target:+o.meta||0,budget:+o.presupuesto||0,done:b.res,spent:b.gasto,spentAll:i===0?+acc.gasto||0:0,
          salesDone:i===0?+v.ventas||0:0,revenueDone:i===0?+v.ingresos||0:0,noSales:i>0,ficha:null,moneda:c.moneda,sync:c.ultimo_sync,error:i===0?c.ultimo_error:null,tipo:o.tipo,otros:i===0?fuera:{},mainSpent:b.gasto},m)})}
    return pzCalc({cid:c.cuenta_id,red:c.red||'meta',name:c.cliente,goal:(PZ_OBJ[obj]||obj)+(PZ_TIPO[c.objetivo]?'':' (auto)'),target:+c.meta||0,budget:+c.presupuesto||0,done:conTipo?main.res:+acc.resultados||0,spent:+acc.gasto||0,salesDone:+v.ventas||0,revenueDone:+v.ingresos||0,ficha:null,moneda:c.moneda,sync:c.ultimo_sync,error:c.ultimo_error,tipo:obj,otros,mainSpent:conTipo?main.gasto:null},m)});
  const camps=[];
  cs.forEach(c=>{const ms=S.pz.met.filter(x=>x.cuenta_id===c.cuenta_id&&x.nivel==='campana'&&+x.gasto>0);
    // costo promedio por tipo de resultado (no se mezclan visitas con registros)
    const avgT=t=>{const g=ms.filter(x=>(x.tipo||(PZ_TIPO[c.objetivo]?c.objetivo:'mensajes'))===t);const tr=g.reduce((a,x)=>a+ +x.resultados,0);return tr?g.reduce((a,x)=>a+ +x.gasto,0)/tr:null};
    ms.forEach(x=>{const tipo=x.tipo||(PZ_TIPO[c.objetivo]?c.objetivo:'mensajes'),avg=avgT(tipo);const cpa=+x.resultados?x.gasto/x.resultados:null;const f=+x.frecuencia||0;
      const read=f>3&&m.modo==='actual'?['Fatiga: renovar creativo','bad']:!cpa?['Sin resultados','bad']:avg&&cpa>avg*1.3?['Revisar','warn']:avg&&cpa<avg*.8?['Escalar','ok']:['Mantener','info'];
      camps.push({id:x.item_id,cuenta:c.cuenta_id,name:x.nombre,client:c.cliente,res:+x.resultados||0,tipo,spend:+x.gasto,ctr:+x.ctr||0,freq:f,cpa,read,cur:c.moneda})})});
  camps.sort((a,b)=>b.spend-a.spend);
  return {real,rows,camps:camps.slice(0,10),cur:(cs[0]&&cs[0].moneda)||'USD'};
}
/* ===== Pauta: informe completo de un cliente ===== */
const PZ_RED={meta:'Meta Ads',google:'Google Ads',tiktok:'TikTok Ads'};
const PZ_PLAT={facebook:'Facebook',instagram:'Instagram',audience_network:'Audience Network',messenger:'Messenger',threads:'Threads',whatsapp:'WhatsApp'};
const PZ_GEN={male:'Hombres',female:'Mujeres',unknown:'Sin dato'};
async function pzInforme(){
  const id=S.pz.det,c=(S.pz.cuentas||[]).find(x=>x.cuenta_id===id);if(!c)return;
  const R=pzRango(),k=id+'|'+R.desde+'|'+R.hasta;if(S.pz.infK===k&&(S.pz.inf||S.pz.infBusy))return;
  S.pz.infK=k;S.pz.infBusy=true;S.pz.infErr='';
  const g=pzGrupo(c),cid=c.client_id||c.cliente_id||null;
  try{if(g.length<2)S.pz.inf=await BO.pauta.informe(id,R.desde,R.hasta,cid);
    else{const rs=await Promise.all(g.map((x,i)=>BO.pauta.informe(x.cuenta_id,R.desde,R.hasta,i?null:cid).then(d=>({x,d})).catch(e=>({x,err:(e&&e.message)||'Error'}))));
      const ok=rs.filter(r=>r.d&&r.d.total);if(!ok.length)throw new Error(rs.map(r=>r.x.cuenta_id+': '+r.err).join(' · '));
      S.pz.inf=pzJuntar(ok,rs.filter(r=>!r.d||!r.d.total))}}catch(e){S.pz.inf=null;S.pz.infErr=(e&&e.message)||'Error'}
  try{S.pz.reps=c.client_id&&BO.pauta.reportes?await BO.pauta.reportes(c.client_id):null}catch(e){S.pz.reps=null}
  S.pz.infBusy=false;if(S.view==='pauta'&&S.pz.det===id)render();
}
/* ----- Varias cuentas de un cliente: suma los informes en uno ----- */
function pzMet(list){// list: métricas (gasto, impresiones, clics, resultados, costo_tipo…) ya en la misma moneda
  let g=0,imp=0,cl=0,en=0,val=0,alc=0,hayAlc=false;const res={},gt={};
  list.forEach(m=>{if(!m)return;g+=+m.gasto||0;imp+=+m.impresiones||0;cl+=+m.clics||0;en+=+m.clics_enlace||0;val+=+m.valor_compras||0;
    if(m.alcance!=null){alc+=+m.alcance||0;hayAlc=true}
    Object.entries(m.resultados||{}).forEach(([t,n])=>{res[t]=(res[t]||0)+(+n||0);gt[t]=(gt[t]||0)+(+n||0)*(+(m.costo_tipo||{})[t]||0)})});
  const r2=x=>Math.round(x*100)/100;
  const tipo=(Object.entries(gt).sort((a,b)=>b[1]-a[1])[0]||[])[0]||((list.find(m=>m&&m.principal)||{}).principal||{}).tipo||'';
  const n=res[tipo]||0;
  return {gasto:g,impresiones:imp,alcance:hayAlc?alc:null,frecuencia:hayAlc&&alc?r2(imp/alc):null,clics:cl,clics_enlace:en,ctr:imp?r2(cl/imp*100):null,ctr_enlace:imp?r2(en/imp*100):null,
    cpm:imp?g/imp*1000:null,cpc:cl?g/cl:null,cpc_enlace:en?g/en:null,valor_compras:val,roas:g&&val?r2(val/g):null,
    resultados:res,costo_tipo:Object.fromEntries(Object.entries(res).filter(([,v])=>v>0).map(([t,v])=>[t,(gt[t]||0)/v])),principal:tipo?{tipo,n,costo:n?(gt[tipo]||0)/n:null}:null};
}
function pzJuntar(ok,fallas){
  const cur=ok[0].d.moneda||ok[0].x.moneda||'PYG';
  // Pasar montos a la moneda de la primera cuenta si alguna es distinta (usa la cotización de Pauta)
  const k=d=>{const m=d.moneda||'PYG';return m===cur?1:(pzMon(m)==='USD'&&pzMon(cur)==='PYG'?S.pz.tc:1/S.pz.tc)};
  const conv=(m,f)=>m&&f!==1?Object.assign({},m,{gasto:(+m.gasto||0)*f,valor_compras:(+m.valor_compras||0)*f,costo_tipo:Object.fromEntries(Object.entries(m.costo_tipo||{}).map(([t,v])=>[t,v*f]))}):m;
  const L=ok.map(({x,d})=>({x,d,f:k(d)}));
  const filas=key=>L.flatMap(({x,d,f})=>(d[key]||[]).map(r=>Object.assign(conv(r,f),{cuenta:x.cuenta_id})));
  const agrupar=key=>{const m={};filas(key).forEach(r=>{(m[r.clave]=m[r.clave]||[]).push(r)});return Object.entries(m).map(([clave,rs])=>Object.assign(pzMet(rs),{clave}))};
  const lista=key=>filas(key).map(r=>{const p=pzMet([r]);return Object.assign({},r,{cpm:p.cpm,cpc:p.cpc,cpc_enlace:p.cpc_enlace,principal:r.principal&&Object.assign({},r.principal,{costo:r.principal.n?(r.principal.costo||0)*(L.find(l=>l.x.cuenta_id===r.cuenta)||{f:1}).f:null})})}).sort((a,b)=>(+b.gasto||0)-(+a.gasto||0));
  const D=ok[0].d;
  return {red:D.red,cliente:D.cliente,moneda:cur,desde:D.desde,hasta:D.hasta,dias:D.dias,anterior_periodo:D.anterior_periodo,
    cuentas:ok.map(o=>o.x.cuenta_id),fallas:fallas.map(r=>({cuenta_id:r.x.cuenta_id,error:r.err||'sin datos'})),
    total:pzMet(L.map(({d,f})=>conv(d.total,f))),anterior:pzMet(L.map(({d,f})=>conv(d.anterior,f))),
    campanas:lista('campanas'),conjuntos:lista('conjuntos'),anuncios:lista('anuncios'),
    plataformas:agrupar('plataformas').sort((a,b)=>b.gasto-a.gasto),ubicaciones:agrupar('ubicaciones').sort((a,b)=>b.gasto-a.gasto),edad_genero:agrupar('edad_genero').sort((a,b)=>b.gasto-a.gasto),
    diario:agrupar('diario').sort((a,b)=>String(a.clave).localeCompare(String(b.clave))),ventas_portal:(ok.find(o=>o.d.ventas_portal)||{d:{}}).d.ventas_portal||null};
}
/* ----- Ficha de marca: lo que Collab IA tiene que saber de cada cliente ----- */
const PZ_FICHA=[
  ['vende','Qué vende','Productos o servicios principales. Ej.: planes de internet para hogar y empresa.',1],
  ['ticket','Ticket promedio','Cuánto gasta en promedio un cliente por compra. Ej.: Gs. 350.000.',0],
  ['costo_max','Costo máximo por venta que le sirve','Hasta cuánto puede pagar en publicidad por cada venta. Ej.: Gs. 60.000. Si no lo sabés, dejalo vacío.',0],
  ['publico','Público objetivo','Edad, género, ciudad, intereses y qué problema le resuelve.',1],
  ['zona','Dónde vende','Ej.: Asunción y Gran Asunción, envíos a todo el país.',0],
  ['diferencial','Por qué le compran a esta marca','Lo que la diferencia de la competencia.',1],
  ['competidores','Competidores principales','',0],
  ['ofertas','Ofertas y promociones vigentes','Ej.: 20% de descuento en diciembre, 6 cuotas sin intereses.',1],
  ['proceso','Cómo se cierra la venta','Ej.: escriben por WhatsApp, un vendedor responde y agenda una visita.',1],
  ['temporada','Temporadas y fechas fuertes','Ej.: vuelta a clases, Día de la Madre, Navidad.',0],
  ['tono','Tono de comunicación','Ej.: cercano, con voseo, sin palabras técnicas.',0],
  ['prioridad','Qué le importa más al cliente','Ej.: bajar el costo por mensaje, más ventas en el local.',1],
  ['evitar','Cosas a evitar','Palabras, temas o promesas que no se pueden usar.',1]];
async function pzFichaLoad(cid){
  if(!cid||!BO.pauta.ficha){S.pz.ficha=null;S.pz.fichaK=cid;return}
  S.pz.fichaK=cid;S.pz.ficha='cargando';
  try{S.pz.ficha=await BO.pauta.ficha(cid)}catch(e){S.pz.ficha=null}
  if(S.view==='pauta'&&S.pz.det)render();
}
function pzFichaH(c){
  const cid=c.client_id;if(!cid)return '';
  if(S.pz.fichaK!==cid)setTimeout(()=>pzFichaLoad(cid),0);
  const F=S.pz.ficha;
  const hd=`<div class="ph"><h3 class="sec-h">Ficha de marca para Collab IA</h3><span class="hint">Collab IA la usa en el resumen semanal, el informe mensual y el chat del portal del cliente.</span></div>`;
  if(F==='cargando'||S.pz.fichaK!==cid)return `<section class="panel pz-sec pz-noprint">${hd}<div class="empty">Cargando…</div></section>`;
  if(F===undefined)return `<section class="panel pz-sec pz-noprint">${hd}<div class="empty">Falta un paso: correr supabase/pauta/08_ficha_marca.sql en Supabase.</div></section>`;
  const d=(F&&F.datos)||{};
  if(!S.pz.fEdit){
    const llenos=PZ_FICHA.filter(([k])=>String(d[k]||'').trim());
    return `<section class="panel pz-sec pz-noprint">${hd}${llenos.length?`<div class="pz-ficha">${llenos.map(([k,l])=>`<div><b>${esc(l)}</b><span style="white-space:pre-wrap">${esc(d[k])}</span></div>`).join('')}</div><p class="hint" style="padding:0 16px">${llenos.length} de ${PZ_FICHA.length} datos completos${F&&F.actualizado?` · actualizada ${pzAgo(F.actualizado)}${F.autor?' por '+esc(F.autor):''}`:''}.</p>`:`<div class="empty">Todavía no tiene ficha. Con unos pocos datos (qué vende, ticket promedio y público) Collab IA ya da recomendaciones mucho más precisas.</div>`}<div style="padding:0 16px 14px"><button class="btn pri" data-act="pz-ficha-edit">${llenos.length?'Editar ficha':'Completar ficha'}</button></div></section>`;
  }
  const v=S.pz.fd||d;
  return `<section class="panel pz-sec pz-noprint">${hd}<div class="pz-fform">${PZ_FICHA.map(([k,l,ph,big])=>`<div class="f"><label for="pzf-${k}">${esc(l)}</label>${big?`<textarea class="in" id="pzf-${k}" data-fm="${k}" rows="2" maxlength="800" placeholder="${esc(ph)}">${esc(v[k]||'')}</textarea>`:`<input class="in" id="pzf-${k}" data-fm="${k}" maxlength="200" placeholder="${esc(ph)}" value="${esc(v[k]||'')}">`}</div>`).join('')}</div>
    <p class="hint" style="padding:0 16px">No hace falta completar todo. Escribí como se lo contarías a alguien nuevo en el equipo. El cliente no ve esta ficha, pero Collab IA la usa para responderle.</p>
    <div style="padding:0 16px 14px;display:flex;gap:8px"><button class="btn pri" data-act="pz-ficha-save" ${S.pz.fBusy?'disabled':''}>${S.pz.fBusy?'Guardando…':'Guardar ficha'}</button><button class="btn" data-act="pz-ficha-cancel">Cancelar</button></div></section>`;
}
async function pzFichaAct(a,c){
  if(a==='pz-ficha-edit'){S.pz.fEdit=true;S.pz.fd=Object.assign({},(S.pz.ficha&&S.pz.ficha.datos)||{});render();return}
  if(a==='pz-ficha-cancel'){S.pz.fEdit=false;S.pz.fd=null;render();return}
  if(a==='pz-ficha-save'&&c){
    const datos={};PZ_FICHA.forEach(([k])=>{const x=String((S.pz.fd||{})[k]||'').trim();if(x)datos[k]=x});
    S.pz.fBusy=true;render();
    try{await BO.pauta.saveFicha({client_id:c.client_id,cliente:c.cliente,datos,autor:(myTeam()||{}).name||null});
      S.pz.ficha=Object.assign({},S.pz.ficha||{},{client_id:c.client_id,datos,actualizado:new Date().toISOString(),autor:(myTeam()||{}).name||null});S.pz.fEdit=false;S.pz.fd=null;toast('Ficha guardada. Collab IA ya la usa.')}
    catch(e){toast('No se pudo guardar: '+((e&&e.message)||'error'),1)}
    S.pz.fBusy=false;render();
  }
}
function pzPdf(){document.body.classList.add('pz-print');const fin=()=>{document.body.classList.remove('pz-print');window.removeEventListener('afterprint',fin)};window.addEventListener('afterprint',fin);setTimeout(()=>window.print(),50)}
function pzDelta(a,b,inv){if(a==null||b==null||!+b)return '';const d=(a-b)/Math.abs(b)*100;if(!isFinite(d)||Math.abs(d)<.5)return '<span class="hint">= período anterior</span>';const good=inv?d<0:d>0;return `<span class="${good?'pz-up':'pz-dn'}">${d>0?'▲':'▼'} ${pzNum(Math.abs(d))}%</span> <span class="hint">vs. anterior</span>`}
function pzDetalle(){
  const R=pzRango(),c=S.pz.cuentas.find(x=>x.cuenta_id===S.pz.det);
  if(S.pz.infK!==S.pz.det+'|'+R.desde+'|'+R.hasta&&!S.pz.infBusy)setTimeout(pzInforme,0);
  const I=S.pz.inf,cur=(I&&I.moneda)||c.moneda||'PYG',mo=(n,d)=>pzMoney(n,cur,d),dc=cur==='PYG'?0:2;
  const opt=(k,l)=>`<option value="${k}" ${S.pz.sel===k?'selected':''}>${esc(l)}</option>`;
  const perSel=`<select class="in" id="pz-per" data-pz="1" aria-label="Período">${pzRangos().map(x=>opt(x.k,x.l)).join('')}<optgroup label="Meses anteriores">${pzMeses().map(x=>opt(x.k,x.l)).join('')}</optgroup>${opt('custom','Personalizado…')}</select>
    ${S.pz.sel==='custom'?`<input class="in" type="date" id="pz-desde" data-pz="1" value="${esc(R.desde)}" max="${TODAY()}" aria-label="Desde"><input class="in" type="date" id="pz-hasta" data-pz="1" value="${esc(R.hasta)}" max="${TODAY()}" aria-label="Hasta">`:''}`;
  const head=`<div class="pz-logo"><b>CO</b><i>LLAB</i></div><div class="head"><div class="grow"><button class="btn pz-noprint" data-act="pz-back">← Todos los clientes</button><h1>${esc(c.cliente)}</h1><p>${PZ_RED[c.red||'meta']}${pzGrupo(c).length>1?` · ${pzGrupo(c).length} cuentas juntas`:''} · ${esc(R.label)}: del ${pzFecha(R.desde)} al ${pzFecha(R.hasta)}${I?` · comparado con ${pzFecha(I.anterior_periodo.desde)} al ${pzFecha(I.anterior_periodo.hasta)}`:''}</p></div><div class="tools pz-tools pz-noprint">${pzCliSel()}${perSel}${pzMonSel()}<button class="btn" data-act="pz-pdf">Descargar PDF</button></div></div>`;
  const fichaH=pzFichaH(c);
  if(!I)return head+fichaH+(S.pz.infErr?`<div class="pz-demo" role="alert"><b>No se pudo traer el informe.</b><span>${esc(S.pz.infErr)}</span></div>`:`<div class="pz-demo" role="note"><b>Cargando…</b><span>Trayendo los números de Meta (vía Windsor.ai). Tarda unos segundos.</span></div>`);
  const T=I.total||{},A=I.anterior||{},P=T.principal||{},PA=A.principal||{};
  const multi=(I.cuentas||[]).length>1,ctaN=id=>{const g=pzGrupo(c);const i=g.findIndex(x=>x.cuenta_id===id);return 'Cuenta '+(i+1)+' · '+String(id).replace(/^act_/,'').slice(-6)};
  const ctaH=multi||(I.fallas||[]).length?`<div class="pz-demo" role="note"><b>${(I.cuentas||[]).length} cuentas publicitarias sumadas</b><span>${pzGrupo(c).map(x=>esc(ctaN(x.cuenta_id))).join(' · ')}. El alcance es la suma de las cuentas: si una persona vio anuncios de dos cuentas, cuenta dos veces.${(I.fallas||[]).map(f=>` <b>Sin datos de ${esc(f.cuenta_id)}:</b> ${esc(f.error)}`).join('')}</span></div>`:'';
  const tn=(t,n)=>{const w=PZ_TIPO[t];return w?w[n===1?0:1]:t},cap=x=>x.charAt(0).toUpperCase()+x.slice(1);
  const kpi=(n,t,d)=>`<div class="panel kpi"><span class="t">${t}</span><span class="n">${n}</span><span class="d">${d||''}</span></div>`;
  // ventas reales cargadas por el cliente
  const vp=I.ventas_portal;const vent=vp?vp.reduce((s,v)=>s+(+v.ventas||0),0):null,ingr=vp?vp.reduce((s,v)=>s+(+v.ingresos||0),0):null;
  const kp=`<div class="kpis pz-kpis">
    ${kpi(mo(T.gasto),'Inversión',pzDelta(T.gasto,A.gasto))}
    ${kpi(P.tipo?pzNum(P.n):'—',P.tipo?esc(cap(tn(P.tipo,2))):'Resultados',pzDelta(P.n,PA.tipo===P.tipo?PA.n:null))}
    ${kpi(P.costo!=null?mo(P.costo,dc):'—','Costo por '+(P.tipo?esc(tn(P.tipo,1)):'resultado'),pzDelta(P.costo,PA.tipo===P.tipo?PA.costo:null,true))}
    ${kpi(T.alcance!=null?pzNum(T.alcance):'—','Alcance',T.alcance!=null?pzDelta(T.alcance,A.alcance):'esta red no lo informa')}
    ${kpi(pzNum(T.impresiones),'Impresiones',T.frecuencia!=null?`frecuencia ${pzNum(T.frecuencia,2)}`:'')}
    ${kpi(pzNum(T.ctr_enlace,2)+'%','CTR de enlace',pzDelta(T.ctr_enlace,A.ctr_enlace))}
  </div><div class="kpis pz-kpis">
    ${kpi(mo(T.cpm,dc),'CPM','costo cada mil impresiones')}
    ${kpi(mo(T.cpc_enlace,dc),'CPC de enlace',`CPC total ${mo(T.cpc,dc)}`)}
    ${kpi(pzNum(T.clics_enlace),'Clics en el enlace',`${pzNum(T.clics)} clics en total · CTR ${pzNum(T.ctr,2)}%`)}
    ${kpi(T.valor_compras?mo(T.valor_compras):'—','Valor de compras (Meta)',T.roas?`ROAS ${pzNum(T.roas,2)}`:'según el píxel')}
    ${kpi(vent!=null?pzNum(vent):'—','Ventas reales',vent?`${mo(ingr)} · ${mo(T.gasto/vent,dc)} por venta`:'las carga el cliente en su portal')}
    ${kpi(ingr?pzNum(ingr/T.gasto,1):'—','Retorno real',ingr?'ingresos ÷ inversión':'sin ventas cargadas')}
  </div>`;
  const res=Object.entries(T.resultados||{}).filter(([t,n])=>n>0).sort((a,b)=>b[1]-a[1]);
  const resH=`<section class="panel pz-sec"><div class="ph"><h3 class="sec-h">Todos los resultados</h3><span class="hint">Cada campaña cuenta lo que optimiza en Meta</span></div><div class="pz-res">${res.length?res.map(([t,n])=>`<div><b>${pzNum(n)}</b>${esc(tn(t,n))}<span>${T.costo_tipo&&T.costo_tipo[t]!=null?mo(T.costo_tipo[t],dc)+' c/u':''}</span></div>`).join(''):'<span class="hint">Sin resultados en este período.</span>'}</div></section>`;
  // gráfico diario (gasto en barras, resultado principal en línea)
  const D=I.diario||[];let ch='';
  if(D.length>1){const W=900,H=170,mx=Math.max(...D.map(d=>d.gasto),1),mr=Math.max(...D.map(d=>(d.resultados||{})[P.tipo]||0),1),bw=W/D.length;
    const bars=D.map((d,i)=>`<rect x="${i*bw+1}" y="${H-d.gasto/mx*(H-20)}" width="${Math.max(bw-2,1)}" height="${d.gasto/mx*(H-20)}" fill="#ff3d7f" opacity=".35"><title>${pzFecha(d.clave)}: ${mo(d.gasto)} · ${pzNum((d.resultados||{})[P.tipo]||0)} ${esc(tn(P.tipo,2))}</title></rect>`).join('');
    const line=D.map((d,i)=>`${i*bw+bw/2},${H-((d.resultados||{})[P.tipo]||0)/mr*(H-20)}`).join(' ');
    ch=`<section class="panel pz-sec"><div class="ph"><h3 class="sec-h">Día por día</h3><span class="hint">Barras: inversión · Línea: ${esc(tn(P.tipo,2))}</span></div><div class="pz-chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Inversión y resultados por día">${bars}<polyline points="${line}" fill="none" stroke="#2fd08a" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><div class="hint">${pzFecha(D[0].clave)} → ${pzFecha(D[D.length-1].clave)}</div></div></section>`}
  // fatiga: frecuencia > 3 o CTR de enlace en baja > 20% vs período anterior
  const fat=(I.campanas||[]).filter(k=>k.gasto>0).map(k=>{const m=[];if(k.frecuencia>3)m.push(`frecuencia ${pzNum(k.frecuencia,1)}`);const pa=k.anterior;if(pa&&pa.ctr_enlace&&k.ctr_enlace<pa.ctr_enlace*.8)m.push(`CTR de enlace bajó de ${pzNum(pa.ctr_enlace,2)}% a ${pzNum(k.ctr_enlace,2)}%`);return m.length?[k,m]:null}).filter(Boolean);
  const rech=(I.anuncios||[]).filter(a=>/DISAPPROVED|WITH_ISSUES/i.test(a.estado||''));
  const alH=(fat.length||rech.length)?`<section class="panel pz-sec"><div class="ph"><h3 class="sec-h">Alertas</h3></div>${fat.map(([k,m])=>`<div class="pz-al"><div class="t">Fatiga: ${esc(k.nombre)}<span class="pz-s bad">renovar creativo</span></div><div class="m">${esc(m.join(' · '))}</div></div>`).join('')}${rech.map(a=>`<div class="pz-al"><div class="t">${/DISAPPROVED/i.test(a.estado)?'Rechazado':'Con problemas'}: ${esc(a.nombre)}<span class="pz-s bad">${esc(a.campana)}</span></div><div class="m">${esc(a.motivo||'Meta no indica el motivo')}</div></div>`).join('')}</section>`:'';
  const tab=S.pz.dtab||'camp';
  const tabs=`<div class="pz-tabs">${[['camp','Campañas'],['conj','Conjuntos'],['ads','Ranking de anuncios'],['plat','Plataformas'],['ubic','Ubicaciones'],['eg','Edad y género']].map(([k,l])=>`<button class="btn ${tab===k?'on':''}" data-act="pz-dtab" data-id="${k}">${l}</button>`).join('')}</div>`;
  const resC=k=>{const p=k.principal||{};return p.tipo?`${pzNum(p.n)} ${esc(tn(p.tipo,p.n))}`:'—'};
  const cosC=k=>{const p=k.principal||{};return p.costo!=null?mo(p.costo,dc):'—'};
  const cols=`<th class="num">Inversión</th><th class="num">Resultado</th><th class="num">Costo por resultado</th><th class="num">Alcance</th><th class="num">Impr.</th><th class="num">Frec.</th><th class="num">CTR enlace</th><th class="num">CPC enlace</th><th class="num">CPM</th>`;
  const tds=k=>`<td class="num">${mo(k.gasto)}</td><td class="num">${resC(k)}</td><td class="num">${cosC(k)}</td><td class="num">${k.alcance!=null?pzNum(k.alcance):'—'}</td><td class="num">${pzNum(k.impresiones)}</td><td class="num">${k.frecuencia!=null?`<span class="pz-h ${k.frecuencia>3?'bad':k.frecuencia>2.5?'warn':'ok'}">${pzNum(k.frecuencia,1)}</span>`:'—'}</td><td class="num">${pzNum(k.ctr_enlace,2)}%</td><td class="num">${k.cpc_enlace?mo(k.cpc_enlace,dc):'—'}</td><td class="num">${k.cpm?mo(k.cpm,dc):'—'}</td>`;
  const tbl=(h,rows)=>`<div class="tbl"><table><thead><tr>${h}</tr></thead><tbody>${rows||'<tr><td colspan="12" class="hint">Sin datos en este período.</td></tr>'}</tbody></table></div>`;
  let body='';
  if(tab==='camp')body=tbl('<th>Campaña</th>'+cols,(I.campanas||[]).map(k=>`<tr><td class="cn">${esc(k.nombre)}<div class="hint">${multi&&k.cuenta?esc(ctaN(k.cuenta))+' · ':''}${esc((k.objetivo||'').replace('OUTCOME_','').toLowerCase())}${k.anterior&&k.anterior.principal&&k.anterior.principal.costo&&k.principal&&k.principal.costo?' · costo '+pzDelta(k.principal.costo,k.anterior.principal.costo,true):''}</div></td>${tds(k)}</tr>`).join(''));
  if(tab==='conj')body=tbl('<th>Conjunto</th>'+cols,(I.conjuntos||[]).map(k=>`<tr><td class="cn">${esc(k.nombre)}<div class="hint">${esc(k.campana)}${k.evento?' · evento '+esc(k.evento):''}</div></td>${tds(k)}</tr>`).join(''));
  if(tab==='ads'){const ads=(I.anuncios||[]).filter(a=>a.gasto>0).slice().sort((a,b)=>{const ca=(a.principal||{}).costo,cb=(b.principal||{}).costo;return (ca==null)-(cb==null)||(ca||0)-(cb||0)});
    body=`<p class="hint" style="padding:0 16px">Ordenados del más barato al más caro por resultado. Los de arriba son los creativos ganadores.</p>`+tbl('<th>#</th><th>Anuncio</th><th>Estado</th>'+cols,ads.map((a,i)=>`<tr><td>${i+1}</td><td class="cn"><div class="pz-ad">${a.miniatura?`<img src="${esc(a.miniatura)}" alt="" loading="lazy">`:'<i></i>'}<div>${esc(a.nombre)}<div class="hint">${multi&&a.cuenta?esc(ctaN(a.cuenta))+' · ':''}${esc(a.conjunto||a.campana)}</div></div></div></td><td><span class="pz-s ${/ACTIVE/.test(a.estado||'')?'ok':/DISAPPROVED|ISSUES/.test(a.estado||'')?'bad':'info'}">${esc(PZ_EST&&PZ_EST[a.estado]?PZ_EST[a.estado][0]:(a.estado||'—'))}</span></td>${tds(a)}</tr>`).join(''))}
  const brk=(list,lab)=>{const tg=list.reduce((s,x)=>s+x.gasto,0)||1;return tbl('<th>'+lab[0]+'</th><th>% inversión</th>'+cols,list.map(x=>`<tr><td class="cn">${esc(lab[1](x.clave))}</td><td><div class="pz-bar"><i style="width:${Math.round(x.gasto/tg*100)}%"></i></div><span class="hint">${Math.round(x.gasto/tg*100)}%</span></td>${tds(x)}</tr>`).join(''))};
  if(tab==='plat')body=brk(I.plataformas||[],['Plataforma',k=>PZ_PLAT[k]||k]);
  if(tab==='ubic')body=brk(I.ubicaciones||[],['Ubicación',k=>{const [a,b]=k.split('|');return (PZ_PLAT[a]||a)+' · '+String(b||'').replace(/_/g,' ')}]);
  if(tab==='eg')body=brk(I.edad_genero||[],['Edad y género',k=>{const [a,g]=k.split('|');return a+' · '+(PZ_GEN[g]||g)}]);
  const gIds=pzGrupo(c).map(x=>x.cuenta_id),reps=(S.pz.reps||[]).filter(r=>gIds.includes(r.cuenta_id)||!r.cuenta_id);
  const repH=reps.length?`<section class="panel pz-sec pz-noprint"><div class="ph"><h3 class="sec-h">Informes automáticos</h3><span class="hint">Resumen semanal (lunes) e informe mensual en PDF (día 1). El cliente los ve en su portal.</span></div>${reps.map(r=>`<div class="pz-al"><div class="t">${esc(r.titulo||(r.tipo==='mensual'?'Informe mensual':'Resumen semanal'))} · ${pzFecha(r.desde)} al ${pzFecha(r.hasta)}<span>${r.archivo?`<button class="btn" data-act="pz-repdf" data-id="${esc(r.archivo)}">Bajar PDF</button>`:''}</span></div><div class="m" style="white-space:pre-wrap">${esc(r.texto||'')}</div></div>`).join('')}</section>`:'';
  // Varios objetivos: presupuesto repartido (ej. 70 % formularios / 30 % marca) y cómo va cada uno
  const ob=pzObjs(c);let obH='';
  if(ob.length>1){const R2=pzRango(),mm=pzMonth(R2),tot=ob.reduce((t,o)=>t+(+o.presupuesto||0),0);
    const gT=t=>(I.campanas||[]).filter(k=>(k.tipo||(k.principal||{}).tipo)===t).reduce((x,k)=>x+(+k.gasto||0),0);
    const cards=ob.map((o,i)=>{const n=(T.resultados||{})[o.tipo]||0,g=gT(o.tipo),pres=+o.presupuesto||0,pct=tot&&pres?Math.round(pres/tot*100):null;
      const r=pzCalc({target:+o.meta||0,budget:pres,done:n,spent:g,salesDone:0,revenueDone:0,noSales:true,moneda:cur},mm);
      const cost=(T.costo_tipo&&T.costo_tipo[o.tipo]!=null)?T.costo_tipo[o.tipo]:n?g/n:null;
      return `<div class="pz-obj${i?' alt':''}"${pct?` style="flex:${pct} 1 0"`:''}><div class="t">${pct!=null?pct+' % · ':''}${esc(cap(PZ_OBJ[o.tipo]||o.tipo))}</div><div class="g">${pres?mo(pres)+' de presupuesto':'sin presupuesto cargado'}</div>
        <div class="n"><b>${pzNum(n)}</b> ${esc(tn(o.tipo,n))}${+o.meta?` de ${pzNum(o.meta)}`:''}${cost!=null?(o.tipo==='alcance'?` · ${mo(cost*1000,dc)} cada mil personas`:` · ${mo(cost,dc)} c/u`):''}</div>
        <div class="g">Invertido ${mo(g)}${pres&&mm.modo!=='rango'?` (${Math.round(g/pres*100)}%)`:''}</div>
        ${mm.modo!=='rango'&&(+o.meta||pres)?`<div class="s">${+o.meta?`<span class="pz-s ${r.fc[0]}">${r.fc[1]}</span>`:''} ${pres?`<span class="pz-s ${r.pace[0]}">${r.pace[1]}</span>`:''}</div>`:''}</div>`}).join('');
    obH=`<section class="panel pz-sec"><div class="ph"><h3 class="sec-h">Objetivos del cliente</h3><span class="hint">${tot?mo(tot)+' por mes · ':''}cada campaña cuenta en el objetivo de su tipo de resultado</span></div><div class="pz-objs">${cards}</div></section>`}
  return head+ctaH+kp+obH+resH+alH+ch+repH+fichaH+`<section class="panel pz-sec pz-bars">${tabs.replace('class="pz-tabs"','class="pz-tabs" style="padding:12px 16px 0"')}${body}</section><p class="hint">Datos de ${PZ_RED[c.red||'meta']} vía Windsor.ai. Se actualizan una vez por día.</p>`;
}
function vPauta(){
  if(S.pz.state==='idle')setTimeout(pzLoad,0);
  if(S.pz.det&&S.pz.state==='ok'&&S.pz.cuentas.some(c=>c.cuenta_id===S.pz.det))return pzDetalle();
  const R=pzRango(),m=pzMonth(R),act=m.modo==='actual';
  const {real,rows:rows0,camps,cur}=pzData(m);
  // Los objetivos de un mismo cliente van juntos; el cliente que necesita más atención, arriba
  const hMin={};rows0.forEach(r=>{const k=r.cid||r.name;hMin[k]=Math.min(hMin[k]??101,r.health)});
  const rows=rows0.slice().sort((a,b)=>hMin[a.cid||a.name]-hMin[b.cid||b.name]||String(a.cid||a.name).localeCompare(String(b.cid||b.name))||((a.obj||{}).i||0)-((b.obj||{}).i||0));
  // Totales de todos los clientes, ya pasados a la moneda elegida (puede haber cuentas en Gs. y en US$)
  const mo=(n,d)=>pzMoney(n,S.pz.ver,d),cv=r=>x=>pzConv(x,r.moneda||cur);
  const spent=rows.reduce((s,r)=>s+cv(r)(r.spentAll!=null?r.spentAll:r.spent),0),budget=rows.reduce((s,r)=>s+cv(r)(r.budget),0),rev=rows.reduce((s,r)=>s+cv(r)(r.revenue),0),res=rows.reduce((s,r)=>s+r.done,0);
  const al=pzAlerts(rows,m,camps);const urg=al.filter(x=>x[0]==='bad').length;
  const kpi=(n,t,d,cls)=>`<div class="panel kpi"><span class="t">${t}</span><span class="n">${n}</span><span class="d ${cls||''}">${d}</span></div>`;
  const hc=h=>h>=75?'ok':h>=55?'warn':'bad';
  const last=real?S.pz.cuentas.map(c=>c.ultimo_sync).filter(Boolean).sort().pop():null;
  let note=real?'':S.pz.state==='loading'||S.pz.state==='idle'?`<div class="pz-demo" role="note"><b>Cargando…</b><span>Buscando las cuentas conectadas.</span></div>`
    :`<div class="pz-demo" role="note"><b>Datos de ejemplo.</b><span>${S.pz.state==='missing'?'Los clientes y números de esta pantalla son ficticios. Falta instalar la conexión con Meta en Supabase (lo hace Fabi con las instrucciones de la carpeta supabase/pauta).':S.pz.state==='error'?'No se pudieron leer las cuentas conectadas: '+esc(S.pz.err)+'. Mientras tanto ves clientes ficticios.':'Los clientes y números de esta pantalla son ficticios. Conectá la primera cuenta de Meta abajo y acá aparecen los datos reales.'}</span></div>`;
  const opt=(k,l)=>`<option value="${k}" ${S.pz.sel===k?'selected':''}>${esc(l)}</option>`;
  const perSel=real?`<select class="in" id="pz-per" data-pz="1" aria-label="Período">${pzRangos().map(x=>opt(x.k,x.l)).join('')}<optgroup label="Meses anteriores">${pzMeses().map(x=>opt(x.k,x.l)).join('')}</optgroup>${opt('custom','Personalizado…')}</select>
    ${S.pz.sel==='custom'?`<input class="in" type="date" id="pz-desde" data-pz="1" value="${esc(R.desde)}" max="${TODAY()}" aria-label="Desde"><input class="in" type="date" id="pz-hasta" data-pz="1" value="${esc(R.hasta)}" max="${TODAY()}" aria-label="Hasta">`:''}`:'';
  const perTxt=act?`Día ${m.day} de ${m.days}: el ritmo ideal de gasto hoy es ${Math.round(m.frac*100)}% del presupuesto.`:`${esc(R.label)}: del ${pzFecha(R.desde)} al ${pzFecha(R.hasta)}${m.modo==='mes'?' (mes cerrado)':` (${R.dias} ${R.dias===1?'día':'días'})`}.`;
  const lbl=act?'del mes':m.modo==='mes'?'de '+fmonth(R.periodo).split(' ')[0].toLowerCase():'del período';
  if(real&&S.pz.sinRango)note+=`<div class="pz-demo" role="note"><b>Falta un paso.</b><span>Para ver días, semanas o fechas a elección hay que correr supabase/pauta/05_historial.sql en Supabase. Mientras tanto podés elegir meses.</span></div>`;
  return `<div class="head"><div class="grow"><h1>Pauta</h1><p>Inversión, resultados y alertas de todos los clientes juntos. Elegí un cliente arriba para ver solo el suyo. ${perTxt}${real?` Revisado ${pzAgo(last)}; Meta entrega los números por Windsor.ai una vez por día.`:''}</p></div>${real?`<div class="tools pz-tools">${pzCliSel()}${perSel}${pzMonSel()}<button class="btn" data-act="pz-sync" ${S.pz.busy?'disabled':''}>${S.pz.busy?'Actualizando…':'Actualizar ahora'}</button></div>`:''}</div>
  ${note}
  <div class="kpis pz-kpis">
    ${kpi(mo(spent),'Inversión '+lbl,m.modo==='rango'?`${R.dias} ${R.dias===1?'día':'días'}`:budget?`${Math.round(spent/budget*100)}% de lo contratado`:'sin presupuesto cargado')}
    ${kpi(mo(rev),'Ventas reales',m.modo==='rango'&&!R.meses.length?'se cargan por mes completo':'cargadas por los clientes')}
    ${kpi(spent&&rev?pzNum(rev/spent,1):'—','Retorno (ROAS)',`por cada ${S.pz.ver==='PYG'?'Gs. 1':'US$ 1'} invertido`,'ok')}
    ${(()=>{// No se suman tipos distintos (alcance + registros no es un número real): un tipo = total y costo; varios = desglose
      const t={},g={};rows.forEach(r=>{if(r.tipo){t[r.tipo]=(t[r.tipo]||0)+r.done;g[r.tipo]=(g[r.tipo]||0)+cv(r)(r.mainSpent!=null?r.mainSpent:r.spent)}Object.entries(r.otros||{}).forEach(([k,v])=>t[k]=(t[k]||0)+v)});
      const tipos=Object.keys(g).filter(k=>t[k]>0);
      if(tipos.length===1){const k=tipos[0],w=PZ_TIPO[k]||[k,k];return kpi(pzNum(t[k]),w[1].charAt(0).toUpperCase()+w[1].slice(1)+' '+lbl,pzDesg(t)||'')+kpi(mo(g[k]/t[k],cur==='PYG'?0:2),'Costo por '+w[0],'de todos los clientes')}
      return kpi(pzNum(tipos.length),'Tipos de resultado '+lbl,pzDesg(t)||'todavía sin resultados')+kpi('—','Costo por resultado','cada cliente mide algo distinto: mirá la tabla o elegí un cliente')})()}
    ${kpi(al.length,'Alertas abiertas',act||urg?`${urg} urgentes`:'meta y ritmo: solo mes en curso',urg?'bad':'')}
  </div>
  <section class="panel pz-sec" aria-labelledby="pz-t1"><div class="ph"><h3 id="pz-t1" class="sec-h">${act?'Clientes: meta, cierre estimado y salud':m.modo==='mes'?'Clientes: cómo cerró el mes':'Clientes en el período'}</h3><span class="hint">Los que necesitan atención, arriba</span></div>
  <div class="tbl"><table><thead><tr><th>Cliente</th>${m.modo==='rango'?'<th>Objetivo</th><th>Resultados</th><th>Costo por resultado</th><th>Inversión</th>':`<th>Meta del mes</th><th>Avance</th><th>${act?'Cierre estimado':'Resultado'}</th><th>${act?'Ritmo de gasto':'Gasto vs. presupuesto'}</th>`}<th>Ventas reales</th><th class="n">Retorno</th><th class="n">Ficha IA</th><th class="n">Salud</th></tr></thead><tbody>
  ${rows.map(r=>{const p=r.target?Math.min(100,Math.round(r.done/r.target*100)):0;const rm=(n,d)=>pzMoney(n,r.moneda||cur,d);const oTag=r.obj?`<div class="hint">Objetivo ${r.obj.i+1} de ${r.obj.n}${r.obj.pct!=null?' · '+r.obj.pct+'% del presupuesto':''}</div>`:'';
    if(r.obj&&r.obj.i>0)return `<tr class="pz-sub"><td class="cn"><span class="hint">↳ ${esc(r.name)}</span>${oTag}</td>${pzFila(r,m,act,rm,p)}<td><span class="hint">en la fila de arriba</span></td><td class="n">—</td><td class="n"><span class="hint">—</span></td><td class="n"><span class="pz-h ${hc(r.health)}">${r.health}</span></td></tr>`;
    return `<tr><td class="cn">${r.cid?`<button class="pz-link" data-act="pz-det" data-id="${esc(r.cid)}">${esc(r.name)}</button><div class="hint">${PZ_RED[r.red]||'Meta Ads'} · ver todo</div>`:`${esc(r.name)}<div class="hint">${PZ_RED[r.red]||'Meta Ads'}</div>`}${oTag}</td>
    ${pzFila(r,m,act,rm,p)}
    <td>${r.sales?`${pzNum(r.sales)} ${r.sales===1?'venta':'ventas'}<div class="hint">${rm(r.cps,2)} por venta</div>`:`<span class="pz-s warn">Sin cargar</span><div class="hint">Pedir ventas al cliente</div>`}</td>
    <td class="n">${r.revenue&&r.spent?pzNum(r.roas,1):'—'}</td>
    <td class="n">${r.ficha==null?'<span class="hint">—</span>':`<span class="pz-s ${r.ficha>=80?'ok':r.ficha>=50?'warn':'bad'}">${r.ficha}%</span>`}</td>
    <td class="n"><span class="pz-h ${hc(r.health)}">${r.health}</span></td></tr>`}).join('')}
  </tbody></table></div></section>
  <div class="grid2 pz-sec">
    <section class="panel pz-camp" aria-labelledby="pz-t2"><div class="ph"><h3 id="pz-t2" class="sec-h">${real?`Campañas ${lbl} (las que más gastan)`:'Campañas: mejores y peores de la semana'}</h3></div>
    ${camps.length?`<div class="tbl"><table><thead><tr><th>Campaña</th><th class="n">Gasto</th><th class="n">Resultados</th><th class="n">CTR</th><th class="n">Frecuencia</th><th class="n">Costo por resultado</th><th>Anuncios</th><th>Lectura</th></tr></thead><tbody>
    ${camps.map(c=>`<tr><td class="cn">${esc(c.name)}<div class="hint">${esc(c.client)}</div></td><td class="n">${pzMoney(c.spend,c.cur||cur)}</td><td class="n">${c.tipo?(c.res?pzRes(c.res,c.tipo):'—'):'<span class="hint">—</span>'}</td><td class="n">${pzNum(c.ctr,1)}%</td><td class="n">${c.freq?pzNum(c.freq,1):'—'}</td><td class="n">${c.cpa?pzMoney(c.cpa,c.cur||cur,(c.cur||cur)==='PYG'?0:2)+(c.tipo?`<div class="hint">por ${(PZ_TIPO[c.tipo]||['resultado'])[0]}</div>`:''):'—'}</td><td>${pzCampAds(c)}</td><td><span class="pz-s ${c.read[1]}"><b>${c.read[0]}</b></span></td></tr>`).join('')}
    </tbody></table></div>`:`<div class="empty">Sin campañas con gasto ${lbl.replace('del ','en el ').replace('de ','en ')}</div>`}</section>
    <section class="panel" aria-labelledby="pz-t3"><div class="ph"><h3 id="pz-t3" class="sec-h">Alertas</h3><span class="hint">${al.length} abiertas</span></div>
    ${act?'':'<p class="hint" style="padding:0 16px;margin:0 0 8px">En este período se muestran errores y el estado actual de los anuncios. Las alertas de meta y ritmo son del mes en curso.</p>'}${al.map(a=>`<div class="pz-al"><div class="t">${esc(a[2])}<span class="pz-s ${a[0]}">${a[1]}</span></div><div class="m">${esc(a[3])} · ${esc(a[4])}</div></div>`).join('')||'<div class="empty">Sin alertas</div>'}
    </section>
  </div>
  ${pzAds(real)}
  ${pzSetup()}`;
}
// Celdas de meta, avance, cierre y ritmo de una fila del tablero (cliente u objetivo)
function pzFila(r,m,act,rm,p){const cur=r.moneda;
  return m.modo==='rango'?`<td>${esc(r.goal)}</td><td><b>${r.tipo?pzRes(r.done,r.tipo):pzNum(r.done)}</b>${pzDesg(r.otros)?`<div class="hint">+ ${pzDesg(r.otros)}</div>`:''}</td><td>${r.cpr?rm(r.cpr,(r.moneda||cur)==='PYG'?0:2):'—'}</td><td>${rm(r.spent)}</td>`:`<td>${r.target?pzNum(r.target)+' ':''}${esc(r.goal)}</td>
    <td><span class="hint">${pzNum(r.done)}${r.target?' / '+pzNum(r.target):''}</span>${pzDesg(r.otros)?`<div class="hint">+ ${pzDesg(r.otros)}</div>`:''}<div class="pz-bar"><i class="${p>=Math.round(m.frac*100)?'':'warn'}" style="width:${p}%"></i></div></td>
    <td><b>${pzNum(r.forecast)}</b><div class="pz-s ${r.fc[0]}">${r.fc[1]}</div></td>
    <td>${rm(r.spent)}${r.budget?` · ${Math.round(r.spent/r.budget*100)}%`:''}<div class="pz-s ${r.pace[0]}">${r.pace[1]}</div></td>`;
}
function pzCampAds(c){if(!c.id)return '<span class="hint">—</span>';const ads=(S.pz.ads||[]).filter(a=>a.cuenta_id===c.cuenta&&a.campana_id===c.id);if(!ads.length)return '<span class="hint">—</span>';const k=pzAdCount(ads);
  return `<span class="${k.act?'':'hint'}">${k.act} ${k.act===1?'activo':'activos'}</span>${k.rej?` <span class="pz-s bad">· ${k.rej} rechazado${k.rej>1?'s':''}</span>`:''}${k.iss?` <span class="pz-s warn">· ${k.iss} con problemas</span>`:''}<div class="hint">${k.tot} en total</div>`}
/* ----- Anuncios: cuántos corren, cuáles se rechazaron y por qué ----- */
const PZ_EST={ACTIVE:['Activo','ok',3],DISAPPROVED:['Rechazado','bad',0],WITH_ISSUES:['Con problemas','warn',1],PENDING_REVIEW:['En revisión','warn',2],IN_PROCESS:['En revisión','warn',2],PREAPPROVED:['Preaprobado','info',2],
  PENDING_BILLING_INFO:['Falta medio de pago','bad',0],PAUSED:['Pausado','info',4],ADSET_PAUSED:['Conjunto pausado','info',5],CAMPAIGN_PAUSED:['Campaña pausada','info',5],ARCHIVED:['Archivado','info',6],DELETED:['Borrado','info',7]};
const pzEst=e=>PZ_EST[e]||[e?String(e).toLowerCase().replace(/_/g,' '):'Sin dato','info',6];
const PZ_ADF=[['todos','Todos los anuncios'],['ACTIVE','Activos'],['DISAPPROVED','Rechazados'],['WITH_ISSUES','Con problemas'],['revision','En revisión'],['pausados','Pausados']];
function pzAdMatch(a,f){if(f==='todos')return true;if(f==='revision')return ['PENDING_REVIEW','IN_PROCESS','PREAPPROVED'].includes(a.estado);if(f==='pausados')return ['PAUSED','ADSET_PAUSED','CAMPAIGN_PAUSED'].includes(a.estado);return a.estado===f}
function pzAdCount(ads){const n=f=>ads.filter(a=>pzAdMatch(a,f)).length;return {act:n('ACTIVE'),rej:n('DISAPPROVED'),iss:n('WITH_ISSUES'),rev:n('revision'),pau:n('pausados'),tot:ads.length}}
function pzAds(real){
  if(!real||S.pz.state!=='ok')return '';
  const cs=S.pz.cuentas.filter(c=>c.activo!==false);const cli=Object.fromEntries(cs.map(c=>[c.cuenta_id,c]));
  const all=(S.pz.ads||[]).filter(a=>cli[a.cuenta_id]);
  if(!all.length)return `<section class="panel pz-sec" aria-labelledby="pz-t5"><div class="ph"><h3 id="pz-t5" class="sec-h">Anuncios</h3></div><div class="empty">Los anuncios aparecen en la próxima actualización${S.pz.ads?'':' (falta correr supabase/pauta/05_historial.sql)'}.</div></section>`;
  const base=all.filter(a=>!S.pz.adc||a.cuenta_id===S.pz.adc);const k=pzAdCount(base);
  const list=base.filter(a=>pzAdMatch(a,S.pz.adf)).sort((x,y)=>pzEst(x.estado)[2]-pzEst(y.estado)[2]||(+y.gasto||0)-(+x.gasto||0));
  const shown=S.pz.adAll?list:list.slice(0,25);
  const chip=(f,l,n,cls)=>`<button class="btn pz-chip ${S.pz.adf===f?'on':''}" data-act="pz-adf" data-id="${f}"><b class="${n&&cls?'pz-s '+cls:''}">${n}</b> ${l}</button>`;
  return `<section class="panel pz-sec" aria-labelledby="pz-t5"><div class="ph"><h3 id="pz-t5" class="sec-h">Anuncios</h3><span class="hint">Estado actual en Meta · números del mes en curso</span></div>
  <div class="pz-chips">${chip('ACTIVE','corriendo',k.act,'ok')}${chip('DISAPPROVED',k.rej===1?'rechazado':'rechazados',k.rej,'bad')}${chip('WITH_ISSUES','con problemas',k.iss,'warn')}${chip('revision','en revisión',k.rev,'warn')}${chip('pausados',k.pau===1?'pausado':'pausados',k.pau,'')}${chip('todos','en total',k.tot,'')}
    ${cs.length>1?`<select class="in" id="pz-adc" data-pz="1" aria-label="Cliente"><option value="">Todos los clientes</option>${cs.map(c=>`<option value="${esc(c.cuenta_id)}" ${S.pz.adc===c.cuenta_id?'selected':''}>${esc(c.cliente)}</option>`).join('')}</select>`:''}</div>
  ${list.length?`<div class="tbl"><table class="pz-ads"><thead><tr><th>Anuncio</th><th>Campaña y conjunto</th><th>Estado</th><th class="n">Gasto del mes</th><th class="n">Resultados</th><th class="n">Costo c/u</th><th>Motivo / nota</th></tr></thead><tbody>
  ${shown.map(a=>{const e=pzEst(a.estado),c=cli[a.cuenta_id],cur=c.moneda;const par=a.estado==='ACTIVE'&&!(+a.gasto)?'Activo pero sin gasto este mes':['ADSET_PAUSED','CAMPAIGN_PAUSED'].includes(a.estado)?'Se pausó el conjunto o la campaña, no el anuncio':'';
    return `<tr><td class="cn"><div class="pz-ad">${a.miniatura?`<img src="${esc(a.miniatura)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:'<i></i>'}<div>${esc(a.nombre||a.ad_id)}<div class="hint">${esc(c.cliente)}${a.creado?' · creado '+pzFecha(String(a.creado).slice(0,10)):''}</div></div></div></td>
    <td>${esc(a.campana||'—')}<div class="hint">${esc(a.conjunto||'')}</div></td>
    <td><span class="pz-s ${e[1]}"><b>${esc(e[0])}</b></span></td>
    <td class="n">${+a.gasto?pzMoney(a.gasto,cur):'—'}</td><td class="n">${+a.resultados?(a.tipo?pzRes(a.resultados,a.tipo):pzNum(a.resultados)):'—'}</td><td class="n">${+a.resultados?pzMoney(a.gasto/a.resultados,cur,cur==='PYG'?0:2):'—'}</td>
    <td class="pz-why">${a.motivo?`<span class="pz-s bad">${esc(a.motivo)}</span>`:par?`<span class="hint">${par}</span>`:''}</td></tr>`}).join('')}
  </tbody></table></div>${list.length>shown.length?`<div style="padding:10px 16px"><button class="btn" data-act="pz-adall">Ver los ${list.length} anuncios</button></div>`:''}`:'<div class="empty">No hay anuncios con ese estado.</div>'}</section>`;
}
/* Cuentas conectadas: alta de cuentas de Meta y carga de ventas reales del mes */
// Cuántos objetivos se están editando en una cuenta (los guardados, más o menos los que se agregan o quitan antes de guardar)
const pzNObj=c=>Math.max(1,(S.pz.nObj||{})[c.id]??pzObjs(c).length);
function pzSetup(){
  if(S.pz.state==='missing'||S.pz.state==='idle'||S.pz.state==='loading')return '';
  if(S.pz.state==='error')return '';
  const per=pzEditPer();const objSel=(id,v,sinAuto)=>`<select class="in" id="${id}" aria-label="Objetivo">${Object.keys(PZ_OBJ).filter(k=>!(sinAuto&&k==='auto')).map(k=>`<option value="${k}" ${v===k?'selected':''}>${PZ_OBJ[k]}</option>`).join('')}</select>`;
  const num=(id,v,lbl,ph)=>`<input class="in pz-in" id="${id}" type="number" min="0" step="any" inputmode="decimal" value="${v==null?'':esc(v)}" aria-label="${lbl}" placeholder="${ph||''}">`;
  // Montos con separador de miles (Gs. 2.500.000) para que se lea bien
  const amt=(id,v,lbl,ph,cur)=>`<input class="in pz-in" id="${id}" type="text" inputmode="numeric" value="${v==null||v===''?'':pzNum(v,cur==='PYG'?0:2).replace(/,00$/,'')}" aria-label="${lbl}" placeholder="${ph||''}">${v&&cur==='PYG'&&v<100000?'<div class="pz-s warn" style="font-size:11px;margin-top:3px">¿Seguro? Es muy poco en Gs.</div>':''}`;
  const curs=[...new Set(S.pz.cuentas.map(c=>c.moneda).filter(Boolean))];const curLbl=curs.length===1?(curs[0]==='PYG'?' (Gs.)':' ('+curs[0]+')'):'';
  const nCtas=id=>S.pz.cuentas.filter(c=>c.client_id===id).length;
  return `<section class="panel pz-sec" aria-labelledby="pz-t4"><div class="ph"><h3 id="pz-t4" class="sec-h">Cuentas de Meta conectadas</h3><span class="hint">Meta y presupuesto mensuales · ventas de ${fmonth(per)}</span></div>
  <div class="tbl"><table class="pz-cfg"><thead><tr><th>Cliente</th><th>Cuenta publicitaria</th><th>Objetivo</th><th>Meta del mes</th><th>Presupuesto del mes${curLbl}</th><th>Ventas de ${esc(fmonth(per).split(' ')[0].toLowerCase())}</th><th>Ingresos${curLbl}</th><th>Estado</th><th></th></tr></thead><tbody>
  ${S.pz.cuentas.map(c=>{const v=S.pz.ventas.find(x=>x.cuenta===c.id&&x.periodo===per)||{};return `<tr><td class="cn">${esc(c.cliente)}</td><td><span class="hint">${PZ_RED[c.red||'meta']} · ${esc(c.cuenta_id)}</span></td>
    ${(()=>{// Uno o varios objetivos (ej. formularios + marca), cada uno con su meta y su presupuesto
      const ob=pzObjs(c),n=pzNObj(c),sf=i=>i?'-'+i:'',o=i=>ob[i]||{};
      const col=f=>Array.from({length:n},(_,i)=>`<div class="pz-ob">${f(i)}</div>`).join('');
      return `<td>${col(i=>objSel('pz-obj-'+c.id+sf(i),i<ob.length?o(i).tipo:'alcance',n>1)+(i&&i===n-1?`<button class="btn ghost pz-x" data-act="pz-obj-del" data-id="${c.id}" aria-label="Quitar objetivo">×</button>`:''))}${(c.red||'meta')==='meta'&&n<4?`<button class="btn ghost pz-add-obj" data-act="pz-obj-add" data-id="${c.id}">+ Objetivo</button>`:''}</td>
        <td>${col(i=>num('pz-meta-'+c.id+sf(i),o(i).meta,'Meta del mes'))}</td><td>${col(i=>amt('pz-pres-'+c.id+sf(i),o(i).presupuesto,'Presupuesto del mes','2.500.000',c.moneda))}${n>1&&+c.presupuesto?`<div class="hint">Total ${pzMoney(c.presupuesto,c.moneda)}</div>`:''}</td>`})()}
    <td>${num('pz-ven-'+c.id,v.ventas,'Ventas reales del mes')}</td><td>${amt('pz-ing-'+c.id,v.ingresos,'Ingresos del mes','',c.moneda)}</td>
    <td>${c.ultimo_error?`<span class="pz-s bad">Error</span><div class="hint pz-err">${esc(c.ultimo_error)}</div>`:`<span class="pz-s ${c.ultimo_sync?'ok':'warn'}">${c.ultimo_sync?'Conectada':'Esperando datos'}</span><div class="hint">${pzAgo(c.ultimo_sync)}</div>`}</td>
    <td style="white-space:nowrap"><button class="btn" data-act="pz-save" data-id="${c.id}">Guardar</button> <button class="btn" data-act="pz-del" data-id="${c.id}">${S.pz.del===c.id?'¿Seguro? Quitar':'Quitar'}</button></td></tr>`}).join('')}
  <tr><td><select class="in" id="pz-new-cli" aria-label="Cliente"><option value="">Elegí un cliente…</option>${S.clients.filter(c=>c.active!==false).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<option value="${c.id}">${esc(c.name)}${nCtas(c.id)?` (ya tiene ${nCtas(c.id)}, sumar otra)`:''}</option>`).join('')}</select></td>
    <td><select class="in" id="pz-new-red" aria-label="Red" style="margin-bottom:4px"><option value="meta">Meta Ads</option><option value="google">Google Ads</option><option value="tiktok">TikTok Ads</option></select><input class="in pz-in" id="pz-new-act" placeholder="act_123456789" aria-label="Cuenta publicitaria"></td><td>${objSel('pz-new-obj','auto')}</td><td>${num('pz-new-meta',null,'Meta del mes','500')}</td><td>${amt('pz-new-pres',null,'Presupuesto del mes','2.500.000')}</td><td></td><td></td><td></td>
    <td><button class="btn pri" data-act="pz-add">${I.plus}Conectar</button></td></tr>
  </tbody></table></div>
  <p class="hint" style="padding:0 16px 14px;margin:0">El número de cuenta está en el Administrador de anuncios de Meta, arriba a la izquierda. Presupuesto e ingresos van en la moneda de la cuenta, con el monto completo (Gs. 2.500.000, no 2.500). Ventas e ingresos los informa el cliente cada mes: elegí arriba un mes anterior para cargar los suyos. Si un cliente tiene más de una cuenta publicitaria, conectá cada una eligiendo el mismo cliente: en su tablero se ven sumadas. Si el cliente trabaja dos objetivos a la vez (ej. formularios y marca), tocá <b>+ Objetivo</b> y cargá la meta y el presupuesto de cada uno: las campañas de reconocimiento cuentan en alcance.</p></section>`;
}
async function pzAct(a,id){
  const v=x=>{const el=document.getElementById(x);return el?el.value.trim():''};const n=x=>v(x)===''?null:Number(v(x));
  try{
    const m$=x=>pzParse(v(x));
    // Presupuestos en guaraníes muy bajos casi siempre son un error de tipeo (2.500 en vez de 2.500.000)
    const bajo=(x,cur)=>{const n=m$(x);return (cur||'PYG')==='PYG'&&n&&n<100000?n:0};
    if(a==='pz-add'||a==='pz-save'){const k=a+(id||'');const n=bajo(a==='pz-add'?'pz-new-pres':'pz-pres-'+id,a==='pz-add'?'PYG':(S.pz.cuentas.find(c=>c.id===id)||{}).moneda);
      if(n&&S.pz.presOk!==k){S.pz.presOk=k;toast(`El presupuesto quedó en Gs. ${pzNum(n)}. Si son ${pzNum(n)} mil, escribí ${pzNum(n*1000)}. Si está bien, tocá de nuevo para guardar.`,1);return}}
    if(a==='pz-add'){const cid=v('pz-new-cli');const act=v('pz-new-act').replace(/\s/g,'');const cl=S.clients.find(c=>c.id===cid);
      const red=v('pz-new-red')||'meta';
      if(!cl){toast('Elegí un cliente.',1);return}if(red==='meta'&&!/^(act_)?\d{5,}$/.test(act)){toast('Revisá el número de cuenta: son solo números, con o sin "act_" adelante.',1);return}
      if(red!=='meta'&&!/^[\d-]{5,}$/.test(act)){toast('Revisá el número de cuenta: el ID de la cuenta, tal como aparece en Windsor.ai.',1);return}
      await BO.pauta.saveCuenta({client_id:cid,cliente:cl.name,red,cuenta_id:red==='meta'?(act.startsWith('act_')?act:'act_'+act):act,objetivo:red==='meta'?v('pz-new-obj'):'conversiones',meta:n('pz-new-meta'),presupuesto:m$('pz-new-pres')});
      toast('Cuenta conectada. Los datos llegan en la próxima actualización.')}
    if(a==='pz-save'){const c0=S.pz.cuentas.find(c=>c.id===id)||{};
      // Lista de objetivos de la fila: si hay más de uno, objetivo/meta = el primero y presupuesto = la suma
      const ob=Array.from({length:pzNObj(c0)},(_,i)=>{const sf=i?'-'+i:'';return {tipo:v('pz-obj-'+id+sf),meta:n('pz-meta-'+id+sf),presupuesto:m$('pz-pres-'+id+sf)}});
      if(ob.length>1&&new Set(ob.map(o=>o.tipo)).size<ob.length){toast('Hay dos objetivos con el mismo tipo de resultado. Elegí uno distinto para cada uno (ej. leads y alcance).',1);return}
      const varios=ob.length>1,obj=ob[0].tipo;const cambio=obj&&obj!==c0.objetivo;
      const row={id,objetivo:obj,meta:ob[0].meta,presupuesto:varios?ob.reduce((t,o)=>t+(+o.presupuesto||0),0)||null:ob[0].presupuesto};
      if(varios||Array.isArray(c0.objetivos))row.objetivos=varios?ob:null;
      // Si cambia el objetivo, el robot vuelve a contar el último año con el objetivo nuevo
      if(cambio){try{await BO.pauta.saveCuenta(Object.assign({historial:false},row))}catch(e){if(!/historial/i.test(e.message||''))throw e;await BO.pauta.saveCuenta(row)}}
      else await BO.pauta.saveCuenta(row);
      if(S.pz.nObj)delete S.pz.nObj[id];
      await BO.pauta.saveVentas({cuenta:id,periodo:pzEditPer(),ventas:n('pz-ven-'+id),ingresos:m$('pz-ing-'+id)});S.pz.presOk=null;
      if(cambio){toast('Guardado. Recalculando resultados con el objetivo nuevo…');S.pz.busy=true;render();try{await BO.pauta.sync()}finally{S.pz.busy=false}}
      toast('Guardado')}
    if(a==='pz-obj-add'||a==='pz-obj-del'){const c0=S.pz.cuentas.find(c=>c.id===id);if(!c0)return;S.pz.nObj=S.pz.nObj||{};S.pz.nObj[id]=Math.min(4,Math.max(1,pzNObj(c0)+(a==='pz-obj-add'?1:-1)));
      // Lo que ya se escribió en la fila no se pierde al agregar o quitar un objetivo
      const keep={};document.querySelectorAll(`[id^="pz-"][id*="${id}"]`).forEach(el=>{if('value' in el)keep[el.id]=el.value});
      render();Object.entries(keep).forEach(([k,x])=>{const el=document.getElementById(k);if(el)el.value=x});return}
    if(a==='pz-del'){if(S.pz.del!==id){S.pz.del=id;render();return}S.pz.del=null;await BO.pauta.delCuenta(id);toast('Cuenta quitada')}
    if(a==='pz-sync'){S.pz.busy=true;render();const r=await BO.pauta.sync();S.pz.busy=false;const cs=(r&&r.cuentas)||[];const bad=cs.filter(x=>!x.ok);toast(!cs.length?'No hay cuentas activas para actualizar':bad.length?`${bad[0].cliente}: ${bad[0].error}`+(bad.length>1?` (y ${bad.length-1} más)`:''):'Datos actualizados',!!bad.length)}
  }catch(e){S.pz.busy=false;const msg=(e&&e.message)||'error';toast(/objetivos/i.test(msg)?'Falta un paso en Supabase para guardar varios objetivos: correr supabase/pauta/10_varios_objetivos.sql.':'No se pudo: '+msg,1)}
  await pzLoad();
}
