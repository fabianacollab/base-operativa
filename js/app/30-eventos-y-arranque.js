/* Base · 30-eventos-y-arranque — se carga último desde index.html; todos los archivos de js/app comparten las mismas variables. */
'use strict';
let fileTarget=null;
document.getElementById('file-pick').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f||!fileTarget||!assets)return;const tg=fileTarget;fileTarget=null;
  toast('Subiendo '+f.name+'…');
  try{const r=await assets.upload(f);const o=byId(S[tg.c],tg.id);if(!o)return;patch(tg.c,tg.id,{files:(o.files||[]).concat([{id:r.id,name:f.name,size:r.sizeBytes,type:r.contentType}])});render();toast('Archivo subido')}
  catch(err){toast(err&&err.code==='invalid_request'?'Ese tipo de archivo no se puede subir. Usá imágenes, PDF o video, o pegá el link de Drive.':'No se pudo subir el archivo. Para archivos grandes pegá el link de Drive.',1)}
});

document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');if(!el)return;
  if(e.target.closest('[data-stop]')&&!e.target.closest('[data-stop] [data-act]'))return;
  const a=el.dataset.act,id=el.dataset.id;
  if(el.classList.contains('card')&&dragMoved)return;
  if(fdAct(a,el))return;
  if(mxAct(a,el,e))return;
  if(AG.acts.some(f=>f(a,el,e)))return;
  switch(a){
    case 'go':go(el.dataset.v);break;
    case 'pz-add':case 'pz-save':case 'pz-del':case 'pz-sync':case 'pz-obj-add':case 'pz-obj-del':pzAct(a,id);break;
    case 'pz-adf':S.pz.adf=S.pz.adf===id&&id!=='todos'?'todos':id;S.pz.adAll=false;render();break;
    case 'pz-adall':S.pz.adAll=true;render();break;
    case 'pz-det':S.pz.det=id;S.pz.inf=null;S.pz.fEdit=false;S.pz.fd=null;pzInforme();render();window.scrollTo(0,0);break;
    case 'pz-back':S.pz.det=null;S.pz.fEdit=false;S.pz.fd=null;render();break;
    case 'pz-pdf':pzPdf();break;
    case 'pz-repdf':BO.pauta.pdfUrl(id).then(u=>window.open(u,'_blank','noopener')).catch(e=>toast((e&&e.message)||'No se pudo abrir el PDF',1));break;
    case 'pz-dtab':S.pz.dtab=id;render();break;
    case 'pz-ficha-edit':case 'pz-ficha-save':case 'pz-ficha-cancel':pzFichaAct(a,(S.pz.cuentas||[]).find(x=>x.cuenta_id===S.pz.det));break;
    case 'po-crear':case 'po-clave':case 'po-pausa':case 'po-borrar':case 'po-perm':case 'po-nota':case 'po-copiar':case 'po-cerrar':case 'po-ver':poAct(a,id,el);break;
    case 'logout':e.preventDefault();BO.logout();break;
    case 'open-file':e.preventDefault();BO.openFile(el.dataset.p).catch(()=>toast('No se pudo abrir el archivo.',1));break;
    case 'acc-save':{const p=byId(S.team,id);if(!p)break;const em=(p.email||'').trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){toast('Cargá primero un correo válido en su ficha.',1);break}
      const role=rolOf(p)==='direccion'?'direccion':'equipo';
      const old=(S.members||[]).find(m=>m.team_id===p.id&&m.email!==em);
      (old?BO.setAccess({email:old.email,name:old.name,team_id:old.team_id,role:old.role,active:false}):Promise.resolve())
        .then(()=>BO.setAccess({email:em,name:p.name,team_id:p.id,role,active:true}))
        .then(()=>loadMembers()).then(()=>toast(role==='direccion'?'Listo: entra con su mail y ve montos.':'Listo: ya puede entrar con su mail.')).catch(()=>toast('No se pudo guardar el acceso.',1));break}
    case 'acc-off':{const m=(S.members||[]).find(x=>x.team_id===id&&x.active);if(!m)break;BO.setAccess({email:m.email,name:m.name,team_id:m.team_id,role:m.role,active:false}).then(()=>loadMembers()).then(()=>toast('Acceso quitado')).catch(()=>toast('No se pudo quitar el acceso.',1));break}
    case 'imp-pick':document.getElementById('imp-file').click();break;
    case 'bell':S.drawer={type:'notifs'};S.confirm=null;render();break;
    case 'link-me':{const v=(document.getElementById('me-sel')||{}).value;if(!v){toast('Elegí tu nombre de la lista.',1);return}const p=byId(S.team,v);if(!p)return;if(p.uid&&p.uid!==S.me.uid){toast('Esa persona ya está vinculada a otra cuenta.',1);return}S.team.filter(x=>x.uid===S.me.uid&&x.id!==v).forEach(x=>patch('team',x.id,{uid:''}));patch('team',v,{uid:S.me.uid});render();toast('Listo: desde ahora ves tus avisos acá');break}
    case 'unlink':patch('team',id,{uid:''});render();break;
    case 'notif-open':{const n=byId(S.notifs,id);if(!n)break;if(!n.read&&!S.viewAs)patch('notifs',id,{read:true,readAt:Date.now()});if(n.coll==='meetings'){S.drawer=null;S.sel=n.refId;go('reuniones');break}const ex=n.coll==='videos'?byId(S.videos,n.refId):byId(S.tasks,n.refId);if(!ex){toast('Eso ya no existe: lo borraron.',1);render();break}S.drawer={type:n.coll==='videos'?'video':'task',id:n.refId};S.confirm=null;render();break}
    case 'notif-all':if(S.viewAs)break;myNotifs().filter(n=>!n.read).forEach(n=>patch('notifs',n.id,{read:true,readAt:Date.now()}));render();break;
    case 'hist-toggle':S.histOpen=S.histOpen===id?null:id;render();break;
    case 'av-month':S.avMonth=shiftM(S.avMonth||TODAY().slice(0,7),+el.dataset.n);S.avOpen=null;render();break;
    case 'av-sede':S.avSede=el.dataset.s;render();break;
    case 'av-tab':S.avTab=el.dataset.t;render();break;
    case 'av-import':{let n=0;pendingGuiones().forEach(([t,i])=>{if(avFromItem(t,i))n++});render();toast(n?`${n} reel${n>1?'s':''} pasaron a Audiovisual como "Por grabar"`:'No había guiones pendientes');break}
    case 'av-open':S.avOpen=S.avOpen===id?null:id;render();break;
    case 'av-enable':avcPatch(id,'on',true);render();break;
    case 'av-disable':avcPatch(id,'on',false);S.avOpen=null;render();break;
    case 'av-new-video':newVideo(el.dataset.c||(S.avOpen&&S.view==='audiovisual'?S.avOpen:''),el.dataset.sh||'');break;
    case 'av-new-shoot':{const m=S.avMonth||TODAY().slice(0,7);create('avShoots',{date:m===TODAY().slice(0,7)?TODAY():m+'-01',clientId:S.avOpen||'',provId:'',assignee:'',servs:[],notes:''}).then(nid=>{if(nid){S.drawer={type:'shoot',id:nid};S.confirm=null;render()}});break}
    case 'open-video':S.drawer={type:'video',id};S.confirm=null;render();break;
    case 'open-shoot':S.drawer={type:'shoot',id};S.confirm=null;render();break;
    case 'av-serv':avServToggle(el.dataset.c,id,el.dataset.s);render();break;
    case 'av-new-serv':create('avServ',{provId:id,group:'otro',name:'Servicio nuevo',ord:Date.now()}).then(()=>render());break;
    case 'av-del-serv':remove('avServ',id);if(S.avMoney&&byId(S.avCostos,id)){S.avCostos=S.avCostos.filter(x=>x.id!==id);chain('avCostos/'+id,()=>db.doc('avCostos/'+id).delete())}render();break;
    case 'av-new-prov':create('avProv',{name:'Proveedor nuevo',sede:S.avSede||'asu',contact:''}).then(()=>render());break;
    case 'kpi':{const k=el.dataset.k;S.f.who='';S.f.client='';S.f.prio='';S.f.q='';S.f.due=k;S.f.mode='lista';saveF();go('tareas');break}
    case 'new-meeting':newMeeting();break;
    case 'new-task':newTask();break;
    case 'new-client':create('clients',{name:'',industry:'',service:'',contact:'',notes:'',active:true,links:[]}).then(id=>{if(id){S.drawer={type:'client',id};render();setTimeout(()=>{const x=document.getElementById('c-name');x&&x.focus()},30)}});break;
    case 'new-person':create('team',{name:'',role:'',kind:'interno',contact:''}).then(id=>{if(id){S.drawer={type:'person',id};render();setTimeout(()=>{const x=document.getElementById('p-name');x&&x.focus()},30)}});break;
    case 'sel-meeting':S.sel=id;S.confirm=null;render();if(innerWidth<900){const d=document.querySelector('.mdet');d&&d.scrollIntoView({behavior:'smooth',block:'start'})}break;
    case 'open-meeting':S.sel=id;S.drawer=null;S.f.mq='';S.f.mclient='';go('reuniones');break;
    case 'open-task':S.drawer={type:'task',id};S.confirm=null;render();break;
    case 'open-client':S.drawer={type:'client',id};S.confirm=null;render();break;
    case 'open-person':S.drawer={type:'person',id};S.confirm=null;render();break;
    case 'close-drawer':Object.keys(pend).forEach(flush);S.hl=null;S.drawer=null;S.confirm=null;render();break;
    case 'toggle-att':{const m=byId(S.meetings,id);const at=(m.attendees||[]).slice();const i=at.indexOf(el.dataset.p);i<0?at.push(el.dataset.p):at.splice(i,1);patch('meetings',id,{attendees:at});render();break}
    case 'toggle-done':{const t=byId(S.tasks,id);setStatus(id,t.status==='hecha'?'pendiente':'hecha');render();break}
    case 'qa-add':qaAdd(id);break;
    case 'add-link':{const c=el.dataset.c;const lu=document.getElementById('ln-u-'+c),ll=document.getElementById('ln-l-'+c);const url=normUrl(lu.value);if(!url){lu.focus();return}const o=byId(S[c],id);patch(c,id,{links:(o.links||[]).concat([{label:ll.value.trim(),url}])});lu.value='';ll.value='';render();break}
    case 'del-link':{const c=el.dataset.c,o=byId(S[c],id);const ls=(o.links||[]).slice();ls.splice(+el.dataset.i,1);patch(c,id,{links:ls});render();break}
    case 'del-file':{const c=el.dataset.c,o=byId(S[c],id);const fs=(o.files||[]).slice();fs.splice(+el.dataset.i,1);patch(c,id,{files:fs});render();break}
    case 'pick-file':fileTarget={c:el.dataset.c,id};document.getElementById('file-pick').click();break;
    case 'add-log':{const inp=document.getElementById('log-in');const tx=inp.value.trim();if(!tx)return;addComment(el.dataset.c||'tasks',id,tx);inp.value='';render();const n=mentionsIn(tx).length;if(n)toast(n>1?`Les avisamos a ${n} personas`:'Le avisamos a '+mentionsIn(tx)[0].name);break}
    case 'mn-pick':mnPick(el.dataset.n);break;
    case 'mis-f':S.misF=el.dataset.f;render();break;
    case 'mis-more':S.misAll=Object.assign({},S.misAll,{[el.dataset.g]:true});render();break;
    case 'mis-open':{const k=el.dataset.k;if(k==='video'){S.drawer={type:'video',id}}else if(k==='item'){const [tid,iid]=id.split('#');S.hl=iid;S.hlScroll=true;S.drawer={type:'task',id:tid}}else S.drawer={type:'task',id};S.confirm=null;render();break}
    case 'mis-done':{const k=el.dataset.k;if(k==='item'){const [tid,iid]=id.split('#');itemPatch(tid,iid,{status:'hecha'})}else setStatus(id,'hecha');render();toast('Hecha');break}
    case 'viewas-off':S.viewAs=null;applyPerms();render();break;
    case 'confirm-task':confirmTask(id);render();toast('Tarea confirmada: ya le llegó el aviso');break;
    case 'confirm-meeting':{const xs=S.tasks.filter(x=>x.porConfirmar&&(x.meetingId||'_')===id);xs.forEach(x=>confirmTask(x.id));render();toast(`${xs.length} tarea${xs.length>1?'s':''} confirmada${xs.length>1?'s':''}`);break}
    case 'ask-del':S.confirm=el.dataset.k;render();break;
    case 'cancel-confirm':S.confirm=null;render();break;
    case 'del-meeting':remove('meetings',id);S.sel=null;S.confirm=null;S.sugg=null;render();toast('Reunión borrada');break;
    case 'del-drawer':{const d=S.drawer;const c={task:'tasks',client:'clients',person:'team',item:'items',ct:'contrataciones',video:'videos',shoot:'avShoots'}[d.type];remove(c,d.id);if(d.type==='item'&&byId(S.costos,d.id)){S.costos=S.costos.filter(x=>x.id!==d.id);chain('costos/'+d.id,()=>db.doc('costos/'+d.id).delete())}S.drawer=null;S.confirm=null;render();toast('Borrado');break}
    case 'item-done':{const t=byId(S.tasks,id);const it=(t.items||[]).find(i=>i.id===el.dataset.i);itemPatch(id,el.dataset.i,{status:it&&it.status==='hecha'?'pendiente':'hecha'});render();break}
    case 'item-del':{const t=byId(S.tasks,id);patch('tasks',id,{items:(t.items||[]).filter(i=>i.id!==el.dataset.i)});render();break}
    case 'item-add':{const t=byId(S.tasks,id);let ty=el.dataset.t;if(ty==='_sel')ty=document.getElementById('it-newtype').value;const c=byId(S.clients,t.clientId)||{};const n=(t.items||[]).filter(i=>i.type===ty).length+1;
      const it={id:'i'+Date.now().toString(36),type:ty,qty:1,title:`${PL[ty]} ${n}`,status:'pendiente',assignee:(c.assign||{})[ty]||'',due:t.due||'',link:''};patch('tasks',id,{items:(t.items||[]).concat([it])});render();setTimeout(()=>{const e=document.getElementById('it-t-'+it.id);e&&e.focus()},30);break}
    case 'plan-open':openPlan(id||(S.f.client&&S.f.client!=='_int'?S.f.client:''),el.dataset.m||S.month||TODAY().slice(0,7));break;
    case 'plan-create':{const n=createPlan(S.planDraft);S.drawer=null;render();if(n)toast(`Plan creado con ${n} piezas`);break}
    case 'plan-see':S.f.client=id;S.f.who='';S.f.prio='';S.f.q='';S.f.due='';S.f.mode='lista';saveF();S.drawer=null;go('tareas');break;
    case 'plan-all':{const m=S.month;let tot=0;S.clients.filter(c=>c.active!==false&&hasScope(c)&&!planTasks(c.id,m).length).forEach(c=>{tot+=createPlan(planDraft(c.id,m))});S.confirm=null;render();toast(tot?`Planes creados (${tot} piezas) para ${fmonth(m).toLowerCase()}`:'Todos los clientes ya tienen su plan');break}
    case 'adm-month':S.admMonth=shiftM(S.admMonth||TODAY().slice(0,7),+el.dataset.n);render();break;
    case 'adm-tab':S.admTab=el.dataset.t;render();break;
    case 'adm-goto':S.admMonth=el.dataset.m;S.admTab=el.dataset.t||'cob';render();break;
    case 'adm-ev':S.ev=id;S.evTab='pagos';go('eventos');break;
    case 'add-cob':{const c=document.getElementById('nc-concept').value.trim(),a=gsP(document.getElementById('nc-amount').value);if(!c||!a){toast('Completá concepto y monto.',1);return}const nid='man-'+Date.now().toString(36);admPatch('cobros',nid,{manual:true,concept:c,clientId:document.getElementById('nc-client').value,amount:a,month:S.admMonth,status:'por_facturar'});render();break}
    case 'add-pag':{const c=document.getElementById('np-concept').value.trim(),a=gsP(document.getElementById('np-amount').value);if(!c||!a){toast('Completá concepto y monto.',1);return}const nid='man-'+Date.now().toString(36);admPatch('pagos',nid,{manual:true,concept:c,category:document.getElementById('np-cat').value,amount:a,month:S.admMonth,status:'pendiente'});render();break}
    case 'del-adm':remove(el.dataset.c,id);render();break;
    case 'adm-ed':S.admEd=id||null;S.admDel=null;render();break;
    case 'adm-hid':S.admShowHidden=!S.admShowHidden;render();break;
    case 'adm-del':{if(S.admDel!==id){S.admDel=id;render();break}S.admDel=null;S.admEd=null;const c=el.dataset.c,x=byId(S[c],id);
      if(x&&x.manual)remove(c,id);else admPatch(c,id,{hidden:true});toast('Eliminado de este mes. Podés recuperarlo con "Ver eliminados".');render();break}
    case 'adm-restore':admPatch(el.dataset.c,id,{hidden:false});render();break;
    case 'adm-reset':admPatch(el.dataset.c,id,{amountOv:null,conceptOv:null,detailOv:null});render();break;
    case 'new-camp':{const t=TODAY().slice(0,7);create('campanas',{name:'Campaña nueva',clientId:'',months:[t,shiftM(t,1),shiftM(t,2)],status:'activa',notes:''}).then(id=>{if(id){S.camp=id;S.infMonth=t;S.infTab='seg';if(S.view!=='influencers')S.view='influencers';render()}});break}
    case 'new-ct':{const c=curCamp();if(!c)break;create('influencers',{name:'',ig:'',followers:'',zone:'',contact:'',notes:''}).then(iid=>{if(!iid)return;create('contrataciones',{campaignId:c.id,influencerId:iid,plan:{post:0,reel:1,tiktok:0,historia:2},price:0,code:'',contract:'',contractLink:'',prod:'',notes:''}).then(cid=>{if(cid){S.drawer={type:'ct',id:cid};S.ctMonth=null;render();setTimeout(()=>{const x=document.getElementById('f-name');x&&x.focus()},30)}})});break}
    case 'open-ct':S.drawer={type:'ct',id};S.ctMonth=null;S.confirm=null;render();break;
    case 'inf-month':S.infMonth=el.dataset.m;render();break;
    case 'inf-tab':S.infTab=el.dataset.t;render();break;
    case 'ct-month':S.ctMonth=el.dataset.m;render();break;
    case 'copy-rep':{const txt=repTable().map(r=>r.join('\t')).join('\n');navigator.clipboard.writeText(txt).then(()=>toast('Reporte copiado. Pegalo en Excel o Google Sheets.'),()=>toast('No se pudo copiar desde esta vista. Usá Descargar CSV.',1));break}
    case 'dl-rep':{const c=curCamp();downloads.save({filename:`Reporte influencers ${(c.name||'').replace(/[\\/:*?"<>|]/g,'')} ${fmonth(curMonth(c))}.csv`,data:csvOf(repTable())}).catch(err=>{if(err&&err.code!=='declined')toast('No se pudo descargar. Usá Copiar para Excel.',1)});break}
    case 'new-event':create('eventos',{name:'',clientId:'',date:'',place:'',concept:'',guests:0,attendance:0,hosp:0,tc:6000,fee:15,cont:10,iva:10,markup:30,status:'propuesta',sections:DEF_SECS.slice(),notes:''}).then(id=>{if(id){S.ev=id;S.evTab='ppto';if(S.view!=='eventos')S.view='eventos';render();setTimeout(()=>{const x=document.getElementById('ev-name');x&&x.focus()},30)}});break;
    case 'open-event':S.ev=id;S.evTab='ppto';S.confirm=null;if(S.view!=='eventos')go('eventos');else{render();window.scrollTo(0,0)}break;
    case 'ev-back':S.ev=null;S.confirm=null;render();break;
    case 'ev-tab':S.evTab=el.dataset.t;render();break;
    case 'new-item':{const e=byId(S.eventos,S.ev);if(!e)break;create('items',{eventId:e.id,sec:el.dataset.sec,code:nextCode(e.id),name:'',scope:'',qty:1,unit:'unidad',price:0,status:'por_cotizar',supplier:'',owner:'',optional:false,alt:'',pick:true,notes:'',ord:Date.now()}).then(iid=>{if(iid){S.drawer={type:'item',id:iid};render();setTimeout(()=>{const x=document.getElementById('i-name');x&&x.focus()},30)}});break}
    case 'open-item':S.drawer={type:'item',id};S.confirm=null;render();break;
    case 'add-sec':{const inp=document.getElementById('new-sec');const v=(inp.value||'').trim();if(!v)return;const e=byId(S.eventos,id);patch('eventos',id,{sections:secsOf(e).concat([v])});inp.value='';render();break}
    case 'del-event':{S.items.filter(i=>i.eventId===id).forEach(i=>{remove('items',i.id);if(byId(S.costos,i.id))chain('costos/'+i.id,()=>db.doc('costos/'+i.id).delete())});remove('eventos',id);S.ev=null;S.confirm=null;render();toast('Evento borrado');break}
    case 'calc-price':{const it=byId(S.items,id),e=byId(S.eventos,it.eventId),co=costOf(id);if(!+co.cost)break;patch('items',id,{price:Math.ceil((+co.cost)*(1+(+e.markup||0)/100)/Math.max(1,+it.qty||1)/1000)*1000});render();break}
    case 'copy-client':{const e=byId(S.eventos,id);const txt=clientTable(e).map(r=>r.join('\t')).join('\n');navigator.clipboard.writeText(txt).then(()=>toast('Copiado. Pegalo en Excel o Google Sheets.'),()=>toast('No se pudo copiar desde esta vista. Usá Descargar CSV.',1));break}
    case 'dl-client':exportCSV(byId(S.eventos,id));break;
    case 'xopen':S.xopen=S.xopen===id?null:id;render();break;
    case 'month':S.month=shiftM(S.month,+el.dataset.n);S.xopen=null;render();break;
    case 'mode':S.f.mode=el.dataset.m;saveF();render();break;
    case 'clear-f':S.f.due='';S.f.who='';S.f.client='';S.f.prio='';S.f.q='';saveF();render();break;
    case 'suggest':suggest(id);break;
    case 'sugg-toggle':{const s=S.sugg.items[+el.dataset.i];s.sel=!s.sel;render();break}
    case 'sugg-close':S.sugg=null;render();break;
    case 'sugg-create':suggCreate();break;
  }
});
function bindVal(el){
  const [coll,id,field]=el.dataset.bind.split('|');let v=el.value;
  if(field==='active'||field==='optional'||field==='pick')v=v==='true';
  if(coll==='tasks'&&field==='status'){setStatus(id,v);return}
  if(coll==='videos'&&field==='status'){vidStatus(id,v);return}
  patch(coll,id,{[field]:v},+(el.dataset.delay||0)||(el.tagName==='INPUT'&&el.type==='text'||el.tagName==='TEXTAREA'||!el.type?600:0));
}
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.dataset.bind&&(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&!['date','time'].includes(el.type)))){
    const [coll,id,field]=el.dataset.bind.split('|');patch(coll,id,{[field]:gsv(el)},+(el.dataset.delay||600));
    if(field==='title'||field==='name'||['qty','rounds','period','price','markup','fee','cont','iva','tc','code'].includes(field))renderNavSoft();
  }
  if(el.dataset.f&&el.tagName==='INPUT'){S.f[el.dataset.f]=el.value;saveF();render()}
  if(el.id==='log-in')mnUpdate(el);
  if(el.dataset.fm&&S.pz.fd)S.pz.fd[el.dataset.fm]=el.value;
  if(el.dataset.sg&&el.tagName==='INPUT'&&el.type!=='date'){const [i,k]=el.dataset.sg.split('|');S.sugg.items[+i][k]=el.value}
});
let softT;function renderNavSoft(){clearTimeout(softT);softT=setTimeout(()=>{/* refresh list titles without stealing focus */render()},700)}
document.addEventListener('change',e=>{
  const el=e.target;
  if(fdChange(el))return;
  if(AG.changes.some(f=>f(el)))return;
  if(el.dataset.bind&&(el.tagName==='SELECT'||['date','time'].includes(el.type))){bindVal(el);const [c,i,fl]=el.dataset.bind.split('|');if(c==='tasks'&&(fl==='type'||fl==='clientId'))autoAssign(i);render()}
  if(el.dataset.scope){const [cid,k]=el.dataset.scope.split('|');const c=byId(S.clients,cid);patch('clients',cid,{scope:Object.assign({},c.scope||{},{[k]:el.value===''?0:Math.max(0,Math.round(+el.value))})});render()}
  if(el.dataset.corr){patch('clients',el.dataset.corr,{corr:el.value===''?null:+el.value});render()}
  if(el.dataset.assign){const [cid,k]=el.dataset.assign.split('|');const c=byId(S.clients,cid);patch('clients',cid,{assign:Object.assign({},c.assign||{},{[k]:el.value})});render()}
  if(el.dataset.pl&&S.planDraft){const [k,f]=el.dataset.pl.split('|');const p=S.planDraft;if(k==='_'){if(f==='client'||f==='month'){S.planDraft=planDraft(f==='client'?el.value:p.client,f==='month'?(el.value||p.month):p.month);S.planDraft.spread=p.spread}else p.spread=el.value==='1'}else p.rows[k][f]=f==='qty'?Math.max(0,Math.round(+el.value||0)):el.value;render()}
  if(el.dataset.cob){const [id,f]=el.dataset.cob.split('|');const d={[f]:el.value};if(f==='status'&&el.value==='facturado'&&!(byId(S.cobros,id)||{}).invDate)d.invDate=TODAY();if(f==='status'&&el.value==='cobrado'&&!(byId(S.cobros,id)||{}).paidDate)d.paidDate=TODAY();admPatch('cobros',id,d);if(f!=='invoice')render()}
  if(el.dataset.pag){const [id,f]=el.dataset.pag.split('|');admPatch('pagos',id,{[f]:el.value,date:el.value==='pagado'?TODAY():''});render()}
  if(el.dataset.admed){const [c,id,f]=el.dataset.admed.split('|');const man=(byId(S[c],id)||{}).manual;const v=f==='amount'?gsP(el.value):el.value.trim();
    admPatch(c,id,man?{[f]:v}:{[f+'Ov']:v});render()}
  if(el.dataset.nom){admPatch('nomina',el.dataset.nom,{amount:gsP(el.value)});render()}
  if(el.dataset.ui==='camp'){S.camp=el.value;S.infMonth=null;render()}
  if(el.dataset.plan){const [cid,k]=el.dataset.plan.split('|');const ct=byId(S.contrataciones,cid);patch('contrataciones',cid,{plan:Object.assign({},ct.plan||{},{[k]:Math.max(0,Math.round(+el.value||0))})});render()}
  if(el.dataset.post){const a=el.dataset.post.split('|');postPatch(a.slice(0,5),a[5],el.value);if(el.tagName==='SELECT'||el.type==='date'||a[5]==='link')render()}
  if(el.dataset.ci){const [cid,k]=el.dataset.ci.split('|');ciPatch(cid,k,gsv(el));render()}
  if(el.dataset.pay){const [cid,m]=el.dataset.pay.split('|');ciPatch(cid,'pay',el.value,m);render()}
  if(el.dataset.pz)pzPeriod(el);
  if(el.dataset.viewas){S.viewAs=el.value||null;applyPerms();S.drawer=null;const al=allowedViews();if(!al.includes(S.view))S.view=al[0];render();window.scrollTo(0,0)}
  if(el.dataset.ms){const [k,key]=el.dataset.ms.split('|');if(k==='item'){const [tid,iid]=key.split('#');itemPatch(tid,iid,{status:el.value})}else if(k==='video')vidStatus(key,el.value);else setStatus(key,el.value);render()}
  if(el.dataset.avc){const [cid,k]=el.dataset.avc.split('|');avcPatch(cid,k,el.value);render()}
  if(el.dataset.avf){(S.avF=S.avF||{c:'',st:'abiertos',per:'mes'})[el.dataset.avf]=el.value;render()}
  if(el.dataset.avcost){avCostPatch(el.dataset.avcost,gsv(el));render()}
  if(el.dataset.sq){const [coll,oid,sid]=el.dataset.sq.split('|');const o=byId(S[coll],oid);if(o){patch(coll,oid,{servs:(o.servs||[]).map(x=>x.id===sid?{id:sid,qty:Math.max(1,Math.round(+el.value||1))}:x)});render()}}
  if(el.dataset.itemf){const [tid,iid,f]=el.dataset.itemf.split('|');itemPatch(tid,iid,{[f]:el.value});render()}
  if(el.dataset.cost){const [iid,k]=el.dataset.cost.split('|');costPatch(iid,k,gsv(el));render()}
  if(el.dataset.fin){const [cid,k]=el.dataset.fin.split('|');finPatch(cid,k==='fee'?'fee':'price',k,gsv(el));render()}
  if(el.dataset.f&&el.tagName==='SELECT'){S.f[el.dataset.f]=el.value;saveF();render()}
  if(el.dataset.sg&&(el.tagName==='SELECT'||el.type==='date')){const [i,k]=el.dataset.sg.split('|');S.sugg.items[+i][k]=el.value}
});
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.id==='qa-title'){e.preventDefault();qaAdd(e.target.dataset.qa)}
  if(e.target.id==='log-in'){const bx=document.getElementById('mn-box');if(bx&&!bx.hidden){if(e.key==='Escape'){bx.hidden=true;e.stopPropagation();return}if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();const f=bx.querySelector('[data-act="mn-pick"]');f&&mnPick(f.dataset.n);return}}}
  if(e.key==='Enter'&&e.target.id==='log-in'){e.preventDefault();const b=document.querySelector('[data-act="add-log"]');b&&b.click()}
  if(e.key==='Enter'&&e.target.id&&e.target.id.startsWith('ln-u-')){e.preventDefault();const b=e.target.parentElement.querySelector('[data-act="add-link"]');b&&b.click()}
  if(e.key==='Escape'&&S.drawer){Object.keys(pend).forEach(flush);S.drawer=null;S.confirm=null;render()}
});
/* drag & drop on board */
let dragId=null,dragMoved=false;
document.addEventListener('dragstart',e=>{const c=e.target.closest&&e.target.closest('[data-drag]');if(!c)return;dragId=c.dataset.drag;dragMoved=true;c.classList.add('dragging');try{e.dataTransfer.setData('text/plain',dragId);e.dataTransfer.effectAllowed='move'}catch(_){}});
document.addEventListener('dragend',()=>{dragId=null;setTimeout(()=>dragMoved=false,50);document.querySelectorAll('.dragging,.over').forEach(x=>x.classList.remove('dragging','over'))});
document.addEventListener('dragover',e=>{const col=e.target.closest&&e.target.closest('[data-drop]');if(!col||!dragId)return;e.preventDefault();document.querySelectorAll('.col.over').forEach(x=>x!==col&&x.classList.remove('over'));col.classList.add('over')});
document.addEventListener('drop',e=>{const col=e.target.closest&&e.target.closest('[data-drop]');if(!col||!dragId)return;e.preventDefault();const t=byId(S.tasks,dragId);if(t&&t.status!==col.dataset.drop){setStatus(dragId,col.dataset.drop)}dragId=null;render()});

