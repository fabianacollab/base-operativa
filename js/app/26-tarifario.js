/* Base · 26-tarifario — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ===== Tarifario y presupuestos con catálogo =====
   Todo vive en la colección privada "finanzas" (solo dirección): cat_<código> (planes y servicios), _tarifario (reglas y condiciones)
   y ppt_ con v:2 (presupuestos nuevos). El catálogo se importa desde un archivo: ESTE REPO ES PÚBLICO, no pongas precios acá.
   Un presupuesto en borrador lee el tarifario vigente. Al emitirlo se guarda una copia (snap) con importes, alcance, versión
   y condiciones: desde ahí ningún cambio de tarifa lo toca. Los ppt_ sin v:2 son los de antes y siguen con su editor. */
S.tp={q:'',cat:'',vista:'planes',est:'',imp:null,xls:null,conf:null};
const TP_EST=[['propuesto','En revisión'],['activo','Aprobado'],['inactivo','Inactivo']];
const TP_LIM=[['publicaciones','Publicaciones al mes'],['reels_dentro_del_total','Reels dentro de ese total'],['historias','Historias al mes'],['sesiones','Sesiones de producción al mes'],['horas_por_sesion','Horas por sesión'],['campanas_meta_activas','Campañas activas de Meta'],['variantes_extra_ads','Versiones extra para anuncios'],['reuniones','Reuniones al mes'],['rondas_por_lote','Rondas de cambios por lote mensual']];
const TP_TXT=[['perfil','Para quién es'],['estrategia','Estrategia'],['produccion','Producción'],['gestion','Gestión de perfiles'],['pauta','Gestión de pauta'],['seguimiento','Seguimiento']];
const TP_REEL=['AV08','AV09'],TP_POST=['DIG01','DIG02','DIG03','DIG04'],TP_HIST=['DIG05'];
const tpCat=()=>FD('cat_').sort((a,b)=>(a.ord||0)-(b.ord||0));
const tpBy=cod=>byId(S.fin,'cat_'+cod);
const tpReg=()=>byId(S.fin,'_tarifario')||{};
const tpHay=()=>S.fin.some(x=>String(x.id).startsWith('cat_'));
const tpEnt=v=>{const n=Number(v);return Number.isInteger(n)&&n>0?n:0};
const tpNum=p=>String(p.num||'').padStart(3,'0');
const tpPct=r=>String(Math.round((+r||0)*1000)/10).replace('.',',')+' %';
const tpVer=s=>(s.version||'')+(s.editado?` · editado ${s.editado}`:'');

/* ----- Cálculo ----- */
// Lee de la copia guardada si el presupuesto ya se emitió; si es borrador, del tarifario vigente
function tpCtx(p){
  const sn=p.snap,reg=sn?sn.reglas:tpReg(),cod=p.modo==='sueltos'?'':p.plan;
  const plan=sn?sn.plan:(cod?tpBy(cod)||null:null);
  const L=(p.items||[]).map((it,i)=>{
    const s=sn?sn.items[i]:it.libre?{nombre:it.nombre,precio:it.precio,unidad:it.unidad||'unidad',alcance:it.alcance||'',costo:it.costo}:tpBy(it.cod);
    const q=tpEnt(it.qty),pu=s?+s.precio||0:0;
    const dup=!!plan&&(plan.excluir||[]).includes(it.cod)&&!it.otra;
    return {it,i,s,q,pu,sub:pu*q,dup,ok:!!s&&!!it.ok&&!dup&&q>0,mensual:it.rec!=null?!!it.rec:!!s&&s.unidad==='mes'};
  });
  return {plan,reg,L};
}
function tpCalc(p){
  const {plan,reg,L}=tpCtx(p),ok=L.filter(x=>x.ok),sum=a=>a.reduce((t,x)=>t+x.sub,0),d=Math.min(100,Math.max(0,+p.dto||0))/100;
  const fee=plan?+plan.precio||0:0,mens=sum(ok.filter(x=>x.mensual)),unic=sum(ok.filter(x=>!x.mensual));
  const bruto=fee+mens+unic,dto=Math.round(bruto*d),honor=bruto-dto;
  const nuestra=p.pautaQuien==='collab',tasa=nuestra?+reg.recargo||0:0;
  // Con tarjeta de Collab se cobra inversión + recargo; con tarjeta del cliente la pauta no pasa por Collab
  const liq=inv=>{const rec=Math.round(inv*tasa);return {inv,rec,total:honor+(nuestra?inv:0)+rec,global:honor+inv+rec}};
  const est=liq(Math.max(0,Math.round(+p.pautaMonto||0))),real=p.pautaReal!=null&&p.pautaReal!==''?liq(Math.max(0,Math.round(+p.pautaReal))):null;
  const recu=fee+mens-Math.round((fee+mens)*d);
  const cs=(plan?[{c:+plan.costo||0,q:1}]:[]).concat(ok.map(x=>({c:+x.s.costo||0,q:x.q})));
  const cost=cs.length&&cs.every(x=>x.c>0)?cs.reduce((t,x)=>t+x.c*x.q,0):null,neto=honor/1.1; // margen sobre el precio sin IVA
  return {plan,reg,L,fee,mens,unic,bruto,dto,honor,nuestra,tasa,inv:est.inv,rec:est.rec,total:est.total,global:est.global,real,
    recu,siguiente:recu+(nuestra?est.inv+est.rec:0),compromiso:plan?(fee-Math.round(fee*d))*(+reg.permanencia||0):0,
    cost:cost||0,mg:cost!=null&&neto?(neto-cost)/neto*100:null};
}
// Cupos: un reel ocupa una publicación. Un reel excedente cubre a la vez el exceso de reels y el de publicaciones.
function tpCupo(p,plan,L){
  const m=(plan&&plan.lim)||{},mP=+m.publicaciones||0,mR=+m.reels_dentro_del_total||0,mH=+m.historias||0;
  const reels=p.pedReels===''||p.pedReels==null?null:+p.pedReels,pub=p.pedPub===''||p.pedPub==null?null:+p.pedPub,hist=p.pedHist===''||p.pedHist==null?null:+p.pedHist;
  const exR=Math.max(0,(reels??0)-mR),exP=Math.max(0,(pub??0)-mP),cambioMax=Math.max(0,exR-exP),cambio=Math.min(tpEnt(p.reemp),cambioMax);
  const q=(cods,ok)=>L.filter(x=>!x.it.libre&&cods.includes(x.it.cod)&&x.ok===ok&&!x.dup).reduce((t,x)=>t+x.q,0);
  const nR=exR-cambio,nP=Math.max(0,exP-exR),nH=Math.max(0,(hist??0)-mH);
  const f=(n,cods)=>({n,ok:q(cods,true),pend:q(cods,false),falta:Math.max(0,n-q(cods,true)-q(cods,false)),abierto:q(cods,true)<n});
  return {mP,mR,mH,pub,reels,hist,exR,exP,cambio,cambioMax,mal:reels!=null&&reels>(pub??mP),raro:[reels,pub,hist].some(v=>v!=null&&(!Number.isInteger(v)||v<0)),R:f(nR,TP_REEL),P:f(nP,TP_POST),H:f(nH,TP_HIST)};
}
const tpMarca=p=>norm(pptCli(p)).trim()+'|'+norm(p.marca||'').trim();
// Otro presupuesto con plan para la misma marca y el mismo mes
const tpChoque=(p,estados)=>p.modo==='sueltos'||!p.plan?null:pptList().find(o=>o.id!==p.id&&o.v===2&&o.modo!=='sueltos'&&o.plan&&o.mes===p.mes&&tpMarca(o)===tpMarca(p)&&estados.includes(o.estado));
function tpFaltas(p){
  const k=tpCalc(p),F=[];
  if(!pptCli(p).trim())F.push('Elegí el cliente o escribí su nombre.');
  if(p.modo!=='sueltos'){
    if(!k.plan)F.push('Elegí un plan.');else{
      if(k.plan.estado==='inactivo')F.push('Ese plan está inactivo en el tarifario.');
      if(!/^\d{4}-\d{2}$/.test(p.mes||''))F.push('Elegí el mes de inicio.');
      const c=tpCupo(p,k.plan,k.L);
      if(c.raro)F.push('Las cantidades pedidas tienen que ser números enteros.');
      if(c.mal)F.push('Hay más reels que publicaciones: los reels están dentro del total.');
      if(c.R.abierto)F.push(`Falta resolver ${c.R.n-c.R.ok} reel${c.R.n-c.R.ok>1?'s':''} fuera del plan.`);
      if(c.P.abierto)F.push(`Falta resolver ${c.P.n-c.P.ok} publicación${c.P.n-c.P.ok>1?'es':''} fuera del plan.`);
      if(c.H.abierto)F.push(`Falta resolver ${c.H.n-c.H.ok} historia${c.H.n-c.H.ok>1?'s':''} fuera del plan.`)}
  }else if(!k.L.length)F.push('Agregá al menos un servicio.');
  k.L.forEach(x=>{const n=(x.s&&x.s.nombre)||x.it.cod||'Línea libre';
    if(!x.s)F.push(`${n} ya no está en el tarifario: sacalo.`);
    else if(x.dup)F.push(`${n} ya está incluido en el plan: sacalo o indicá que es para otra cuenta.`);
    else if(!x.it.ok)F.push(`Falta confirmar ${n}.`);
    else if(!x.it.libre&&x.s.estado==='inactivo')F.push(`${n} está inactivo en el tarifario.`);
    if(x.it.libre&&(!(x.it.nombre||'').trim()||!tpEnt(x.it.precio)))F.push('Completá la descripción y el precio de la línea libre.')});
  return F;
}
const tpClienteOk=s=>({cod:s.cod||'',nombre:s.nombre||'',precio:+s.precio||0,unidad:s.unidad||'',alcance:s.alcance||'',version:tpVer(s),costo:+s.costo||0});
function tpSnap(p){
  const {plan,reg,L}=tpCtx(p),k=tpCalc(p);
  return {at:Date.now(),version:reg.version||'',cliente:pptCli(p),
    reglas:{recargo:+reg.recargo||0,permanencia:+reg.permanencia||0,aviso:+reg.aviso||0,pagoDias:reg.pagoDias||[],laminas:+reg.laminas||0,version:reg.version||''},
    plan:plan?Object.assign(tpClienteOk(plan),{canales:plan.canales||[],dash:plan.dash||[],lim:plan.lim||{},excluir:plan.excluir||[]},Object.fromEntries(TP_TXT.map(([f])=>[f,plan[f]||'']))):null,
    items:L.map(x=>tpClienteOk(x.s||{})),cond:tpConds(p),datosPago:reg.datosPago||'',
    totales:{honor:k.honor,inv:k.inv,rec:k.rec,total:k.total,global:k.global}};
}

