/* Base · 01-base — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ---------- icons ---------- */
const I={
 funnel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/></svg>',
 cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17.5h2"/></svg>',
 clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 gauge:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 17a9 9 0 1117 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14.5" r="1.3"/></svg>',
 key:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M16 7l3 3M14 9l2 2"/></svg>',
 ads:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9M10 19V5M16 19v-7M21 19H3"/></svg>',
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
 meet:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 task:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="10" rx="1.5"/></svg>',
 client:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21V7l8-4 8 4v14"/><path d="M9 21v-5h6v5M9 10h.01M15 10h.01"/></svg>',
 team:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M17 14.5c2.3.2 4 1.8 4.5 4.5"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
 link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg>',
 close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 spark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>',
 scope:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18a8 8 0 1116 0"/><path d="M12 18l4-6"/><path d="M4 21h16"/></svg>',
 event:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/></svg>',
 star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6"/><path d="M18 4l1 1.5M20.5 8H19"/></svg>',
 cash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/></svg>',
 note:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 4h14v16H5zM9 9h6M9 13h6"/></svg>',
 me:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="8" r="3.6"/><path d="M3.5 20c.8-3.6 3.4-5.6 6.5-5.6 1.4 0 2.7.4 3.8 1.2"/><path d="M15 18.5l2 2 4-4.5"/></svg>',
 bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 004 0"/></svg>',
 video:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3z"/></svg>'
};
const STATUS=[['pendiente','Pendiente'],['en_curso','En curso'],['revision','En revisión'],['cliente','Con el cliente'],['hecha','Hecha']];
const STL=Object.fromEntries(STATUS);
const PRIO=[['alta','Alta'],['media','Media'],['baja','Baja']];
const PIECES=[['post','Post'],['historia','Historia'],['reel','Reel'],['carrusel','Carrusel'],['diseno','Diseño inst./comercial'],['cobertura','Cobertura']];
const PL=Object.fromEntries(PIECES);
const MESL=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const gs=n=>'Gs. '+Math.round(Number(n)||0).toLocaleString('es-PY');
const fmonth=p=>{const [y,m]=p.split('-').map(Number);return MESL[m-1]+' '+y};
const shiftM=(p,n)=>{const [y,m]=p.split('-').map(Number);const d=new Date(y,m-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const DIAS=['dom','lun','mar','mié','jue','vie','sáb'];
const MESES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const VIEWS=[['inicio','Inicio','home'],['mis','Mis tareas','me'],['reuniones','Reuniones','meet'],['tareas','Tareas','task'],['alcance','Alcance','scope'],['audiovisual','Audiovisual','video'],['eventos','Eventos','event'],['influencers','Influencers','star'],['ventas','Ventas','funnel'],['contenidos','Calendario','cal'],['pauta','Pauta','ads'],['redes','Redes','star'],['horas','Horas','clock'],['plantillas','Plantillas','note'],['ia','Collab IA','spark'],['capacidad','Capacidad','gauge'],['portal','Portal clientes','key'],['admin','Administración','cash'],['clientes','Clientes','client'],['equipo','Equipo','team']];

/* ---------- módulos de agencia (14-19): cada uno se registra acá ---------- */
const AG={views:{},colls:[],acts:[],changes:[],alerts:[],counts:[],ficha:[],fichaTop:[],inicioDir:[],gated:{},on:k=>!!((byId(S.agcfg||[],'modulos')||{})[k])};

/* ---------- state ---------- */
const S={clients:[],team:[],meetings:[],tasks:[],loaded:{},view:'inicio',sel:null,drawer:null,confirm:null,
  f:{who:'',client:'',prio:'',q:'',due:'',mode:'tablero',mq:'',mclient:''},sugg:null,canWrite:true,status:'connecting',fin:[],isOwner:false,month:'',xopen:null,eventos:[],items:[],costos:[],ev:null,evTab:'ppto',influencers:[],campanas:[],contrataciones:[],posteos:[],costosInf:[],camp:null,infMonth:null,infTab:'seg',ctMonth:null,cobros:[],pagos:[],nomina:[],admMonth:'',admTab:'anual',videos:[],avProv:[],avServ:[],avCostos:[],avShoots:[],notifs:[],me:{uid:null},pn:{},avMonth:'',avTab:'marcas',avSede:'',avOpen:null,avF:null,histOpen:null,viewAs:null,misF:'todo',realOwner:false,realAdm:false,avMoney:false,hl:null,hlScroll:false};
let db=null,assets=null,sample=null;
try{const saved=JSON.parse(localStorage.getItem('bo-f')||'null');if(saved)Object.assign(S.f,saved)}catch(e){}
function saveF(){try{localStorage.setItem('bo-f',JSON.stringify(S.f))}catch(e){}}
const h0=(location.hash||'').slice(1);if(VIEWS.some(v=>v[0]===h0))S.view=h0;
let downloads=null;

/* ---------- utils ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const TODAY=()=>iso(new Date());
S.month=TODAY().slice(0,7);
const pd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const ddiff=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return iso(d)};
const fdate=s=>{if(!s)return'';const d=pd(s);return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`};
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h};
const initials=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'?';
const byId=(arr,id)=>arr.find(x=>x.id===id);
const open=t=>t.status!=='hecha';
function dueInfo(t){
  if(!t.due)return null;
  if(t.status==='hecha')return{txt:fdate(t.due),cls:''};
  const n=ddiff(TODAY(),t.due);
  if(n<0)return{txt:n===-1?'Venció ayer':`Venció hace ${-n} días`,cls:'bad'};
  if(n===0)return{txt:'Vence hoy',cls:'warn'};
  if(n===1)return{txt:'Mañana',cls:'warn'};
  return{txt:fdate(t.due),cls:''};
}
function av(personId,size){
  const p=byId(S.team,personId);
  if(!p)return `<span class="av none" title="Sin asignar"${size?` style="width:${size}px;height:${size}px"`:''}>–</span>`;
  return `<span class="av" style="--h:${hue(p.id)}" title="${esc(p.name)}">${esc(initials(p.name))}</span>`;
}
function cchip(clientId){const c=byId(S.clients,clientId);if(!c)return'';return `<span class="chip" style="--h:${hue(c.id)}">${esc(c.name)}</span>`}
function normUrl(u){u=String(u||'').trim();if(!u)return'';if(!/^https?:\/\//i.test(u))u='https://'+u;return u}
function linkKind(u){if(/drive\.google|docs\.google/.test(u))return'drive';if(/canva\./.test(u))return'canva';if(/figma\./.test(u))return'figma';if(/dropbox\./.test(u))return'dropbox';return'link'}
function toast(msg,bad){const el=document.createElement('div');el.className='toast'+(bad?' bad':'');el.textContent=msg;document.getElementById('toasts').append(el);setTimeout(()=>el.remove(),bad?5000:2600)}
const sortTasks=a=>a.slice().sort((x,y)=>(x.status==='hecha')-(y.status==='hecha')||(x.due||'9999').localeCompare(y.due||'9999')||({alta:0,media:1,baja:2}[x.prio]??1)-({alta:0,media:1,baja:2}[y.prio]??1));

/* ---------- alcance ---------- */
const periodOf=t=>t.period||(t.due?t.due.slice(0,7):iso(new Date(t.createdAt||Date.now())).slice(0,7));
const hasScope=c=>c&&c.scope&&Object.values(c.scope).some(v=>+v>0);
const finOf=cid=>byId(S.fin,cid)||{id:cid,fee:0,prices:{}};
let SC=null;
function unitsOf(t){
  if(Array.isArray(t.items)&&t.items.length)return t.items.map((it,i)=>({uid:t.id+'#'+it.id,task:t,item:it,type:it.type,qty:Math.max(1,Math.round(+it.qty||1)),clientId:t.clientId,period:periodOf(t),ord:(t.createdAt||0)+i/1000,extraDecision:it.extraDecision,title:it.title,status:it.status,assignee:it.assignee}));
  if(t.type)return [{uid:t.id,task:t,item:null,type:t.type,qty:Math.max(1,Math.round(+t.qty||1)),clientId:t.clientId,period:periodOf(t),ord:t.createdAt||0,extraDecision:t.extraDecision,title:t.title,status:t.status,assignee:t.assignee}];
  return [];
}
function scope(){
  if(SC)return SC;
  const res={task:{},cp:{},units:[]};const groups={};
  S.tasks.forEach(t=>{if(!t.clientId)return;unitsOf(t).forEach(u=>{res.units.push(u);const k=u.clientId+'|'+u.period;(groups[k]=groups[k]||[]).push(u)})});
  for(const k in groups){
    const cid=k.split('|')[0];const c=byId(S.clients,cid);const cap=(c&&c.scope)||{};const bucket={};
    groups[k].slice().sort((a,b)=>a.ord-b.ord).forEach(u=>{
      const b=bucket[u.type]=bucket[u.type]||{used:0,cap:+cap[u.type]||0,extra:0,tasks:[]};
      const before=b.used;b.used+=u.qty;const ex=Math.max(0,b.used-Math.max(b.cap,before));
      b.extra+=ex;b.tasks.push(u);if(ex)res.task[u.uid]={extra:ex,corr:0};
    });
    res.cp[k]=bucket;
  }
  S.tasks.forEach(t=>{const c=byId(S.clients,t.clientId);if(c&&typeof c.corr==='number'&&(+t.rounds||0)>c.corr){(res.task[t.id]=res.task[t.id]||{extra:0,corr:0}).corr=(+t.rounds)-c.corr}});
  return SC=res;
}
const asUnit=x=>x.uid?x:{uid:x.id,task:x,item:null,type:x.type,clientId:x.clientId,extraDecision:x.extraDecision,title:x.title,status:x.status,assignee:x.assignee,period:periodOf(x)};
function extraAmount(x){const u=asUnit(x);const e=scope().task[u.uid];if(!e||u.extraDecision==='bonificado')return 0;const pr=finOf(u.clientId).prices||{};return e.extra*(+pr[u.type]||0)+e.corr*(+pr.correccion||0)}
function clientMonth(cid,p){
  const sc=scope();const ids=new Set();const items=[];
  sc.units.forEach(u=>{if(u.clientId===cid&&u.period===p&&sc.task[u.uid]){items.push(u);ids.add(u.uid)}});
  S.tasks.forEach(t=>{if(t.clientId===cid&&periodOf(t)===p&&sc.task[t.id]&&!ids.has(t.id))items.push(asUnit(t))});
  const charge=items.filter(u=>u.extraDecision!=='bonificado');
  return{items,count:charge.reduce((a,u)=>a+sc.task[u.uid].extra+sc.task[u.uid].corr,0),amount:charge.reduce((a,u)=>a+extraAmount(u),0)};
}
function xt(x){
  const sc=scope();
  if(Array.isArray(x.items)&&x.items.length){const n=x.items.filter(it=>sc.task[x.id+'#'+it.id]&&it.extraDecision!=='bonificado').length;return n?`<span class="xtag">${n} extra${n>1?'s':''}</span>`:''}
  const e=sc.task[x.id];if(!e)return'';const bon=x.extraDecision==='bonificado';return `<span class="xtag ${bon?'bon':''}" title="${e.extra?e.extra+' fuera de alcance':''}${e.corr?' · '+e.corr+' corrección(es) extra':''}">${bon?'Bonificado':e.extra?'Extra':'Corrección extra'}</span>`}
const isPlan=x=>Array.isArray(x.items)&&x.items.length>0;
const planProg=x=>{const it=x.items||[];const d=it.filter(i=>i.status==='hecha').length;return{d,t:it.length}};
const ptag=x=>(x.porConfirmar?'<span class="pctag">Por confirmar</span> ':'')+ptag0(x);const ptag0=x=>{if(isPlan(x)){const p=planProg(x);return `<span class="ptag">${p.d}/${p.t} piezas</span>`}return x.type?`<span class="ptag">${PL[x.type]||''}${+x.qty>1?' ×'+(+x.qty):''}</span>`:''};
const mine=(x,who)=>x.assignee===who||(isPlan(x)&&x.items.some(i=>i.assignee===who&&i.status!=='hecha'));
function autoAssign(id){const t=byId(S.tasks,id);if(!t||t.assignee||!t.type)return;const c=byId(S.clients,t.clientId);const a=c&&c.assign&&c.assign[t.type];if(a&&byId(S.team,a))patch('tasks',id,{assignee:a})}


/* ---------- identidad, historial, tiempos y avisos ---------- */
let user=null;
const myTeam=()=>{const u=S.me.uid;return u?S.team.find(p=>p.uid===u)||null:null};
const meKey=()=>{const p=myTeam();return p?p.id:(S.me.uid?'u:'+S.me.uid:'')};
function whoName(k){
  if(!k)return 'Alguien';
  if(k==='gemini')return 'Notas de Gemini';
  if(k.startsWith('u:'))return S.pn[k.slice(2)]||'Alguien';
  const p=byId(S.team,k);return p?p.name:'Alguien';
}
function wantNames(keys){
  if(!user)return;
  const ids=[...new Set(keys.filter(k=>k&&k.startsWith('u:')).map(k=>k.slice(2)))].filter(id=>!(id in S.pn));
  if(!ids.length)return;ids.forEach(id=>S.pn[id]='');
  user.profiles(ids).then(ps=>{let ch=false;ids.forEach(id=>{const n=(ps[id]&&ps[id].name)||'';if(n){S.pn[id]=n;ch=true}});if(ch)render()});
}
function dur(ms){
  if(ms==null||!(ms>=0))return '';
  const m=Math.round(ms/6e4);if(m<60)return Math.max(1,m)+' min';
  const h=Math.round(m/60);if(h<24)return h+' h';
  const d=Math.floor(h/24),r=h%24;return d+' d'+(r?' '+r+' h':'');
}
const fts=t=>{if(!t)return '';const d=new Date(t);return `${d.getDate()} ${MESES[d.getMonth()]} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};
const COAL=new Set(['title','desc','notes','link']);
const TF={title:['Título',v=>v||'—'],status:['Estado',v=>STL[v||'pendiente']||v],assignee:['Responsable',v=>v?whoName(v):'Sin asignar'],due:['Fecha límite',v=>v?fdate(v):'Sin fecha'],prio:['Prioridad',v=>({alta:'Alta',media:'Media',baja:'Baja'})[v]||'Media'],clientId:['Cliente',v=>v?((byId(S.clients,v)||{}).name||'—'):'Interna'],type:['Tipo de pieza',v=>v?PL[v]||v:'Ninguno'],qty:['Cantidad',v=>String(v||1)],period:['Mes que consume',v=>v?fmonth(v):'—'],extraDecision:['Extra',v=>v==='bonificado'?'Bonificado':v==='cobrar'?'Cobrar':'A definir'],rounds:['Rondas de corrección',v=>String(v||0)],meetingId:['Reunión',v=>v?((byId(S.meetings,v)||{}).title||'reunión'):'Sin reunión'],desc:['el detalle',null]};
const IF=[['title','Título',v=>v||'—'],['status','Estado',v=>STL[v||'pendiente']||v],['assignee','Responsable',v=>v?whoName(v):'Sin asignar'],['due','Fecha',v=>v?fdate(v):'Sin fecha'],['extraDecision','Extra',v=>v==='bonificado'?'Bonificado':'Cobrar'],['link','el link',null]];
const VF={title:['Título',v=>v||'—'],status:['Estado',v=>AVL[v||'planificado']||v],clientId:['Marca',v=>v?((byId(S.clients,v)||{}).name||'—'):'—'],mesAlcance:['Mes del alcance',v=>v?fmonth(v):'—'],assignee:['Responsable',v=>v?whoName(v):'Sin asignar'],provId:['Proveedor',v=>v?provName(v):'—'],grabado:['Grabado',v=>v?fdate(v):'—'],entregado:['Entregado',v=>v?fdate(v):'—'],aprobado:['Aprobado',v=>v?fdate(v):'—'],publicado:['Publicado',v=>v?fdate(v):'—'],extraDecision:['Extra',v=>v==='bonificado'?'Bonificado':v==='cobrar'?'Cobrar':'A definir'],rondas:['Rondas de cambios',v=>String(v||0)],shootId:['Grabación',v=>v?'vinculada':'sin vincular'],link:['el link',null],notes:['las notas',null]};
function addHist(o,evs,now,by){
  let h=(o.hist||[]).slice();
  evs.forEach(e=>{const l=h[h.length-1];const base=(e.f||'').split(':').pop();
    if(e.f&&l&&l.f===e.f&&l.by===by&&now-l.at<6e5&&COAL.has(base))h[h.length-1]=Object.assign({},l,{at:now,b:e.b});
    else h.push(Object.assign({at:now,by},e))});
  if(h.length>150)h=h.slice(-150);return h;
}
const isDone=(coll,s)=>coll==='videos'?s==='publicado':s==='hecha';
function track(coll,id,data){
  const F=coll==='tasks'?TF:coll==='videos'?VF:null;
  if(!F||data.hist)return data;
  const o=byId(S[coll],id);if(!o)return data;
  const now=Date.now(),by=meKey(),out=Object.assign({},data),ev=[],nt={};
  for(const k in data){
    if(!F[k])continue;const a=o[k]??'',b=data[k]??'';if(String(a)===String(b))continue;
    if(F[k][1])ev.push({f:k,l:F[k][0],a:F[k][1](a),b:F[k][1](b)});else ev.push({f:k,t:'Editó '+F[k][0]});
  }
  if('assignee' in data&&data.assignee&&data.assignee!==o.assignee){out.assignedAt=now;(nt[data.assignee]=nt[data.assignee]||[]).push(null)}
  if('status' in data&&data.status!==o.status){
    const s=data.status;
    if(!['pendiente','planificado'].includes(s)&&!isDone(coll,s)&&!o.startedAt)out.startedAt=now;
    if(s==='revision'&&!o.revAt)out.revAt=now;
    if(s==='cliente'&&!o.clienteAt)out.clienteAt=now;
    if(isDone(coll,s))out.doneAt=now;else if(isDone(coll,o.status))out.doneAt=null;
  }
  if(coll==='tasks'&&Array.isArray(data.items)){
    const old=new Map((o.items||[]).map(i=>[i.id,i]));const seen=new Set();
    out.items=data.items.map(it=>{
      seen.add(it.id);const p=old.get(it.id);const n=Object.assign({},it);const nm=it.title||PL[it.type]||'Pieza';
      if(!p){ev.push({f:'item:'+it.id,t:'Agregó '+nm});if(n.assignee){n.assignedAt=now;(nt[n.assignee]=nt[n.assignee]||[]).push(nm)}return n}
      IF.forEach(([k,l,fm])=>{const a=p[k]??'',b=it[k]??'';if(String(a)===String(b))return;
        if(fm)ev.push({f:'item:'+it.id+':'+k,l:nm+' · '+l,a:fm(a),b:fm(b)});else ev.push({f:'item:'+it.id+':'+k,t:nm+' · editó '+l})});
      if(n.assignee&&n.assignee!==p.assignee){n.assignedAt=now;(nt[n.assignee]=nt[n.assignee]||[]).push(nm)}
      if((n.status||'pendiente')!==(p.status||'pendiente')){
        if(n.status!=='pendiente'&&n.status!=='hecha'&&!p.startedAt)n.startedAt=now;
        if(n.status==='revision'&&!p.revAt)n.revAt=now;
        if(n.status==='cliente'&&!p.clienteAt)n.clienteAt=now;
        if(n.status==='hecha')n.doneAt=now;else if(p.status==='hecha')n.doneAt=null;
      }
      return n;
    });
    old.forEach((p,k)=>{if(!seen.has(k))ev.push({f:'item:'+k,t:'Quitó '+(p.title||'una pieza')})});
  }
  if(ev.length)out.hist=addHist(o,ev,now,by);
  queueNotifs(coll,Object.assign({},o,out),nt,by,now);
  return out;
}
function trackCreate(coll,body){
  if(coll!=='tasks'&&coll!=='videos')return null;
  const now=body.createdAt,by=meKey(),nt={};
  const n=Array.isArray(body.items)?body.items.length:0;
  body.hist=[{at:now,by,t:coll==='videos'?'Cargó el video':n?`Creó el plan con ${n} piezas`:'Creó la tarea'}];
  if(by&&!body.by)body.by=by;
  if(body.assignee){body.assignedAt=now;nt[body.assignee]=[null]}
  if(n)body.items=body.items.map(it=>{if(!it.assignee)return it;(nt[it.assignee]=nt[it.assignee]||[]).push(it.title||PL[it.type]||'Pieza');return Object.assign({},it,{assignedAt:now})});
  return nt;
}
function queueNotifs(coll,o,nt,by,now){
  if(o.porConfirmar)return;
  const me=myTeam();
  Object.entries(nt||{}).forEach(([to,names])=>{
    if(!to||!byId(S.team,to)||(me&&me.id===to))return;
    const pieces=names.filter(Boolean);
    create('notifs',{to,by,coll,refId:o.id,title:o.title||(coll==='videos'?'Video':'Tarea'),clientId:o.clientId||'',due:o.due||'',pieces:pieces.slice(0,40),whole:names.includes(null),at:now,read:false,emailed:false});
  });
}
function notifText(n){
  const t=`«${n.title||'tarea'}»`;
  if(n.kind==='mencion')return `${whoName(n.by)} te mencionó en ${t}: "${n.text||''}"`;
  if(n.kind==='comentario')return `${whoName(n.by)} comentó en ${t}: "${n.text||''}"`;
  if(n.kind==='confirmar')return `Hay ${n.count||'nuevas'} tareas de la reunión ${t} para confirmar`;const k=(n.pieces||[]).length;
  if(n.whole&&k)return `Te asignaron ${t} y ${k} pieza${k>1?'s':''} adentro`;
  if(k)return `Te asignaron ${k===1?'«'+n.pieces[0]+'»':k+' piezas'} en ${t}`;
  return n.coll==='videos'?`Te asignaron el video ${t}`:`Te asignaron la tarea ${t}`;
}
const myNotifs=()=>{const p=me();return p?S.notifs.filter(n=>n.to===p.id).sort((a,b)=>(b.at||0)-(a.at||0)):[]};
function bellHtml(){
  const p=me();const un=(p?myNotifs().filter(n=>!n.read).length:0)+(S.status==='live'?mxUnseen():0);
  const need=!S.viewAs&&S.me.uid&&!p&&S.loaded.team;
  return `<button class="bell ${un||need?'on':''}" data-act="bell" aria-label="Avisos${un?' ('+un+' sin leer)':''}">${I.bell}<span class="tx">Avisos</span>${un?`<span class="bct">${un}</span>`:need?'<span class="bct">!</span>':''}</button>`;
}
function whoAmIBlock(compact){
  if(!S.me.uid)return compact?'':`<p class="hint">Entrá con tu mail para recibir avisos.</p>`;
  const p=myTeam();
  if(p)return `<div class="secrow"><span class="hint">Estás como <b>${esc(p.name)}</b>${p.email?' · avisos también a '+esc(p.email):' · sin correo cargado en tu ficha'}</span><button class="btn ghost" data-act="open-person" data-id="${p.id}">Mi ficha →</button></div>`;
  const free=S.team.filter(x=>!x.uid);
  return `<div class="whoami"><b>¿Quién sos en el equipo?</b><span class="hint">Elegí tu nombre una sola vez: así te llegan los avisos de lo que te asignan y el historial muestra quién hizo cada cambio.</span><div style="display:flex;gap:6px;flex-wrap:wrap"><select class="in" id="me-sel" style="width:auto"><option value="">Elegí tu nombre</option>${free.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><button class="btn pri" data-act="link-me">Soy yo</button></div></div>`;
}
function notifPanel(){
  const p=me();const ns=myNotifs().slice(0,60);
  wantNames(ns.map(n=>n.by));
  return `${S.viewAs?'':whoAmIBlock()}
  ${p?`<div class="secrow"><span class="lbl">Tus avisos</span>${ns.some(n=>!n.read)?`<button class="btn ghost" data-act="notif-all">Marcar todo como leído</button>`:''}</div>
  <div class="nlist">${ns.map(n=>`<button class="nrow ${n.read?'':'un'}" data-act="notif-open" data-id="${n.id}"><span class="ndot"></span><span class="main"><span class="ttl">${esc(notifText(n))}</span><span class="sub">${esc(whoName(n.by))} · ${fts(n.at)}${n.clientId&&byId(S.clients,n.clientId)?' · '+esc(byId(S.clients,n.clientId).name):''}${n.due?' · vence '+fdate(n.due):''}</span></span></button>`).join('')||'<div class="empty" style="padding:24px">No tenés avisos todavía.</div>'}</div>
  <p class="hint">También te llegan por correo cada hora (lunes a viernes, 8 a 19 h) si tu ficha del equipo tiene un correo cargado.</p>`:''}`;
}
function timesBlock(x){
  const a=x.assignedAt||(x.assignee?x.createdAt:null),s=x.startedAt,r=x.revAt,cl=x.clienteAt,d=x.status==='hecha'?x.doneAt:null;
  if(!a&&!s&&!r&&!d&&!cl)return '';
  const tEnd=[r,cl,d].filter(Boolean).sort((p,q)=>p-q)[0];
  const cliDur=cl?((d||Date.now())-cl):null;
  return `<div class="f"><span class="lbl">Tiempos</span><div class="tline">
   <div><span>Asignada</span><b>${a?fts(a):'—'}</b></div><div><span>Empezó</span><b>${s?fts(s):'—'}</b></div>
   <div><span>Entregó a revisión</span><b>${r?fts(r):'—'}</b></div><div><span>Enviada al cliente</span><b>${cl?fts(cl):'—'}</b></div>
   <div><span>Terminada</span><b>${d?fts(d):'—'}</b></div>
   <div class="tot"><span>${tEnd?'Equipo tardó':'Lleva'}</span><b>${a?dur((tEnd||Date.now())-a):'—'}</b></div>
   <div class="tot"><span>${cl&&!d?'Lleva con el cliente':'Cliente tardó'}</span><b>${cliDur!=null?dur(cliDur):'—'}</b></div></div>
   ${x.assignedAt?'':'<span class="hint">Hora de asignación aproximada: la tarea es anterior al registro de tiempos.</span>'}</div>`;
}
function itemTime(i){
  const a=i.assignedAt;if(!a)return '';
  if(i.status==='cliente'&&i.clienteAt)return `<span class="tchip" title="Esperando aprobación del cliente">cliente ${dur(Date.now()-i.clienteAt)}</span>`;
  const end=[i.revAt,i.clienteAt,i.status==='hecha'?i.doneAt:null].filter(Boolean).sort((p,q)=>p-q)[0];
  return end?`<span class="tchip ok" title="Desde que se asignó hasta que se entregó">${dur(end-a)}</span>`:`<span class="tchip" title="Desde que se asignó">lleva ${dur(Date.now()-a)}</span>`;
}
function histBlock(x){
  const h=(x.hist||[]).slice().reverse();const on=S.histOpen===x.id;
  if(on)wantNames(h.map(e=>e.by));
  return `<div class="f"><button class="btn ghost hbtn" data-act="hist-toggle" data-id="${x.id}">${on?'▾':'▸'} Historial de cambios (${h.length})</button>
  ${on?`<div class="log">${h.map(e=>`<div class="it"><small>${fts(e.at)} · ${esc(whoName(e.by))}</small>${e.t?esc(e.t):`${esc(e.l)}: <s>${esc(e.a)}</s> → ${esc(e.b)}`}</div>`).join('')||'<span class="hint">Todavía no hay cambios registrados.</span>'}<span class="hint">El historial registra cambios desde el 22 de octubre de 2026.</span></div>`:''}</div>`;
}
function perfOf(pid){
  const since=Date.now()-60*864e5;const ds=[];let onTime=0,withDue=0;
  const add=(as,r,d,due,cl)=>{if(!d||d<since)return;const end=[r,cl,d].filter(Boolean).sort((p,q)=>p-q)[0];if(as&&end>as)ds.push(end-as);if(due){withDue++;if(iso(new Date(end))<=due)onTime++}};
  S.tasks.forEach(t=>{
    if(isPlan(t))t.items.forEach(i=>{if(i.assignee===pid&&i.status==='hecha')add(i.assignedAt,i.revAt,i.doneAt,i.due,i.clienteAt)});
    else if(t.assignee===pid&&t.status==='hecha')add(t.assignedAt,t.revAt,t.doneAt,t.due,t.clienteAt);
  });
  return{n:ds.length,avg:ds.length?ds.reduce((a,b)=>a+b,0)/ds.length:null,onTime,withDue};
}
