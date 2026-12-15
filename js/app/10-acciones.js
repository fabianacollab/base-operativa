/* Base · 10-acciones — se carga en orden desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
/* ---------- actions ---------- */
function go(v){S.view=v;S.confirm=null;try{history.replaceState(null,'','#'+v)}catch(e){location.hash=v}render();window.scrollTo(0,0)}
function setStatus(id,st){patch('tasks',id,{status:st,doneAt:st==='hecha'?Date.now():null})}
async function newMeeting(){const id=await create('meetings',{title:'',date:TODAY(),time:'',clientId:S.f.mclient||'',attendees:[],notes:'',links:[],files:[]});if(!id)return;S.sel=id;S.f.mq='';if(S.view!=='reuniones')S.view='reuniones';S.drawer=null;render();setTimeout(()=>{const e=document.getElementById('m-title');e&&e.focus()},30)}
async function newTask(extra){const id=await create('tasks',Object.assign({title:'',status:'pendiente',prio:'media',assignee:S.f.who&&S.f.who!=='_none'?S.f.who:'',clientId:S.f.client&&S.f.client!=='_int'?S.f.client:'',due:'',desc:'',meetingId:'',links:[],files:[],log:[]},extra||{}));if(!id)return;S.drawer={type:'task',id};render();setTimeout(()=>{const e=document.getElementById('t-title');e&&e.focus()},30)}
function qaAdd(mid){
  const t=document.getElementById('qa-title');const title=(t.value||'').trim();if(!title){t.focus();return}
  const m=byId(S.meetings,mid);const ty=document.getElementById('qa-type').value;const cl=m&&byId(S.clients,m.clientId);
  create('tasks',{title,type:ty,qty:1,status:'pendiente',prio:document.getElementById('qa-prio').value,assignee:document.getElementById('qa-who').value||(ty&&cl&&cl.assign&&cl.assign[ty])||'',due:document.getElementById('qa-due').value,clientId:m?m.clientId||'':'',meetingId:mid,desc:'',links:[],files:[],log:[]});
  const who=document.getElementById('qa-who').value,due=document.getElementById('qa-due').value;
  t.value='';render();
  const w=document.getElementById('qa-who'),d=document.getElementById('qa-due'),tt=document.getElementById('qa-title');if(w)w.value=who;if(d)d.value=due;if(tt)tt.focus();
}
async function suggest(mid){
  const m=byId(S.meetings,mid);if(!m)return;
  Object.keys(pend).forEach(flush);
  if(!(m.notes||'').trim()){toast('Escribí primero la minuta de la reunión.',1);return}
  S.sugg={meetingId:mid,loading:true,items:[]};render();
  const t=TODAY();const d=pd(t);
  const team=S.team.map(p=>`${p.id}: ${p.name}${p.role?' — '+p.role:''}`).join('\n')||'(sin equipo cargado)';
  const cl=byId(S.clients,m.clientId);
  const prompt=`Sos el asistente operativo de una agencia de marketing en Paraguay. A partir de la minuta de una reunión, extraé las tareas accionables que quedaron pendientes.
Hoy es ${['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][d.getDay()]} ${t}. Fecha de la reunión: ${m.date||t}. Cliente: ${cl?cl.name:'interna'}.
Equipo (id: nombre — rol):
${team}

Reglas:
- Solo tareas que surgen de la minuta; no inventes.
- Título corto que empiece con un verbo en infinitivo (ej. "Enviar propuesta de pauta").
- responsable_id: el id del equipo si la minuta nombra a la persona o es obvio por su rol; si no, null.
- vence: fecha YYYY-MM-DD si la minuta da un plazo ("el viernes", "antes del 30"); si no, null.
- prioridad: "alta", "media" o "baja".
- tipo: si la tarea produce una pieza para el cliente, uno de "post", "historia", "reel", "carrusel", "diseno" (diseño institucional o comercial), "cobertura"; si no, null.
- cantidad: cuántas piezas de ese tipo (número, por defecto 1).
Respondé SOLO con un array JSON, ejemplo: [{"titulo":"Editar reels de la cobertura","responsable_id":null,"vence":"2026-10-24","prioridad":"alta","tipo":"reel","cantidad":4}]

Minuta:
${m.notes}`;
  try{
    const r=await sample.json(prompt,{modelTier:'default'});
    const ok=Array.isArray(r)?r:[];
    S.sugg={meetingId:mid,items:ok.filter(x=>x&&x.titulo).slice(0,15).map(x=>({sel:true,titulo:String(x.titulo).slice(0,200),resp:byId(S.team,x.responsable_id)?x.responsable_id:'',vence:/^\d{4}-\d{2}-\d{2}$/.test(x.vence||'')?x.vence:'',prio:['alta','media','baja'].includes(x.prioridad)?x.prioridad:'media',tipo:PL[x.tipo]?x.tipo:'',qty:Math.max(1,Math.min(50,Math.round(+x.cantidad||1)))}))};
  }catch(e){
    const c=e&&e.code;
    S.sugg={meetingId:mid,items:[],error:c==='not_granted'?'Para sugerir tareas tenés que permitir que la app consulte a Claude.':c==='rate_limited'?'Se hicieron muchas consultas seguidas. Probá de nuevo en un rato.':c==='invalid_json'?'No pude leer la respuesta. Probá de nuevo o escribí la minuta con más detalle.':'No se pudo generar la sugerencia. Probá de nuevo en un momento.'};
  }
  render();
}
function suggCreate(){
  const sg=S.sugg;if(!sg)return;const m=byId(S.meetings,sg.meetingId);let n=0;
  const cl=m&&byId(S.clients,m.clientId);
  sg.items.filter(s=>s.sel&&s.titulo.trim()).forEach(s=>{n++;create('tasks',{title:s.titulo.trim(),type:s.tipo||'',qty:s.tipo?s.qty||1:1,status:'pendiente',prio:s.prio,assignee:s.resp||(s.tipo&&cl&&cl.assign&&cl.assign[s.tipo])||'',due:s.vence,clientId:m?m.clientId||'':'',meetingId:sg.meetingId,desc:'',links:[],files:[],log:[]})});
  S.sugg=null;render();if(n)toast(`${n} tareas creadas`);
}
document.getElementById('imp-file').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;const st=()=>document.getElementById('imp-st');
  try{const dump=JSON.parse(await f.text());const colls=dump.colls||dump;
    const n=await BO.importAll(colls,(a,b)=>{const x=st();if(x)x.textContent=`Cargando ${a} de ${b}…`});
    toast(`Listo: se cargaron ${n} registros`);loadMembers();
  }catch(err){toast('No se pudo cargar el archivo: '+((err&&err.message)||'formato inválido'),1)}
});