/* ----- Condiciones para el cliente ----- */
// Textos base: los plazos y porcentajes salen de las reglas importadas. Cada uno se puede corregir o apagar en Tarifario › Condiciones.
function tpCondBase(r){
  const pd=(r.pagoDias||[]).length===2?`del día ${r.pagoDias[0]} al ${r.pagoDias[1]} de cada mes`:'al inicio de cada mes';
  return [
   ['pago_mes','Pago mensual','mensual',`Los servicios mensuales se pagan por adelantado, contra factura, ${pd}. Con pagos pendientes, el servicio se suspende hasta regularizarlos.`],
   ['pago_extra','Pago de adicionales','plan','Los adicionales confirmados se facturan junto con la cuota del mes en que se producen.'],
   ['pago_unico','Pago de trabajos únicos','unico','50 % para iniciar y 50 % contra la entrega final, antes de recibir los archivos definitivos.'],
   ['inicio','Inicio','siempre','El trabajo comienza una vez acreditado el primer pago.'],
   ['iva','Precios','siempre','Los importes están en guaraníes e incluyen IVA.'],
   ['pauta_cli','Inversión en medios','pauta_cliente','La inversión se aprueba por separado y el cliente la paga directamente a la plataforma con su tarjeta. No forma parte del cobro de Collab.'],
   ['pauta_col','Inversión en medios','pauta_collab',`La inversión se aprueba por separado. Se paga con tarjeta de Collab: el cliente reintegra lo invertido más un recargo del ${tpPct(r.recargo)}, calculado solo sobre ese monto. El importe final se liquida según la inversión efectivamente pagada.`],
   ['vigencia','Permanencia','plan',`El plan requiere una permanencia mínima de ${+r.permanencia||0} ${+r.permanencia===1?'mes':'meses'}. La aprobación de esta propuesta habilita la firma del contrato.`],
   ['cancel','Cancelación','mensual',`La cancelación anticipada se avisa con al menos ${+r.aviso||0} días. Los pagos realizados no se reembolsan.`],
   ['cancel_u','Cancelación','unico','Si el cliente cancela un trabajo iniciado, los pagos realizados no se reembolsan. Si lo ya hecho supera ese monto, se abona la diferencia.'],
   ['conteo','Cómo se cuentan las piezas','plan',`Un reel ocupa una publicación. Un carrusel de hasta ${+r.laminas||5} láminas ocupa una publicación. Una pieza replicada en varias redes cuenta una sola vez. Cada pantalla de historia cuenta por separado.`],
   ['cupos','Cupos y extras','plan','Los cupos se renuevan cada mes. Los extras se confirman antes de producir.'],
   ['sesion','Producción','plan','Cada sesión se realiza en una sola sede, dentro de las horas indicadas en el plan. El equipo coordina recursos externos y el cliente aprueba su costo por separado.'],
   ['rev_plan','Revisiones','plan','Dos rondas de comentarios consolidados por lote mensual. Un nuevo concepto o rodaje se cotiza aparte.'],
   ['rev_uni','Revisiones de servicios individuales','items','Cada servicio incluye una ronda de comentarios consolidados, salvo que su alcance indique otra cosa. Un nuevo concepto o rodaje se cotiza aparte.'],
   ['externos','Costos externos','siempre','Impresión, fabricación, instalación, traslados, estudios, talentos, licencias y proveedores se presupuestan aparte, salvo inclusión expresa.'],
   ['aprob','Aprobaciones','siempre','El cliente responde dentro de las 48 horas hábiles. Las demoras en aprobaciones, accesos o materiales trasladan las fechas de entrega.'],
   ['materiales','Materiales del cliente','siempre','El cliente garantiza que tiene los derechos de uso de las marcas, imágenes, textos y datos que entrega.'],
   ['resultados','Resultados','siempre','Collab aplica estrategia, gestión y optimización profesional, pero no garantiza una cantidad determinada de ventas, consultas ni seguidores. Tampoco responde por rechazos, caídas o cambios de políticas de las plataformas.'],
   ['derechos','Confidencialidad y derechos','plan','La información y el contenido se tratan como confidenciales. El contrato establece cómo se comparten los derechos de propiedad intelectual.'],
   ['derechos_u','Confidencialidad y derechos','unico','La información compartida se trata como confidencial. Las piezas finales aprobadas pasan al cliente una vez abonado el total. Los archivos editables se entregan solo si el servicio los menciona.'],
   ['acepta','Aceptación','siempre','La aprobación por escrito (correo, WhatsApp o firma) o el primer pago implican la aceptación de esta propuesta y sus condiciones.']
  ].map(([k,tema,aplica,txt])=>({k,tema,aplica,txt}));
}
function tpConds(p){
  if(p.snap)return p.snap.cond||[];
  const r=tpReg(),k=tpCalc(p),ov=r.cond||{},plan=!!k.plan,ok=k.L.filter(x=>x.ok);
  const si={siempre:true,plan,items:ok.length>0,mensual:plan||ok.some(x=>x.mensual),unico:!plan&&ok.some(x=>!x.mensual),pauta_cliente:k.inv>0&&!k.nuestra,pauta_collab:k.inv>0&&k.nuestra};
  return tpCondBase(r).filter(c=>si[c.aplica]&&!(ov[c.k]||{}).off&&(c.k!=='pago_extra'||ok.length)).map(c=>({tema:c.tema,txt:(ov[c.k]||{}).txt||c.txt}));
}