/* ---------- boot ---------- */
render();
(async()=>{
  if(!window.claude||!window.claude.use){S.status='offline';render();return}
  const [d,u]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);
  if(!d){S.status='offline';render();return}
  db=d;user=u;
  if(u){S.me.uid=await u.id();S.realOwner=await u.isOwner();S.realAdm=!S.realOwner&&await u.canEdit();applyPerms();const cw=await u.can('data.write');S.canWrite=cw===null?null:cw;if(cw===false)document.body.classList.add('ro')}else S.canWrite=null;
  ['clients','team','meetings','tasks','finanzas','eventos','items','costos','influencers','campanas','contrataciones','posteos','costosInf','cobros','pagos','nomina','videos','avProv','avServ','avCostos','avShoots'].concat(AG.colls).forEach(c=>{
    db.collection(c).onSnapshot(snap=>{
      const key=c==='finanzas'?'fin':c;
      S[key]=snap.docs.map(x=>{const o=Object.assign({id:x.id},x.data());const p=pend[c+'/'+x.id]||(c==='finanzas'&&fdPend[x.id]);return p?Object.assign(o,p):o});
      if(c==='finanzas')Object.keys(fdPend).forEach(id=>{if(!byId(S.fin,id))S.fin.push(Object.assign({id},fdPend[id]))});
      if(c==='clients')S.clients.sort((a,b)=>(a.name||'').localeCompare(b.name||''));
      if(!['clients','team','meetings','tasks'].includes(c)){S.loaded[c]=true;renderSoon();return}
      S.loaded[c]=true;S.status='live';renderSoon();
    },err=>{if(err&&err.code==='revoked'){S.status='offline';render()}else toast('Se cortó la conexión con la base. Recargá la página.',1)});
  });
  db.collection('notifs').where('at','>',Date.now()-45*864e5).onSnapshot(snap=>{S.notifs=snap.docs.map(x=>{const o=Object.assign({id:x.id},x.data());const p=pend['notifs/'+x.id];return p?Object.assign(o,p):o});renderNav();if(S.drawer&&S.drawer.type==='notifs')renderDrawer()},()=>{});
  window.claude.use('assets').then(a=>{assets=a;if(a)render()});
  loadMembers();
  window.claude.use('downloads').then(x=>{downloads=x;if(x)render()});
})();