/* ----- Importar el catálogo ----- */
const TP_F={plan:['nombre','precio','unidad','precioConf','alcanceEst','canales','dash','lim','excluir'].concat(TP_TXT.map(x=>x[0])),serv:['cat','nombre','precio','unidad','alcance']};
const TP_FN={cat:'categoría',lim:'límites',dash:'panel',excluir:'incluidos',precioConf:'precio confirmado',alcanceEst:'estado del alcance',gestion:'gestión',produccion:'producción'};
const tpEq=(a,b)=>{const n=v=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v;return JSON.stringify(n(a)??'')===JSON.stringify(n(b)??'')};
// Revisa el archivo entero. Si algo está mal no se importa nada.
function tpValida(j){
  const E=[];if(!j||typeof j!=='object'||!Array.isArray(j.planes)||!Array.isArray(j.servicios))return {E:['El archivo no tiene planes y servicios. Elegí el catálogo en formato JSON.'],R:[]};
  if(j.moneda!=='PYG')E.push('La moneda tiene que ser PYG.');
  if(j.iva_incluido!==true)E.push('El catálogo tiene que indicar que los precios incluyen IVA.');
  if(!j.version)E.push('Falta la versión del catálogo.');
  if(!j.reglas||!(+j.reglas.permanencia_meses>=0)||!(+j.reglas.recargo_tarjeta_collab>=0))E.push('Faltan las reglas de permanencia y recargo.');
  const vis=new Set(),R=[];
  const chk=(x,t,i)=>{const id=String((x&&x.id)||'').trim();
    if(!/^[A-Z]{2,5}\d{2,3}$/.test(id)){E.push(`Código inválido en ${t} ${i+1}: "${id}".`);return null}
    if(vis.has(id)){E.push(`El código ${id} está repetido.`);return null}vis.add(id);
    if(!Number.isInteger(x.precio_pyg)||x.precio_pyg<=0)E.push(`${id}: el precio tiene que ser un entero mayor a cero.`);
    if(!x.nombre||!x.unidad)E.push(`${id}: falta el nombre o la unidad.`);return id};
  j.planes.forEach((x,i)=>{const id=chk(x,'plan',i);if(!id)return;const L=x.limites_mensuales||{};
    TP_LIM.forEach(([k])=>{if(!Number.isInteger(L[k])||L[k]<0)E.push(`${id}: revisá el límite "${k}".`)});
    R.push({id,tipo:'plan',ord:i,d:Object.assign({nombre:x.nombre,precio:x.precio_pyg,unidad:x.unidad,precioConf:!!x.precio_confirmado,alcanceEst:x.estado_alcance||'',canales:x.canales||[],dash:x.dashboard_tiempo_real||[],lim:Object.fromEntries(TP_LIM.map(([k])=>[k,L[k]])),excluir:x.excluir_cobro_duplicado||[]},Object.fromEntries(TP_TXT.map(([f])=>[f,x[f]||''])))})});
  // Solo entran campos conocidos: origen, precios anteriores e históricos quedan afuera
  j.servicios.forEach((x,i)=>{const id=chk(x,'servicio',i);if(!id)return;if(/hist[oó]rico/i.test(x.estado||'')){E.push(`${id} figura como histórico: no puede entrar como servicio.`);return}
    R.push({id,tipo:'serv',ord:100+i,d:{cat:x.categoria||'Otro',nombre:x.nombre,precio:x.precio_pyg,unidad:x.unidad,alcance:x.alcance||''}})});
  return {E,R};
}
function tpPrepara(j,archivo){
  const {E,R}=tpValida(j),o={archivo,E,j,nuevos:[],cambian:[],tuyos:[],iguales:0,faltan:[],docs:R,pisar:false};if(E.length)return o;
  R.forEach(r=>{const cur=tpBy(r.id);if(!cur){o.nuevos.push(r);return}
    const base=cur.base||{};const ch=[],mio=[];
    TP_F[r.tipo].forEach(f=>{if(tpEq(cur[f],r.d[f]))return;(tpEq(cur[f],base[f])?ch:mio).push(f)});
    if(ch.length)o.cambian.push({r,cur,f:ch});if(mio.length)o.tuyos.push({r,cur,f:mio});if(!ch.length&&!mio.length)o.iguales++});
  const ids=new Set(R.map(r=>r.id));o.faltan=tpCat().filter(c=>!ids.has(c.cod));
  o.versionAnt=tpReg().version||'';return o;
}
function tpDocs(o){
  const D={},v=o.j.version,now=Date.now();
  o.docs.forEach(r=>{const cur=tpBy(r.id),base=(cur&&cur.base)||{};let n;
    if(!cur)n=Object.assign({kind:'cat',tipo:r.tipo,cod:r.id,ord:r.ord,estado:r.tipo==='plan'?'activo':'propuesto',alcanceConf:false},r.d);
    else{n=Object.assign({},cur,{tipo:r.tipo,ord:r.ord});let toca=false;
      TP_F[r.tipo].forEach(f=>{if(!tpEq(cur[f],r.d[f])&&(o.pisar||tpEq(cur[f],base[f]))){n[f]=r.d[f];if(['precio','alcance','unidad','lim'].includes(f))toca=true}});
      if(toca){if(r.tipo==='serv'&&n.estado==='activo')n.estado='propuesto';if(r.tipo==='plan')n.alcanceConf=false} // lo que cambia vuelve a revisión
      if(o.pisar)delete n.editado}
    n.version=v;n.base=r.d;delete n.id;delete n.updatedAt;
    const c0=cur&&Object.assign({},cur);if(c0){delete c0.id;delete c0.updatedAt}
    if(!c0||!tpEq(c0,n))D['cat_'+r.id]=Object.assign(n,{updatedAt:now})});
  const g=o.j.reglas,reg=tpReg(),nr=Object.assign({},reg);delete nr.id;const rb=reg.base||{};
  const rd={permanencia:+g.permanencia_meses,pagoDias:g.pago_dias||[],aviso:+g.aviso_cancelacion_dias||0,recargo:+g.recargo_tarjeta_collab,laminas:+g.laminas_por_carrusel||5};
  Object.keys(rd).forEach(f=>{if(reg[f]==null||o.pisar||tpEq(reg[f],rb[f]))nr[f]=rd[f]});
  if(!tpEq(reg.base,rd)||reg.version!==v)D._tarifario=Object.assign(nr,{kind:'tarifario',version:v,base:rd,importado:now,updatedAt:now});
  return D;
}
async function tpImportar(){
  const o=S.tp.imp;if(!o||o.E.length||o.busy)return;const D=tpDocs(o),n=Object.keys(D).length;
  if(!n){S.tp.imp=null;toast('El tarifario ya está al día: no se duplicó nada.');render();return}
  o.busy=true;render();
  try{await BO.importAll({finanzas:D});
    Object.entries(D).forEach(([id,d])=>{const k=S.fin.findIndex(x=>x.id===id),v=Object.assign({id},d);if(k<0)S.fin.push(v);else S.fin[k]=v});
    S.tp.imp=null;toast(`Tarifario ${o.j.version} guardado: ${tpCat().filter(x=>x.tipo==='plan').length} planes y ${tpCat().filter(x=>x.tipo==='serv').length} servicios.`)}
  catch(e){o.busy=false;toast('No se pudo guardar el tarifario: '+((e&&e.message)||'sin conexión'),1)}
  render();
}
/* Excel de revisión: lee precios por código (hojas Planes y Servicios) y muestra diferencias. La hoja Revisión no se lee. */
async function tpZip(buf){
  const v=new DataView(buf),u8=new Uint8Array(buf);let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('no es un Excel');
  const F={};let o=v.getUint32(e+16,true);const n=v.getUint16(e+10,true),td=new TextDecoder();
  for(let i=0;i<n;i++){const nl=v.getUint16(o+28,true),name=td.decode(u8.subarray(o+46,o+46+nl));F[name]={m:v.getUint16(o+10,true),s:v.getUint32(o+20,true),h:v.getUint32(o+42,true)};o+=46+nl+v.getUint16(o+30,true)+v.getUint16(o+32,true)}
  return async name=>{const f=F[name];if(!f)return null;const st=f.h+30+v.getUint16(f.h+26,true)+v.getUint16(f.h+28,true),d=u8.slice(st,st+f.s);
    const t=f.m===0?td.decode(d):await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();return new DOMParser().parseFromString(t,'application/xml')};
}
async function tpLeeExcel(file){
  const get=await tpZip(await file.arrayBuffer()),q=(d,t)=>[...d.getElementsByTagNameNS('*',t)];
  const wb=await get('xl/workbook.xml'),rel=await get('xl/_rels/workbook.xml.rels'),ss=await get('xl/sharedStrings.xml');if(!wb||!rel)throw new Error('no es un Excel');
  const txt=n=>q(n,'t').map(t=>t.textContent).join(''),SS=ss?q(ss,'si').map(txt):[];
  const hoja=async nom=>{const s=q(wb,'sheet').find(x=>norm(x.getAttribute('name'))===nom);if(!s)return [];const rid=[...s.attributes].find(a=>a.localName==='id'&&a.name!=='sheetId').value;
    const t=q(rel,'Relationship').find(r=>r.getAttribute('Id')===rid).getAttribute('Target'),d=await get(t.startsWith('/')?t.slice(1):'xl/'+t);
    return q(d,'row').map(r=>{const o={};q(r,'c').forEach(c=>{const k=c.getAttribute('r').replace(/\d/g,''),ty=c.getAttribute('t'),vv=q(c,'v')[0];o[k]=ty==='s'?SS[+vv.textContent]:ty==='inlineStr'?txt(c):vv?(ty==='str'?vv.textContent:Number(vv.textContent)):''});return o})};
  const P=[],sv=await hoja('servicios'),pl=await hoja('planes');
  const cab=sv.find(r=>Object.values(r).includes('Código'))||{},col=re=>Object.keys(cab).find(k=>re.test(cab[k])),cC=col(/^Código/),cP=col(/^Precio/),cN=col(/^Servicio/);
  if(cC&&cP)sv.forEach(r=>{if(/^[A-Z]{2,5}\d{2,3}$/.test(r[cC]||''))P.push({cod:r[cC],precio:r[cP],nombre:r[cN]})});
  const h=pl.find(r=>/^Honorarios/.test(r.B||'')),ref=pl.find(r=>/^Referencia interna/.test(r.B||''));
  if(h&&ref)Object.keys(ref).filter(k=>k!=='B').forEach(k=>{const m=/^([A-Z]+\d+)/.exec(ref[k]||'');if(m)P.push({cod:m[1],precio:h[k],nombre:''})});
  return P;
}
function tpCompara(P,archivo){
  const o={archivo,dif:[],mal:[],nuevos:[],n:P.length,faltan:[]},vis=new Set();
  P.forEach(x=>{const c=tpBy(x.cod);if(vis.has(x.cod)){o.mal.push(`${x.cod} está repetido en el Excel.`);return}vis.add(x.cod);
    if(!c){o.nuevos.push(x.cod);return}if(!tpEnt(x.precio)){o.mal.push(`${x.cod}: el precio "${x.precio}" no es un entero mayor a cero.`);return}
    if(+c.precio!==x.precio)o.dif.push({cod:x.cod,nombre:c.nombre,antes:+c.precio,desp:x.precio})});
  o.faltan=tpCat().filter(c=>!vis.has(c.cod)).map(c=>c.cod);return o;
}
function tpArchivo(){
  const i=document.createElement('input');i.type='file';i.accept='.json,.xlsx,application/json';
  i.onchange=async()=>{const f=i.files[0];if(!f)return;await tpAbrir(f)};i.click();
}
async function tpAbrir(f){
  S.tp.imp=S.tp.xls=null;
  if(/\.xlsx$/i.test(f.name)){if(!tpHay()){toast('Primero importá el catálogo en formato JSON. El Excel solo sirve para comparar precios.',1);return}
    try{const P=await tpLeeExcel(f);if(!P.length)throw new Error('sin precios');S.tp.xls=tpCompara(P,f.name)}catch(e){toast('No se pudieron leer los precios de ese Excel.',1);return}}
  else{let j;try{j=JSON.parse(await f.text())}catch(e){toast('Ese archivo no se puede leer. Elegí el catálogo en formato JSON.',1);return}S.tp.imp=tpPrepara(j,f.name)}
  render();
}

/* ----- Pantalla Tarifario ----- */
const tpEstTag=s=>s.tipo==='plan'?`<span class="pz-s ${s.precioConf?'ok':'warn'}">Precio ${s.precioConf?'confirmado':'sin confirmar'}</span> <span class="pz-s ${s.alcanceConf?'ok':'warn'}">Alcance ${s.alcanceConf?'confirmado':'propuesto'}</span>`
  :s.estado==='activo'?'':`<span class="pz-s ${s.estado==='inactivo'?'bad':'warn'}">${s.estado==='inactivo'?'Inactivo':'En revisión'}</span>`;
const tpIn=(c,f,t,v,at)=>t==='gs'?`<span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" id="ct-${c.cod}-${f}" data-ct="${c.cod}|${f}|gs" value="${gsF(v)}" ${at||''}></span>`
  :t==='area'?`<textarea class="in" id="ct-${c.cod}-${f}" data-ct="${c.cod}|${f}|tx" ${at||'rows="3"'}>${esc(v||'')}</textarea>`
  :`<input class="in" ${t==='num'?'type="number" min="0" step="1"':''} id="ct-${c.cod}-${f}" data-ct="${c.cod}|${f}|${t}" value="${esc(v??'')}" ${at||''}>`;
const tpBusca=(L,q,cat)=>{const n=norm(q).trim().split(/\s+/).filter(Boolean);return L.filter(s=>(!cat||s.cat===cat)&&n.every(w=>norm(s.cod+' '+s.nombre+' '+(s.cat||'')).includes(w)))};
const tpServs=()=>tpCat().filter(s=>s.tipo==='serv');
const tpPlanes=()=>tpCat().filter(s=>s.tipo==='plan');
const tpCats=()=>[...new Set(tpServs().map(s=>s.cat))];
function tpImpHtml(){
  const o=S.tp.imp,x=S.tp.xls,fv=(f,v)=>f==='precio'?gs(v):typeof v==='string'||typeof v==='number'?esc(String(v)).slice(0,90):'';
  const fila=(y)=>`<div class="hint">${y.r.id} · ${esc(y.cur.nombre)}: ${y.f.map(f=>f==='precio'?`${gs(y.cur.precio)} → ${gs(y.r.d.precio)}`:(TP_FN[f]||f)).join(', ')}</div>`;
  if(o){
    if(o.E.length)return `<section class="panel tp-imp"><div class="ph"><h3>No se importó nada</h3><button class="btn ghost" data-act="tp-imp-x">Cerrar</button></div><div class="als"><div class="al bad"><b>!</b><div><div class="ttl">${esc(o.archivo)} tiene ${o.E.length} problema${o.E.length>1?'s':''}</div>${o.E.slice(0,12).map(e=>`<div class="hint">${esc(e)}</div>`).join('')}</div></div></div></section>`;
    const nada=!o.nuevos.length&&!o.cambian.length&&!(o.pisar&&o.tuyos.length);
    return `<section class="panel tp-imp"><div class="ph"><h3>Revisá antes de guardar · versión ${esc(o.j.version)}</h3><span class="hint">${o.versionAnt?`Hoy usás la ${esc(o.versionAnt)}`:'Primera carga'}</span></div>
     <div class="als"><div class="al ${nada?'ok':''}"><b>${nada?'✓':'•'}</b><div><div class="ttl">${o.nuevos.length} nuevos · ${o.cambian.length} con cambios · ${o.iguales} iguales</div>
      <div class="hint">El archivo trae ${o.docs.filter(d=>d.tipo==='plan').length} planes y ${o.docs.filter(d=>d.tipo==='serv').length} servicios. Los servicios nuevos o con precio cambiado quedan "En revisión". Los presupuestos ya emitidos no cambian.</div>${o.cambian.slice(0,30).map(fila).join('')}</div></div>
      ${o.tuyos.length?`<div class="al warn"><b>!</b><div><div class="ttl">${o.tuyos.length} tienen correcciones tuyas distintas del archivo</div>${o.tuyos.slice(0,30).map(fila).join('')}<label class="hint" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="tp-pisar" data-tpp ${o.pisar?'checked':''}> Reemplazar mis correcciones por lo que dice el archivo</label></div></div>`:''}
      ${o.faltan.length?`<div class="al warn"><b>!</b><div><div class="ttl">${o.faltan.length} códigos tuyos no vienen en este archivo</div><div class="hint">${o.faltan.map(c=>c.cod).join(', ')}. No se borran: si ya no los vendés, pasalos a Inactivo.</div></div></div>`:''}</div>
     <div class="tp-bt"><button class="btn pri" data-act="tp-imp-ok" ${o.busy?'disabled':''}>${o.busy?'Guardando…':'Guardar en el tarifario'}</button><button class="btn ghost" data-act="tp-imp-x">Cancelar</button></div></section>`;
  }
  if(x)return `<section class="panel tp-imp"><div class="ph"><h3>Precios del Excel contra Base</h3><span class="hint">${esc(x.archivo)} · ${x.n} códigos leídos</span></div>
    ${x.dif.length?`<div class="tbl adm"><table><thead><tr><th>Código</th><th>Servicio</th><th class="n">En Base</th><th class="n">En el Excel</th><th class="n">Diferencia</th></tr></thead><tbody>${x.dif.map(d=>`<tr><td class="money">${d.cod}</td><td>${esc(d.nombre)}</td><td class="n money">${nf(d.antes)}</td><td class="n money">${nf(d.desp)}</td><td class="n money">${d.desp>d.antes?'+':''}${nf(d.desp-d.antes)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="als"><div class="al ok"><b>✓</b><div><div class="ttl">Los precios coinciden</div></div></div></div>'}
    ${x.mal.length||x.nuevos.length||x.faltan.length?`<div class="als" style="padding-top:12px"><div class="al warn"><b>!</b><div>${x.mal.map(m=>`<div class="hint">${esc(m)}</div>`).join('')}${x.nuevos.length?`<div class="hint">No existen en Base: ${esc(x.nuevos.join(', '))}. Los códigos nuevos se cargan con el catálogo JSON.</div>`:''}${x.faltan.length?`<div class="hint">Están en Base y no en el Excel: ${x.faltan.join(', ')}.</div>`:''}</div></div></div>`:''}
    <div class="tp-bt">${x.dif.length?`<button class="btn pri" data-act="tp-xls-ok">Usar los precios del Excel (${x.dif.length})</button>`:''}<button class="btn ghost" data-act="tp-imp-x">Cerrar</button></div></section>`;
  return '';
}
function tpPantalla(){
  const r=tpReg(),v=S.tp.vista,hay=tpHay();
  const cab=`<div class="tools" style="margin-bottom:12px">${hay?`<div class="seg">${[['planes','Planes'],['serv','Servicios'],['cond','Condiciones']].map(([k,l])=>`<button class="${v===k?'on':''}" data-act="tp-vista" data-t="${k}">${l}</button>`).join('')}</div>`:''}<button class="btn ${hay?'':'pri'}" data-act="tp-file">Importar catálogo o comparar Excel</button>${hay?`<span class="hint">Versión ${esc(r.version||'')}</span>`:''}</div>${tpImpHtml()}`;
  if(!hay)return cab+(S.tp.imp?'':`<div class="panel empty"><b>Todavía no está cargado el tarifario</b>Tocá "Importar catálogo" y elegí tu archivo Collab_Catalogo.json. Vas a ver un resumen antes de guardar.</div>`);
  if(v==='planes')return cab+tpPlanes().map(c=>`<section class="panel" style="margin-bottom:14px"><div class="ph"><h3>${esc(c.nombre)}</h3><span class="mono hint">${c.cod}</span><span style="margin-left:auto">${tpEstTag(c)}</span></div>
    <div class="tcgrid"><div class="f"><label for="ct-${c.cod}-nombre">Nombre</label>${tpIn(c,'nombre','tx',c.nombre)}</div><div class="f"><label for="ct-${c.cod}-precio">Precio final por ${esc(c.unidad)} (IVA incluido)</label>${tpIn(c,'precio','gs',c.precio)}</div>
     <div class="f"><label for="ct-${c.cod}-canales">Canales (separados por coma)</label>${tpIn(c,'canales','lista',(c.canales||[]).join(', '))}</div>
     <div class="f"><label for="ct-${c.cod}-precioConf">Precio</label><select class="in" id="ct-${c.cod}-precioConf" data-ct="${c.cod}|precioConf|bool"><option value="1" ${c.precioConf?'selected':''}>Confirmado</option><option value="" ${c.precioConf?'':'selected'}>Sin confirmar</option></select></div>
     <div class="f"><label for="ct-${c.cod}-alcanceConf">Alcance</label><select class="in" id="ct-${c.cod}-alcanceConf" data-ct="${c.cod}|alcanceConf|bool"><option value="" ${c.alcanceConf?'':'selected'}>Propuesto</option><option value="1" ${c.alcanceConf?'selected':''}>Confirmado</option></select>${c.alcanceEst?`<span class="hint">${esc(c.alcanceEst)}</span>`:''}</div>
     <div class="f"><label for="ct-${c.cod}-estado">Estado</label><select class="in" id="ct-${c.cod}-estado" data-ct="${c.cod}|estado|tx"><option value="activo">Activo</option><option value="inactivo" ${c.estado==='inactivo'?'selected':''}>Inactivo</option></select></div></div>
    <div class="tp-lim">${TP_LIM.map(([k,l])=>`<div class="f"><label for="ct-${c.cod}-lim.${k}">${l}</label>${tpIn(c,'lim.'+k,'num',(c.lim||{})[k])}</div>`).join('')}</div>
    <div class="fields2" style="padding:0 16px 14px">${TP_TXT.map(([k,l])=>`<div class="f"><label for="ct-${c.cod}-${k}">${l}</label>${tpIn(c,k,'area',c[k])}</div>`).join('')}
     <div class="f"><label for="ct-${c.cod}-costo">Costo para Collab (interno, opcional)</label>${tpIn(c,'costo','gs',c.costo)}</div></div></section>`).join('');
  if(v==='cond'){
    const ap={siempre:'Siempre',plan:'Solo con plan',items:'Con servicios o adicionales',mensual:'Con servicios mensuales',unico:'Con servicios sueltos',pauta_cliente:'Pauta con tarjeta del cliente',pauta_collab:'Pauta con tarjeta de Collab'},ov=r.cond||{};
    const nm=(f,l,at)=>`<div class="f"><label for="fd-_tarifario-${f}">${l}</label>${fdNum('_tarifario',f,r[f],at)}</div>`;
    return cab+`<section class="panel" style="margin-bottom:14px"><div class="ph"><h3>Reglas</h3><span class="hint">Se usan en los cálculos y en los textos de abajo</span></div><div class="tcgrid">
      ${nm('permanencia','Permanencia de los planes (meses)','min="0" step="1"')}${nm('aviso','Aviso de cancelación (días)','min="0" step="1"')}
      <div class="f"><label for="tp-rec">Recargo por usar tarjeta de Collab (%)</label><input type="number" class="in" id="tp-rec" data-tprec min="0" step="0.1" value="${Math.round((+r.recargo||0)*1000)/10}"></div>
      </div><div style="padding:0 16px 14px"><label class="lbl" for="fd-_tarifario-datosPago">Datos para transferir (salen en la propuesta)</label><textarea class="in" rows="2" id="fd-_tarifario-datosPago" data-fd="_tarifario|datosPago|tx" placeholder="Banco, titular, cuenta y RUC">${esc(r.datosPago||'')}</textarea></div></section>
     <section class="panel"><div class="ph"><h3>Condiciones de la propuesta</h3><span class="hint">Cada presupuesto muestra solo las que le corresponden</span></div><div class="tp-conds">${tpCondBase(r).map(c=>{const o=ov[c.k]||{};return `<div class="tp-cond ${o.off?'off':''}"><div><b>${c.tema}</b><span class="hint">${ap[c.aplica]}</span><label class="hint"><input type="checkbox" id="tpc-on-${c.k}" data-tpc="${c.k}|on" ${o.off?'':'checked'}> Mostrar</label>${o.txt?`<button class="btn ghost" data-act="tp-cond-base" data-id="${c.k}">Volver al texto original</button>`:''}</div><textarea class="in" rows="${(o.txt||c.txt).length>190?4:2}" id="tpc-${c.k}" data-tpc="${c.k}|txt" aria-label="${c.tema}">${esc(o.txt||c.txt)}</textarea></div>`}).join('')}</div></section>`;
  }
  const L=tpBusca(tpServs(),S.tp.q,S.tp.cat).filter(s=>!S.tp.est||s.estado===S.tp.est),rev=L.filter(s=>s.estado==='propuesto');
  return cab+`<div class="tools" style="margin-bottom:12px"><input class="in" id="tp-q" data-tpq placeholder="Buscar por nombre o código" value="${esc(S.tp.q)}"><select class="in" id="tp-cat" data-tpf="cat" aria-label="Categoría"><option value="">Todas las categorías</option>${tpCats().map(c=>`<option ${S.tp.cat===c?'selected':''}>${esc(c)}</option>`).join('')}</select><select class="in" id="tp-est" data-tpf="est" aria-label="Estado"><option value="">Todos los estados</option>${TP_EST.map(([k,l])=>`<option value="${k}" ${S.tp.est===k?'selected':''}>${l}</option>`).join('')}</select><span class="hint">${L.length} servicios</span>${rev.length?`<button class="btn" data-act="tp-aprobar">${S.tp.conf==='apr'?`¿Aprobar los ${rev.length} de esta lista?`:'Aprobar los de esta lista'}</button>`:''}</div>
   <section class="panel tbl adm"><table style="min-width:1240px"><thead><tr><th>Código</th><th>Servicio</th><th>Qué incluye</th><th>Unidad</th><th class="n">Precio final</th><th class="n">Costo (interno)</th><th class="n">Margen</th><th>Estado</th></tr></thead><tbody>
   ${L.map(s=>`<tr><td class="money">${s.cod}</td><td>${tpIn(s,'nombre','tx',s.nombre,'style="min-width:190px" aria-label="Nombre"')}${tpIn(s,'cat','tx',s.cat,'style="margin-top:4px" aria-label="Categoría"')}</td><td>${tpIn(s,'alcance','area',s.alcance,'rows="4" style="min-width:320px" aria-label="Qué incluye"')}</td><td>${tpIn(s,'unidad','tx',s.unidad,'style="width:100px" aria-label="Unidad"')}</td><td class="n">${tpIn(s,'precio','gs',s.precio,'style="width:130px;text-align:right" aria-label="Precio"')}</td><td class="n">${tpIn(s,'costo','gs',s.costo,'style="width:130px;text-align:right" aria-label="Costo"')}</td><td class="n">${+s.costo?mgTag(mgOf(s.precio/1.1,+s.costo),+finCfg().meta||30):'—'}</td><td><select class="in" id="ct-${s.cod}-estado" data-ct="${s.cod}|estado|tx" aria-label="Estado">${TP_EST.map(([k,l])=>`<option value="${k}" ${s.estado===k?'selected':''}>${l}</option>`).join('')}</select></td></tr>`).join('')||'<tr><td colspan="8" class="hint">Nada coincide con la búsqueda.</td></tr>'}</tbody></table></section>`;
}

/* ----- Editor del presupuesto nuevo ----- */
function tpTotHtml(k,p){
  const f=(l,v,c)=>`<div class="${c||''}"><span>${l}</span><b class="money">${v}</b></div>`,plan=!!k.plan,otroMes=k.recu>0;
  return `<div class="tp-tot">
   ${plan?f('Honorario mensual del plan',gs(k.fee)):''}${k.mens?f(plan?'Adicionales de todos los meses':'Servicios mensuales',gs(k.mens)):''}${k.unic||!plan?f(plan?'Adicionales de este mes':'Trabajos únicos',gs(k.unic)):''}
   ${k.dto?f(`Descuento ${String(+p.dto).replace('.',',')} %`,'−'+gs(k.dto)):''}${f('Honorarios de Collab',gs(k.honor),'sub')}
   ${k.nuestra?f('Inversión en medios (estimada)',gs(k.inv))+f(`Recargo ${tpPct(k.tasa)} sobre la inversión`,gs(k.rec)):''}
   ${f(otroMes?'Total a pagar a Collab, primer mes':'Total a pagar a Collab',gs(k.total),'big')}
   ${otroMes&&k.siguiente!==k.total?f('Desde el segundo mes',gs(k.siguiente)):''}
   ${!k.nuestra&&k.inv?f('Inversión en medios que el cliente paga a la plataforma (estimada)',gs(k.inv)):''}
   ${f('Desembolso global del cliente',gs(k.global),'sub')}
   ${k.compromiso?`<div class="nota">Compromiso mínimo del plan: ${k.reg.permanencia} meses, ${gs(k.compromiso)} en total. Es informativo, no se suma al primer cobro.</div>`:''}</div>`;
}
function tpCupoHtml(p,k){
  const c=tpCupo(p,k.plan,k.L),A=[],al=(l,t,d,b)=>A.push(`<div class="al ${l}"><b>${l==='ok'?'✓':'!'}</b><div><div class="ttl">${t}</div><div class="hint">${d}</div>${b?`<div class="tp-bt" style="padding:8px 0 0">${b}</div>`:''}</div></div>`);
  const pr=cod=>{const s=tpBy(cod);return s&&s.estado!=='inactivo'?s:null},bt=(cod,n,txt)=>{const s=pr(cod);return s?`<button class="btn" data-act="tp-sug" data-id="${p.id}" data-c="${cod}" data-n="${n}">${txt}: ${cod} · ${gs(s.precio*n)}</button>`:''};
  if(c.mal)al('bad','Hay más reels que publicaciones','Los reels están dentro del total de publicaciones. Una pieza repetida en varias redes cuenta una sola vez.');
  if(c.raro)al('bad','Usá números enteros','Las cantidades pedidas no pueden tener decimales ni ser negativas.');
  if(c.exR){
    const n=c.R.falta,ex=`El plan incluye ${c.mR} reels y piden ${c.reels}.${c.exP?` También pasan las ${c.mP} publicaciones: cada reel extra cubre los dos excesos y se cobra una sola vez.`:''}`;
    const cm=c.cambioMax?(c.cambio<c.cambioMax&&(n||c.R.pend)?`<button class="btn" data-act="tp-reemp" data-id="${p.id}" data-n="${c.cambio+1}">Reemplazar una gráfica, sin adicional</button>`:'')+(c.cambio?`<button class="btn ghost" data-act="tp-reemp" data-id="${p.id}" data-n="0">Deshacer reemplazo</button>`:''):'';
    if(n)al('warn',`${n} reel${n>1?'s':''} fuera del plan`,`${ex} ¿Queda tiempo de rodaje en la sesión contratada?`,bt('AV09',n,'Sí, sumar')+bt('AV08',n,'No, producción aparte')+cm);
    else if(c.R.abierto)al('warn','Falta confirmar el reel adicional',ex+' Confirmalo en la lista de adicionales cuando el cliente lo apruebe.',cm);
    else al('ok',c.cambio?`Reel extra resuelto${c.cambio===c.exR?' con reemplazo':''}`:'Reel extra resuelto',`${ex}${c.cambio?` ${c.cambio} gráfica${c.cambio>1?'s se cambian':' se cambia'} por reel, sin adicional.`:''}`,cm);
  }
  [['P','publicación','publicaciones','DIG02',c.mP],['H','historia','historias','DIG05',c.mH]].forEach(([x,u,us,cod,mx])=>{const y=c[x];if(!y.n)return;
    if(y.falta)al('warn',`${y.falta} ${y.falta>1?us:u} fuera del plan`,`El plan incluye ${mx}. Podés sumar otra opción desde el buscador de adicionales.`,bt(cod,y.falta,'Sumar'));
    else if(y.abierto)al('warn',`Falta confirmar ${y.n>1?'las '+us+' adicionales':'la '+u+' adicional'}`,'Confirmala en la lista de adicionales.');});
  const de=c.R.ok-c.R.n;if(c.exR&&de>0)al('warn','Hay más reels extra que los pedidos',`Están sumados ${c.R.ok} y hacen falta ${c.R.n}. Revisá las cantidades.`);
  return A.length?`<div class="als">${A.join('')}</div>`:'';
}
function tpEditor(p){
  const k=tpCalc(p),sn=p.snap,plan=p.modo!=='sueltos',est=(PPT_EST.find(e=>e[0]===(p.estado||'borrador'))||PPT_EST[0])[1];
  const falt=sn?[]:tpFaltas(p),ch=sn?null:tpChoque(p,['enviado','aprobado']),opt=(L,v)=>L.map(([a,b])=>`<option value="${a}" ${String(v||'')===a?'selected':''}>${esc(b)}</option>`).join('');
  const rows=k.L.map(x=>{const s=x.s||{},i=x.i,it=x.it;
    return `<tr class="${x.ok?'':'tp-pend'}"><td><div class="tp-n">${it.libre&&!sn?`<input class="in" id="tpi-n-${p.id}-${i}" data-tpi="${p.id}|${i}|nombre" value="${esc(it.nombre||'')}" placeholder="Descripción" aria-label="Descripción">`:`<b>${esc(s.nombre||'Ya no está en el tarifario')}</b> <span class="mono hint">${esc(it.cod||'')}</span> ${sn||it.libre||!x.s?'':tpEstTag(s)}<div class="hint">${esc(s.alcance||'')}</div>`}
      ${x.dup?`<div class="hint" style="color:var(--bad)">El plan ya incluye la gestión de Meta Ads: no se cobra otra vez para la misma cuenta.</div>`:''}</div></td>
     <td>${esc(s.unidad||'')}</td><td class="n"><input type="number" min="1" step="1" class="in" style="width:70px" id="tpi-q-${p.id}-${i}" data-tpi="${p.id}|${i}|qty" value="${esc(it.qty)}" aria-label="Cantidad"></td>
     <td class="n money">${it.libre&&!sn?`<span class="gsw"><input type="text" inputmode="numeric" data-gs autocomplete="off" class="in" style="width:130px;text-align:right" id="tpi-p-${p.id}-${i}" data-tpi="${p.id}|${i}|precio" value="${gsF(it.precio)}" aria-label="Precio"></span>`:nf(x.pu)}</td><td class="n money">${nf(x.sub)}</td>
     <td><label class="hint" style="white-space:nowrap"><input type="checkbox" id="tpi-r-${p.id}-${i}" data-tpi="${p.id}|${i}|rec" ${x.mensual?'checked':''}> Cada mes</label></td>
     <td style="white-space:nowrap">${sn?'':x.dup?`<button class="btn" data-act="tp-ok" data-id="${p.id}" data-i="${i}" data-otra="1">Es para otra cuenta</button>`:!it.ok?`<button class="btn pri" data-act="tp-ok" data-id="${p.id}" data-i="${i}">Confirmar</button>`:'<span class="pz-s ok">Confirmado</span>'}${sn?'':` <button class="btn ghost danger" data-act="ppl-rm" data-id="${p.id}" data-i="${i}" aria-label="Sacar">×</button>`}</td></tr>`}).join('');
  const bus=tpBusca(tpServs().filter(s=>s.estado!=='inactivo'),S.tp.q,S.tp.cat),ver=S.tp.q||S.tp.cat?bus:[];
  const pz=p.clientId&&plan?mxPzCuenta(p.clientId).length:1;
  return `<section class="panel" id="ppt-ed"><div class="ph"><h3>Presupuesto Nº ${tpNum(p)}</h3><span class="pz-s ${p.estado==='aprobado'?'ok':p.estado==='rechazado'?'bad':'warn'}">${est}</span>${sn?`<span class="hint">Emitido el ${pzFecha(iso(new Date(sn.at)))} con el tarifario ${esc(sn.version)}. Los importes quedaron guardados.</span>`:`<span class="hint">Borrador con precios vigentes</span>`}</div>
  <fieldset class="tp-fs" ${sn?'disabled':''}>
  <div class="tcgrid">
   <div class="f"><label for="fd-${p.id}-clientId">Cliente</label><select class="in" id="fd-${p.id}-clientId" data-fd="${p.id}|clientId|tx"><option value="">Cliente nuevo (escribilo al lado)</option>${S.clients.map(c=>`<option value="${c.id}" ${p.clientId===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>
   ${p.clientId?'':`<div class="f"><label for="fd-${p.id}-cliente">Nombre del cliente nuevo</label>${fdTx(p.id,'cliente',p.cliente)}</div>`}
   <div class="f"><label for="fd-${p.id}-marca">Marca, si tiene más de una</label>${fdTx(p.id,'marca',p.marca)}</div>
   <div class="f"><label for="fd-${p.id}-titulo">Título</label>${fdTx(p.id,'titulo',p.titulo,'placeholder="ej. Propuesta de redes y pauta"')}</div>
   <div class="f"><label for="fd-${p.id}-fecha">Fecha</label><input type="date" class="in" id="fd-${p.id}-fecha" data-fd="${p.id}|fecha|tx" value="${esc(p.fecha||'')}"></div>
   <div class="f"><label for="fd-${p.id}-validez">Válido por (días)</label>${fdNum(p.id,'validez',p.validez,'min="1" step="1"')}</div>
  </div>
  <div class="tp-sec"><span class="lbl">Qué cotizás</span><div class="seg">${[['plan','Plan mensual'],['sueltos','Servicios sueltos']].map(([v,l])=>`<button type="button" class="${plan===(v==='plan')?'on':''}" data-act="tp-modo" data-id="${p.id}" data-t="${v}">${l}</button>`).join('')}</div></div>
  ${plan?`<div class="tp-planes">${(sn?[sn.plan]:tpPlanes().filter(c=>c.estado!=='inactivo'||c.cod===p.plan)).filter(Boolean).map(c=>`<button type="button" class="tp-plan ${p.plan===c.cod?'on':''}" data-act="tp-plan" data-id="${p.id}" data-c="${c.cod}" aria-pressed="${p.plan===c.cod}"><span class="nm">${esc(c.nombre)} <span class="mono hint">${c.cod}</span></span><span class="pr">${gs(c.precio)} <small>por ${esc(c.unidad)}</small></span><span class="hint">${esc((c.canales||[]).join(', '))}. ${c.lim.publicaciones} publicaciones con hasta ${c.lim.reels_dentro_del_total} reels, ${c.lim.historias} historias, ${c.lim.sesiones} ${c.lim.sesiones>1?'sesiones':'sesión'} de ${c.lim.horas_por_sesion} horas, ${c.lim.campanas_meta_activas} campañas de Meta. Dashboard incluido.</span>${sn?'':`<span>${tpEstTag(c)}</span>`}</button>`).join('')}</div>
   ${k.plan?`<div class="tcgrid tp-ped"><div class="f"><label for="fd-${p.id}-mes">Mes de inicio</label><input type="month" class="in" id="fd-${p.id}-mes" data-fd="${p.id}|mes|tx" value="${esc(p.mes||'')}"></div>
    <div class="f"><label for="fd-${p.id}-pedPub">Publicaciones que pide</label>${fdNum(p.id,'pedPub',p.pedPub,`min="0" step="1" placeholder="Incluye ${k.plan.lim.publicaciones}"`)}</div>
    <div class="f"><label for="fd-${p.id}-pedReels">De esas, cuántos reels</label>${fdNum(p.id,'pedReels',p.pedReels,`min="0" step="1" placeholder="Incluye ${k.plan.lim.reels_dentro_del_total}"`)}</div>
    <div class="f"><label for="fd-${p.id}-pedHist">Historias que pide</label>${fdNum(p.id,'pedHist',p.pedHist,`min="0" step="1" placeholder="Incluye ${k.plan.lim.historias}"`)}</div></div>${sn?'':tpCupoHtml(p,k)}`:''}`:''}
  <div class="tp-sec"><span class="lbl">${plan?'Adicionales':'Servicios individuales'}</span></div>
  ${k.L.length?`<div class="tbl"><table style="min-width:860px"><thead><tr><th>Servicio y alcance</th><th>Unidad</th><th class="n">Cant.</th><th class="n">Precio final</th><th class="n">Subtotal</th><th></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:`<p class="hint" style="padding:0 16px;margin:0 0 10px">${plan?'Sin adicionales.':'Buscá un servicio para empezar.'}</p>`}
  ${sn?'':`<div class="tp-bus"><input class="in" id="tp-q" data-tpq placeholder="Buscar por nombre, categoría o código" value="${esc(S.tp.q)}" aria-label="Buscar servicio"><select class="in" id="tp-cat" data-tpf="cat" aria-label="Categoría"><option value="">Elegí una categoría</option>${tpCats().map(c=>`<option ${S.tp.cat===c?'selected':''}>${esc(c)}</option>`).join('')}</select><button type="button" class="btn ghost" data-act="tp-libre" data-id="${p.id}">Línea libre</button></div>
   ${S.tp.q||S.tp.cat?`<div class="tp-res">${ver.map(s=>`<div class="tp-r"><div><b>${esc(s.nombre)}</b> <span class="mono hint">${s.cod}</span> ${tpEstTag(s)}<div class="hint">${esc(s.alcance)}</div></div><div class="pr"><b class="money">${gs(s.precio)}</b><span class="hint">por ${esc(s.unidad)}</span></div><button type="button" class="btn" data-act="tp-add" data-id="${p.id}" data-c="${s.cod}">${I.plus}Agregar</button></div>`).join('')||'<div class="hint" style="padding:12px">Nada coincide con la búsqueda.</div>'}</div>`:''}`}
  <div class="tp-sec"><span class="lbl">Inversión en medios</span></div>
  <div class="tcgrid"><div class="f"><label for="fd-${p.id}-pautaMonto">Pauta mensual estimada</label>${fdGs(p.id,'pautaMonto',p.pautaMonto)}</div><div class="f"><label for="fd-${p.id}-pautaQuien">Con qué tarjeta se paga</label><select class="in" id="fd-${p.id}-pautaQuien" data-fd="${p.id}|pautaQuien|tx">${opt([['cliente','Del cliente, directo a la plataforma'],['collab',`De Collab, con recargo del ${tpPct(sn?sn.reglas.recargo:k.reg.recargo)}`]],p.pautaQuien||'cliente')}</select></div>
   <div class="f"><label for="fd-${p.id}-dto">Descuento sobre honorarios (%)</label>${fdNum(p.id,'dto',p.dto,'min="0" max="90"')}</div></div>
  <div style="padding:0 16px 14px"><label class="lbl" for="fd-${p.id}-notas">Notas para el cliente (opcional)</label><textarea class="in" rows="2" id="fd-${p.id}-notas" data-fd="${p.id}|notas|tx" placeholder="Las condiciones de pago y del servicio ya salen solas en la propuesta.">${esc(p.notas||'')}</textarea></div>
  </fieldset>
  <div class="tp-res2">${tpTotHtml(k,p)}<div class="tp-int"><span class="lbl">Solo para Collab</span><div class="hint">Margen: ${k.mg!=null?mgTag(k.mg,+finCfg().meta||30)+' sobre el precio sin IVA':'cargá los costos en Tarifario para verlo'}.</div>
   ${plan&&k.plan&&!pz?'<div class="hint">Este cliente todavía no tiene una cuenta publicitaria conectada en Pauta. Conectala para que su dashboard muestre datos.</div>':''}
   ${sn&&p.estado==='aprobado'?`<div class="f" style="margin-top:8px"><label for="fd-${p.id}-pautaReal">Inversión real pagada (para liquidar)</label>${fdGs(p.id,'pautaReal',p.pautaReal)}</div>${k.real?`<div class="tp-tot"><div><span>Inversión real</span><b class="money">${gs(k.real.inv)}</b></div>${k.nuestra?`<div><span>Recargo real</span><b class="money">${gs(k.real.rec)}</b></div>`:''}<div class="sub"><span>Total real a pagar a Collab</span><b class="money">${gs(k.real.total)}</b></div><div><span>Desembolso global real</span><b class="money">${gs(k.real.global)}</b></div><div><span>Diferencia con lo estimado</span><b class="money">${gs(k.real.global-k.global)}</b></div></div><button class="btn ghost" data-act="tp-real-x" data-id="${p.id}">Borrar inversión real</button>`:'<div class="hint">Hoy la liquidación usa la inversión estimada.</div>'}`:''}</div></div>
  ${falt.length&&(k.L.length||p.plan)?`<div class="als"><div class="al warn"><b>!</b><div><div class="ttl">Antes de emitir</div>${falt.map(f=>`<div class="hint">${esc(f)}</div>`).join('')}</div></div></div>`:''}
  ${ch?`<div class="als"><div class="al warn"><b>!</b><div><div class="ttl">Ya hay otro plan ${ch.estado} para esta marca en ese mes (Nº ${tpNum(ch)})</div><div class="hint">Podés ofrecer los dos como opciones, pero solo se puede aprobar uno.</div></div></div></div>`:''}
  <div class="tp-bt">${sn?`<button class="btn pri" data-act="ppt-print" data-id="${p.id}">Ver propuesta o guardar PDF</button>`:`<button class="btn pri" data-act="tp-emitir" data-id="${p.id}" ${falt.length?'disabled':''}>${S.tp.conf===p.id?'¿Emitir? Los importes quedan fijos':'Emitir presupuesto'}</button><button class="btn" data-act="ppt-print" data-id="${p.id}">Vista previa</button>`}
   ${sn?`<label class="hint" for="tp-est-${p.id}">Respuesta</label><select class="in" style="width:auto" id="tp-est-${p.id}" data-tpe="${p.id}">${PPT_EST.slice(1).map(([v,l])=>`<option value="${v}" ${p.estado===v?'selected':''}>${l}</option>`).join('')}</select>`:''}
   ${p.estado==='aprobado'&&p.clientId?`<button class="btn" data-act="ppt-cob" data-id="${p.id}">${p.cobroId?'Ya está en Cobros ✓':'Pasar a Cobros de este mes'}</button>`:''}
   <button class="btn" data-act="ppt-dup" data-id="${p.id}">${sn?'Hacer versión nueva':'Duplicar'}</button><button class="btn ghost danger" data-act="ppt-del" data-id="${p.id}">${S.admDel===p.id?'¿Eliminar presupuesto?':'Eliminar'}</button><button class="btn ghost" data-act="ppt-open" data-id="">Cerrar</button></div>
  </section>`;
}

/* ----- Propuesta para el cliente: sin notas internas, costos, origen ni estados de revisión ----- */
function tpDoc(p){
  const k=tpCalc(p),sn=p.snap,pl=k.plan,reg=sn?sn.reglas:tpReg(),L=k.L.filter(x=>x.ok),cond=tpConds(p),pago=sn?sn.datosPago:tpReg().datosPago;
  const vto=p.fecha&&+p.validez?iso(pzAdd(pzD(p.fecha),+p.validez)):'',c=pl?tpCupo(p,pl,k.L):null;
  const tk=(pl&&(pl.canales||[]).includes('TikTok')&&+pl.lim.variantes_extra_ads)?`Incluye la adaptación de los reels a TikTok y ${pl.lim.variantes_extra_ads} versiones para anuncios a partir de piezas existentes, fuera del cupo de publicaciones.`:'';
  const tab=(A,t)=>A.length?`<h2>${t}</h2><table><thead><tr><th>Servicio</th><th>Unidad</th><th class="n">Cant.</th><th class="n">Precio final</th><th class="n">Subtotal</th></tr></thead><tbody>${A.map(x=>`<tr><td><b>${esc(x.s.nombre)}</b>${x.s.alcance?`<div class="m">${esc(x.s.alcance)}</div>`:''}</td><td>${esc(x.s.unidad)}</td><td class="n">${x.q}</td><td class="n">${gs(x.pu)}</td><td class="n">${gs(x.sub)}</td></tr>`).join('')}</tbody></table>`:'';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Presupuesto ${tpNum(p)} · ${esc(pptCli(p))}</title><style>
  body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#18181f;margin:40px auto;max-width:820px;padding:0 24px;font-size:13.5px;line-height:1.5}h1{font-size:26px;margin:0}h2{font-size:16px;margin:26px 0 8px}.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #c4244d;padding-bottom:16px;margin-bottom:20px}
  .brand{font-size:28px;font-weight:800}.brand i{color:#c4244d;font-style:normal}.m{color:#5c5c6b;font-size:12.5px}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:12px;color:#5c5c6b;border-bottom:1px solid #ccc;padding:7px 8px;font-weight:600}td{padding:8px;border-bottom:1px solid #eee;vertical-align:top}tr{break-inside:avoid}.n{text-align:right;white-space:nowrap}
  .pl{display:flex;justify-content:space-between;gap:20px;align-items:baseline}.pl b{font-size:18px}.lim{columns:2;column-gap:32px;margin:12px 0}.lim div{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #eee;padding:5px 0;break-inside:avoid}
  .tot{margin:26px 0 0 auto;max-width:460px;break-inside:avoid}.tp-tot>div{display:flex;justify-content:space-between;gap:16px;padding:5px 0}.tot b{white-space:nowrap}.tot .sub{border-top:1px solid #ccc}.tot .big{font-size:17px;font-weight:700;border-top:2px solid #18181f;border-bottom:2px solid #18181f;padding:9px 0;margin:4px 0}.tot .nota{display:block;color:#5c5c6b;font-size:12.5px}
  dl{margin:0}dt{font-weight:600;margin-top:9px;break-after:avoid}dd{margin:0;break-inside:avoid}.notas{white-space:pre-wrap;background:#f4f4f7;border-radius:8px;padding:14px}.firma{display:grid;grid-template-columns:2fr 1.2fr 1fr;gap:28px;margin-top:56px;break-inside:avoid}.firma div{border-top:1px solid #18181f;padding-top:6px;font-size:12px}
  .borr{background:#fdf0d5;padding:8px 12px;border-radius:8px;margin-bottom:16px;font-weight:600}@media(max-width:560px){body{margin:16px auto}.lim{columns:1}.firma{grid-template-columns:1fr;gap:40px}}@media print{body{margin:0;max-width:none;padding:0}@page{margin:16mm}}</style></head><body>
  ${sn?'':'<div class="borr">Borrador. Los importes quedan firmes cuando se emite el presupuesto.</div>'}
  <div class="top"><div><div class="brand">Collab<i>.</i></div><div class="m">Agencia de marketing</div></div><div style="text-align:right"><h1>Presupuesto</h1><div class="m">Nº ${tpNum(p)}${p.fecha?' · '+pzFecha(p.fecha):''}${vto?`<br>Válido hasta el ${pzFecha(vto)}`:''}</div></div></div>
  <div><span class="m">Para:</span> <b>${esc(pptCli(p))}</b>${p.marca?` · ${esc(p.marca)}`:''}${p.titulo?`<div style="font-size:17px;margin-top:6px">${esc(p.titulo)}</div>`:''}</div>
  ${pl?`<h2>Plan mensual</h2><div class="pl"><b>${esc(pl.nombre)}</b><b class="n">${gs(pl.precio)} por ${esc(pl.unidad)}</b></div><div class="m">${esc((pl.canales||[]).join(', '))}${p.mes?`. Desde ${fmonth(p.mes).toLowerCase()}`:''}</div>
   <div class="lim">${TP_LIM.filter(([x])=>+pl.lim[x]).map(([x,l])=>`<div><span>${l}</span><b>${x==='publicaciones'||x==='rondas_por_lote'||x==='horas_por_sesion'?'':'Hasta '}${pl.lim[x]}</b></div>`).join('')}</div>
   <dl><dt>Dashboard del cliente</dt><dd>Acceso en tiempo real a pautas y contenidos, incluido en el plan.</dd>${TP_TXT.filter(([x])=>x!=='perfil'&&pl[x]).map(([x,l])=>`<dt>${l}</dt><dd>${esc(pl[x])}</dd>`).join('')}${tk?`<dt>Adaptaciones</dt><dd>${tk}</dd>`:''}
   ${c.cambio?`<dt>Ajuste de piezas de este mes</dt><dd>${c.cambio} gráfica${c.cambio>1?'s se reemplazan':' se reemplaza'} por reel, dentro de las ${pl.lim.publicaciones} publicaciones.</dd>`:''}
   <dt>El plan no incluye</dt><dd>Inversión en medios, atención de mensajes, cierre de ventas, Google Ads, eventos, piezas por encima de los límites ni costos externos. Se cotizan por separado${L.length?', salvo los adicionales detallados abajo':''}.</dd></dl>`:''}
  ${pl?tab(L,'Adicionales'):tab(L.filter(x=>x.mensual),'Servicios mensuales')+tab(L.filter(x=>!x.mensual),'Trabajos únicos')}
  <div class="tot">${tpTotHtml(k,p)}</div>
  ${p.notas?`<h2>Notas</h2><div class="notas">${esc(p.notas)}</div>`:''}
  <h2>Condiciones</h2><dl>${cond.map(x=>`<dt>${esc(x.tema)}</dt><dd>${esc(x.txt)}</dd>`).join('')}${pago?`<dt>Datos para transferir</dt><dd style="white-space:pre-wrap">${esc(pago)}</dd>`:''}</dl>
  <div class="firma"><div>Aceptado por</div><div>CI o RUC</div><div>Fecha</div></div></body></html>`;
}
function tpPrint(p){
  const w=window.open('','_blank');if(!w){toast('Permití las ventanas emergentes para ver la propuesta.',1);return}
  w.document.write(tpDoc(p).replace('</body>',p.snap?'<script>setTimeout(()=>print(),300)<\/script></body>':'</body>'));w.document.close();
}
function tpCobro(p){
  const k=tpCalc(p),r=k.real||{inv:k.inv,rec:k.rec},mes=TODAY().slice(0,7),id='man-'+Date.now().toString(36),nom=p.titulo||'Presupuesto Nº '+tpNum(p);
  // Si el cliente ya tiene fee mensual cargado, Base lo suma solo: el plan no se repite
  const conFee=!!k.plan&&+finOf(p.clientId).fee>0,d=Math.min(100,Math.max(0,+p.dto||0))/100,monto=k.honor-(conFee?k.fee-Math.round(k.fee*d):0);let n=0;
  if(monto>0){admPatch('cobros',id,{manual:true,concept:nom+(conFee?' · adicionales':''),clientId:p.clientId,amount:monto,month:mes,status:'por_facturar'});n++}
  if(k.nuestra&&r.inv+r.rec>0){admPatch('cobros',id+'p',{manual:true,concept:`${nom} · pauta y recargo${k.real?'':' (estimado)'}`,clientId:p.clientId,amount:r.inv+r.rec,month:mes,status:'por_facturar'});n++}
  if(n)fdPatch(p.id,{cobroId:id},0);
  toast(conFee?`El plan ya entra como fee mensual del cliente.${n?' Se agregó solo el resto.':' No hay nada más para agregar.'}`:'Agregado en Cobros de este mes');
}
function tpNuevo(extra){
  const id=fdId('ppt_');fdPatch(id,Object.assign({kind:'ppt',v:2,num:Math.max(0,...pptList().map(x=>+x.num||0))+1,fecha:TODAY(),validez:15,estado:'borrador',modo:'plan',plan:'',mes:TODAY().slice(0,7),marca:'',items:[],dto:0,clientId:'',cliente:'',titulo:'',notas:'',pautaMonto:0,pautaQuien:'cliente'},extra||{}),0);
  S.ppOpen=id;S.tp.q='';S.tp.cat='';render();setTimeout(()=>{const e=document.getElementById('ppt-ed');e&&e.scrollIntoView({behavior:'smooth'})},60);
}

/* ----- Clics y cambios ----- */
AG.acts.push((a,el)=>{
  if(!a.startsWith('tp-'))return false;if(!S.isOwner)return true;
  const id=el.dataset.id,p=id&&byId(S.fin,id),edita=p&&p.v===2&&!p.snap;if(a!=='tp-emitir'&&a!=='tp-aprobar')S.tp.conf=null;
  switch(a){
    case 'tp-vista':S.tp.vista=el.dataset.t;S.tp.q='';S.tp.cat='';break;
    case 'tp-file':tpArchivo();return true;
    case 'tp-imp-x':S.tp.imp=S.tp.xls=null;break;
    case 'tp-imp-ok':tpImportar();return true;
    case 'tp-xls-ok':{const x=S.tp.xls;if(!x)break;x.dif.forEach(d=>{const c=tpBy(d.cod);if(c)fdPatch(c.id,Object.assign({precio:d.desp,editado:TODAY()},c.tipo==='serv'?{estado:'propuesto'}:{precioConf:false}),0)});S.tp.xls=null;toast(x.dif.length>1?`${x.dif.length} precios actualizados. Quedaron en revisión.`:'Precio actualizado. Quedó en revisión.');break}
    case 'tp-aprobar':{if(S.tp.conf!=='apr'){S.tp.conf='apr';break}S.tp.conf=null;const L=tpBusca(tpServs(),S.tp.q,S.tp.cat).filter(s=>s.estado==='propuesto'&&(!S.tp.est||S.tp.est==='propuesto'));L.forEach(s=>fdPatch(s.id,{estado:'activo'},0));toast(`${L.length} servicios aprobados`);break}
    case 'tp-cond-base':{const c=Object.assign({},tpReg().cond||{});c[id]=Object.assign({},c[id]);delete c[id].txt;fdPatch('_tarifario',{cond:c},0);break}
    case 'tp-modo':if(edita)fdPatch(id,{modo:el.dataset.t},0);break;
    case 'tp-plan':if(edita)fdPatch(id,{plan:p.plan===el.dataset.c?'':el.dataset.c,reemp:0},0);break;
    case 'tp-reemp':if(edita)fdPatch(id,{reemp:+el.dataset.n},0);break;
    case 'tp-add':case 'tp-sug':{if(!edita)break;const cod=el.dataset.c,n=+el.dataset.n||1,sug=a==='tp-sug',it=(p.items||[]).slice(),i=it.findIndex(x=>x.cod===cod&&!!x.ok===!sug);
      if(i>=0)it[i]=Object.assign({},it[i],{qty:tpEnt(it[i].qty)+n});else it.push({cod,qty:n,ok:!sug});fdPatch(id,{items:it},0);toast(sug?'Agregado. Confirmalo cuando el cliente lo apruebe.':'Agregado');break}
    case 'tp-libre':if(edita)fdPatch(id,{items:(p.items||[]).concat([{libre:true,nombre:'',precio:0,qty:1,ok:true}])},0);break;
    case 'tp-ok':if(edita)fdPatch(id,{items:p.items.map((x,j)=>j===+el.dataset.i?Object.assign({},x,{ok:true},el.dataset.otra?{otra:true}:{}):x)},0);break;
    case 'tp-emitir':{if(!edita)break;const F=tpFaltas(p);if(F.length){toast(F[0],1);break}if(S.tp.conf!==id){S.tp.conf=id;break}S.tp.conf=null;fdPatch(id,{snap:tpSnap(p),estado:'enviado'},0);toast('Presupuesto emitido. Ya podés guardarlo en PDF.');break}
    case 'tp-real-x':if(p)fdPatch(id,{pautaReal:''},0);break;
    case 'tp-rehacer':if(p)tpNuevo({clientId:p.clientId||'',cliente:p.cliente||'',titulo:p.titulo||''});return true;
  }
  render();return true;
});
AG.changes.push(el=>{
  const d=el.dataset;
  if(d.tpq!=null)return true;
  if(d.tpf){S.tp[d.tpf]=el.value;S.tp.conf=null;render();return true}
  if(d.tpp!=null){S.tp.imp.pisar=el.checked;render();return true}
  if(d.tprec!=null){const v=+el.value;if(el.value===''||!(v>=0)){toast('El recargo tiene que ser un número.',1);render();return true}fdPatch('_tarifario',{recargo:Math.round(v*10)/1000},0);render();return true}
  if(d.tpc){const [k,f]=d.tpc.split('|'),c=Object.assign({},tpReg().cond||{}),o=c[k]=Object.assign({},c[k]);
    if(f==='on')o.off=!el.checked;else{const t=el.value.trim(),b=tpCondBase(tpReg()).find(x=>x.k===k).txt;if(!t||t===b)delete o.txt;else o.txt=t}
    fdPatch('_tarifario',{cond:c},0);render();return true}
  if(d.ct){const [cod,f,t]=d.ct.split('|'),c=tpBy(cod);if(!c)return true;let v=el.value.trim();
    if(t==='gs'){v=gsP(v);if(f==='precio'&&!tpEnt(v)){toast('El precio tiene que ser mayor a cero.',1);el.blur();render();return true}}
    if(t==='num'){if(v===''||!Number.isInteger(+v)||+v<0){toast('El límite tiene que ser un número entero.',1);el.blur();render();return true}v=+v}
    if(t==='bool')v=!!el.value;if(t==='lista')v=v.split(',').map(x=>x.trim()).filter(Boolean);
    if((f==='nombre'||f==='unidad')&&!v){toast('Ese dato no puede quedar vacío.',1);el.blur();render();return true}
    const u=f.startsWith('lim.')?{lim:Object.assign({},c.lim||{},{[f.slice(4)]:v})}:{[f]:v};if(!['costo','estado','precioConf','alcanceConf'].includes(f))u.editado=TODAY();
    fdPatch(c.id,u,0);render();return true}
  if(d.tpi){const [id,i,f]=d.tpi.split('|'),p=byId(S.fin,id);if(!p||p.snap)return true;let v=f==='rec'?el.checked:f==='precio'?gsP(el.value):f==='qty'?+el.value:el.value.trim();
    if(f==='qty'&&!tpEnt(v)){toast('La cantidad tiene que ser un número entero mayor a cero.',1);el.value=p.items[+i].qty;render();return true}
    fdPatch(id,{items:p.items.map((x,j)=>j===+i?Object.assign({},x,{[f]:v}):x)},0);render();return true}
  if(d.tpe){const p=byId(S.fin,d.tpe);if(!p||!p.snap)return true;const c=el.value==='aprobado'&&tpChoque(p,['aprobado']);
    if(c){toast(`Ya está aprobado el plan del presupuesto Nº ${tpNum(c)} para esta marca y ese mes.`,1);el.value=p.estado;render();return true}
    fdPatch(p.id,{estado:el.value},0);render();return true}
  return false;
});
document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.tpq!=null){S.tp.q=e.target.value;S.tp.conf=null;render()}});
