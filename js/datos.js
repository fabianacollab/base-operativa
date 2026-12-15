/* ===== Base Operativa · conexión con Supabase (reemplaza el runtime de Claude) ===== */
(function(){
'use strict';
const CFG=window.BO_CFG||{};
const FIN=['finanzas','costos','costosInf','cobros','pagos','nomina','avCostos'];
let sb=null,session=null,member=null,readyRes,started=false;
const ready=new Promise(r=>readyRes=r);
const cache={},subs={},loaded={},emitT={};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- login ---------- */
const L={el:null,mode:'in'};
function loginHtml(msg,err){
  const up=L.mode==='up';
  return `<div class="lg-card">
    <div class="brand"><b>Base<i>.</i></b><span>Agencia Collab</span></div>
    <h2>${up?'Primera vez: creá tu contraseña':'Entrar'}</h2>
    <p class="hint">${up?'Usá el mail con el que Fabi te dio acceso.':'Con tu mail del equipo y tu contraseña.'}</p>
    <form id="lg-f" autocomplete="on">
      <label for="lg-e">Mail</label><input class="in" id="lg-e" type="email" autocomplete="username" required value="${esc(L.email||'')}">
      <label for="lg-p">Contraseña</label><input class="in" id="lg-p" type="password" autocomplete="${up?'new-password':'current-password'}" minlength="6" required>
      ${up?'<label for="lg-p2">Repetí la contraseña</label><input class="in" id="lg-p2" type="password" autocomplete="new-password" minlength="6" required>':''}
      ${msg?`<p class="lg-msg ${err?'bad':''}">${esc(msg)}</p>`:''}
      <button class="btn pri" type="submit" id="lg-b">${up?'Crear contraseña y entrar':'Entrar'}</button>
    </form>
    <button class="lg-sw" type="button" id="lg-sw">${up?'Ya tengo contraseña: entrar':'¿Es tu primera vez? Creá tu contraseña'}</button>
    ${up?'':'<p class="hint lg-foot">¿Te olvidaste la contraseña? Pedile a Fabi que te la reinicie.</p>'}
  </div>`;
}
function showLogin(msg,err){
  if(!L.el){L.el=document.createElement('div');L.el.id='login';document.body.appendChild(L.el)}
  L.el.innerHTML=loginHtml(msg,err);L.el.hidden=false;
  const f=L.el.querySelector('#lg-f');
  L.el.querySelector('#lg-sw').onclick=()=>{L.email=L.el.querySelector('#lg-e').value;L.mode=L.mode==='up'?'in':'up';showLogin()};
  f.onsubmit=async e=>{
    e.preventDefault();
    const em=L.el.querySelector('#lg-e').value.trim().toLowerCase(),pw=L.el.querySelector('#lg-p').value;L.email=em;
    const b=L.el.querySelector('#lg-b');b.disabled=true;b.textContent='Entrando…';
    try{
      if(L.mode==='up'){
        if(pw!==L.el.querySelector('#lg-p2').value){showLogin('Las contraseñas no coinciden.',1);return}
        const r=await sb.auth.signUp({email:em,password:pw});
        if(r.error){const m=r.error.message||'';showLogin(/habilitado|Database error/i.test(m)?'Ese mail no tiene acceso todavía. Pedile a Fabi que te lo habilite.':/registered|already/i.test(m)?'Ese mail ya tiene contraseña. Entrá con ella.':'No se pudo crear: '+m,1);if(/registered|already/i.test(m)){L.mode='in';showLogin('Ese mail ya tiene contraseña. Entrá con ella.',1)}return}
        if(!r.data.session){const r2=await sb.auth.signInWithPassword({email:em,password:pw});if(r2.error){showLogin('Cuenta creada, pero no se pudo entrar: '+r2.error.message,1);return}}
      }else{
        const r=await sb.auth.signInWithPassword({email:em,password:pw});
        if(r.error){showLogin(/invalid/i.test(r.error.message||'')?'Mail o contraseña incorrectos. Si es tu primera vez, tocá "Creá tu contraseña".':'No se pudo entrar: '+r.error.message,1);return}
      }
      await afterAuth();
    }catch(x){showLogin('Sin conexión. Revisá internet e intentá de nuevo.',1)}
  };
  setTimeout(()=>{const i=L.el.querySelector(L.email?'#lg-p':'#lg-e');if(i)i.focus()},50);
}
function hideLogin(){if(L.el)L.el.hidden=true}

async function afterAuth(){
  const s=await sb.auth.getSession();session=s.data.session;
  if(!session){showLogin();return}
  const {data,error}=await sb.rpc('claim_member');
  if(error||!data){await sb.auth.signOut();session=null;showLogin('Tu mail no tiene acceso a Base Operativa. Pedile a Fabi que te lo habilite.',1);return}
  member=data;
  if(member.team_id&&member.role!=='bot'){
    try{await sb.rpc('doc_merge',{p_coll:'team',p_id:member.team_id,p_patch:{uid:session.user.id}})}catch(e){}
  }
  hideLogin();
  if(!started){started=true;readyRes()}
}

/* ---------- base de datos ---------- */
const rid=()=>{const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';let s='';const r=crypto.getRandomValues(new Uint8Array(20));r.forEach(x=>s+=a[x%62]);return s};
const err=(e,fallback)=>{const x=new Error((e&&e.message)||fallback||'error');const c=e&&e.code;x.code=c==='42501'||/row-level security/i.test(x.message)?'permission_denied':/JWT|expired/i.test(x.message)?'revoked':c||'unknown';return x};
function snapOf(coll,filter){
  const m=cache[coll]||new Map();const docs=[];
  m.forEach((d,id)=>{if(!filter||filter(d))docs.push({id,data:()=>d})});
  return {docs,size:docs.length,empty:!docs.length};
}
function emit(coll){
  if(emitT[coll])return;
  emitT[coll]=setTimeout(()=>{emitT[coll]=null;(subs[coll]||[]).forEach(s=>{try{s.cb(snapOf(coll,s.filter))}catch(e){console.error(e)}})},30);
}
async function fetchColl(coll,srv){
  const out=new Map();let from=0;const N=1000;
  for(;;){
    let q=sb.from('docs').select('id,data').eq('coll',coll).range(from,from+N-1);
    if(srv)q=srv(q);
    const {data,error}=await q;if(error)throw err(error);
    data.forEach(r=>out.set(r.id,r.data||{}));
    if(data.length<N)break;from+=N;
  }
  return out;
}
async function load(coll,srv){
  const m=await fetchColl(coll,srv);
  cache[coll]=m;loaded[coll]=srv||true;emit(coll);
}
async function reloadAll(){
  for(const c of Object.keys(loaded)){try{await load(c,loaded[c]===true?null:loaded[c])}catch(e){}}
}
let chan=null,wasDown=false,hiddenAt=0;
function realtime(){
  if(chan)return;
  chan=sb.channel('bo-docs').on('postgres_changes',{event:'*',schema:'public',table:'docs'},p=>{
    const r=p.eventType==='DELETE'?p.old:p.new;if(!r||!r.coll||!cache[r.coll])return;
    if(p.eventType==='DELETE')cache[r.coll].delete(r.id);else cache[r.coll].set(r.id,r.data||{});
    emit(r.coll);
  }).subscribe(st=>{
    if(st==='SUBSCRIBED'){if(wasDown){wasDown=false;reloadAll()}}
    else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'||st==='CLOSED'){wasDown=true}
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)hiddenAt=Date.now();
    else if(hiddenAt&&Date.now()-hiddenAt>3*60e3){hiddenAt=0;reloadAll()}
  });
}
function docRef(coll,id){
  return {
    id,path:coll+'/'+id,
    async get(){const {data,error}=await sb.from('docs').select('data').eq('coll',coll).eq('id',id).maybeSingle();if(error)throw err(error);return {id,exists:!!data,data:()=>data?data.data:undefined}},
    async set(d){
      const body=JSON.parse(JSON.stringify(d||{}));
      if(cache[coll]){cache[coll].set(id,body);emit(coll)}
      const {error}=await sb.from('docs').upsert({coll,id,data:body,updated_at:new Date().toISOString()});if(error)throw err(error);
    },
    async update(d){
      const body=JSON.parse(JSON.stringify(d||{}));
      if(cache[coll]){cache[coll].set(id,Object.assign({},cache[coll].get(id)||{},body));emit(coll)}
      const {error}=await sb.rpc('doc_merge',{p_coll:coll,p_id:id,p_patch:body});if(error)throw err(error);
    },
    async delete(){
      if(cache[coll]){cache[coll].delete(id);emit(coll)}
      const {error}=await sb.from('docs').delete().eq('coll',coll).eq('id',id);if(error)throw err(error);
    }
  };
}
function query(coll,filter,srv){
  return {
    onSnapshot(cb,onErr){
      (subs[coll]=subs[coll]||[]).push({cb,filter});
      if(!(coll in loaded)){loaded[coll]=srv||true;load(coll,srv).catch(e=>{onErr&&onErr(e)})}
      else if(cache[coll])setTimeout(()=>cb(snapOf(coll,filter)),0);
      realtime();
      return ()=>{subs[coll]=(subs[coll]||[]).filter(s=>s.cb!==cb)};
    },
    async get(){const m=await fetchColl(coll,srv);const docs=[];m.forEach((d,id)=>{if(!filter||filter(d))docs.push({id,data:()=>d})});return {docs}}
  };
}
const OPS={'>':(a,b)=>a>b,'>=':(a,b)=>a>=b,'<':(a,b)=>a<b,'<=':(a,b)=>a<=b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b};
const db={
  collection(coll){
    const q=query(coll,null,null);
    return Object.assign(q,{
      doc(id){return docRef(coll,id||rid())},
      async add(d){const r=docRef(coll,rid());await r.set(d);return r},
      where(f,op,v){
        const fn=OPS[op];const filter=d=>fn(d[f],v);
        const srvOp={'>':'gt','>=':'gte','<':'lt','<=':'lte','==':'eq','!=':'neq'}[op];
        // Para números (fechas en ms) el filtro de servidor compara texto: válido mientras tengan igual cantidad de dígitos.
        const srv=typeof v==='number'&&String(Math.trunc(v)).length===13&&srvOp?q2=>q2[srvOp]('data->>'+f,String(Math.trunc(v))):null;
        return query(coll,filter,srv);
      }
    });
  },
  doc(path){const p=path.split('/');return docRef(p[0],p[1])}
};

/* ---------- usuario ---------- */
const user={
  async id(){return session&&session.user.id},
  async isOwner(){return !!member&&member.role==='direccion'},
  async canEdit(){return !!member&&member.role==='direccion'},
  async can(){return true},
  async profiles(ids){
    const {data}=await sb.from('members').select('uid,name').in('uid',ids);
    const o={};(data||[]).forEach(m=>{if(m.uid)o[m.uid]={name:m.name}});return o;
  }
};

/* ---------- archivos ---------- */
const assets={
  async upload(f){
    const safe=f.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.\-]+/g,'_').slice(-80);
    const path=Date.now()+'-'+rid().slice(0,6)+'/'+safe;
    const {error}=await sb.storage.from('files').upload(path,f,{contentType:f.type||'application/octet-stream'});
    if(error)throw err(error);
    return {id:path,sizeBytes:f.size,contentType:f.type};
  }
};
const downloads={
  async save({filename,data,mimeType}){
    const blob=data instanceof Blob?data:new Blob([data],{type:mimeType||(/\.csv$/i.test(filename)?'text/csv;charset=utf-8':'application/octet-stream')});
    const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
  }
};

/* ---------- extras para la app ---------- */
window.BO={
  get member(){return member},
  // Llama a una función de Supabase (Edge Function) con la sesión de quien usa Base.
  async fn(nombre,body){const {data,error}=await sb.functions.invoke(nombre,{body});
    if(error){let m='';try{const j=await error.context.json();m=j&&j.error}catch(e){}throw new Error(m||(/Failed to send|FunctionsFetchError|FunctionsRelayError|404/i.test((error.name||'')+' '+(error.message||''))?'La función '+nombre+' no está instalada en Supabase.':(error.message||'No respondió')))}
    if(data&&data.error)throw new Error(data.error);return data},
  async logout(){await sb.auth.signOut();location.reload()},
  async openFile(id){
    const w=window.open('','_blank');
    const {data,error}=await sb.storage.from('files').createSignedUrl(id,600);
    if(error||!data){if(w)w.close();throw err(error,'No se pudo abrir')}
    if(w)w.location=data.signedUrl;else location.href=data.signedUrl;
  },
  async members(){const {data,error}=await sb.from('members').select('*');if(error)throw err(error);return data||[]},
  async setAccess(row){
    const r=Object.assign({},row,{email:String(row.email||'').trim().toLowerCase()});
    const {error}=await sb.from('members').upsert(r);if(error)throw err(error);
  },
  async importAll(dump,onProgress){
    // dump: {coll: {id: data}}
    const rows=[];Object.keys(dump).forEach(c=>Object.keys(dump[c]).forEach(id=>rows.push({coll:c,id,data:dump[c][id]})));
    for(let i=0;i<rows.length;i+=200){
      const {error}=await sb.from('docs').upsert(rows.slice(i,i+200));if(error)throw err(error);
      onProgress&&onProgress(Math.min(rows.length,i+200),rows.length);
    }
    await reloadAll();return rows.length;
  },
  FIN,
  /* Pauta (módulo nuevo): tablas pauta_* y robot pauta-sync. Ver supabase/pauta/ */
  pauta:{
    // r = período elegido (ver pzRango en el módulo Pauta); editPer = mes cuyas ventas se editan
    async load(r,editPer){
      const meses=[...new Set([...(r.meses||[]),editPer])];
      const rq=[sb.from('pauta_cuentas').select('*').order('cliente'),
        r.periodo?sb.from('pauta_metricas').select('*').eq('periodo',r.periodo):sb.rpc('pauta_rango',{p_desde:r.desde,p_hasta:r.hasta}),
        sb.from('pauta_ventas').select('*').in('periodo',meses),
        sb.from('pauta_anuncios').select('*').order('gasto',{ascending:false}).limit(2000)];
      const x=await Promise.all(rq);
      const e=[x[0],x[2]].find(y=>y.error);if(e)throw err(e.error);
      let met=x[1].data||[],sinRango=false;
      if(x[1].error){if(r.periodo)throw err(x[1].error);sinRango=true;met=[]}
      if(!r.periodo){// suma por campaña -> agrega la fila total de cada cuenta
        const tot={};met=met.map(c=>Object.assign({},c,{nivel:'campana',frecuencia:null,ctr:+c.impresiones?c.clics/c.impresiones*100:null}));
        met.forEach(c=>{const t=tot[c.cuenta_id]||(tot[c.cuenta_id]={cuenta_id:c.cuenta_id,nivel:'cuenta',gasto:0,impresiones:0,clics:0,resultados:0});['gasto','impresiones','clics','resultados'].forEach(k=>t[k]+=+c[k]||0)});
        met=met.concat(Object.values(tot));
        // Alcance, frecuencia y CTR exactos de Meta para este período (consulta en vivo; si falla, quedan los calculados)
        try{const {data}=await sb.functions.invoke('pauta-sync',{body:{rango:{desde:r.desde,hasta:r.hasta}}});
          (data&&data.filas||[]).forEach(f=>{const m0=met.find(x=>x.cuenta_id===f.cuenta_id&&x.nivel===f.nivel&&(f.nivel==='cuenta'||x.item_id===f.item_id));if(m0&&!f.error){if(f.frecuencia!=null)m0.frecuencia=f.frecuencia;if(f.alcance!=null)m0.alcance=f.alcance;if(f.ctr!=null)m0.ctr=f.ctr}})}catch(e){}
      }
      return {cuentas:x[0].data||[],met,ventas:x[2].data||[],ads:x[3].error?[]:(x[3].data||[]),sinRango};
    },
    async saveCuenta(row){
      const {id,...rest}=row;
      const {error}=id?await sb.from('pauta_cuentas').update(rest).eq('id',id):await sb.from('pauta_cuentas').insert(rest);
      if(error)throw err(/duplicate|unique/i.test(error.message||'')?{message:'Esa cuenta ya está conectada'}:error);
    },
    // Resumen liviano para Inicio, avisos y ficha de cliente: cuentas conectadas y alertas de los últimos 7 días
    async resumen(){const [c,a]=await Promise.all([sb.from('pauta_cuentas').select('id,client_id,cliente,red,cuenta_id,objetivo,meta,presupuesto,moneda,activo,ultimo_sync,ultimo_error'),
      sb.from('pauta_alertas').select('*').gte('creado',new Date(Date.now()-7*864e5).toISOString()).order('creado',{ascending:false}).limit(30)]);
      return {cuentas:c.error?[]:(c.data||[]),alertas:a.error?[]:(a.data||[])}},
    async delCuenta(id){const {error}=await sb.from('pauta_cuentas').delete().eq('id',id);if(error)throw err(error)},
    async saveVentas(row){const {error}=await sb.from('pauta_ventas').upsert(Object.assign({},row,{actualizado:new Date().toISOString()}));if(error)throw err(error)},
    // Informe completo de una cuenta (igual que el Administrador de anuncios) + ventas reales cargadas por el cliente
    async informe(cuenta_id,desde,hasta,client_id){
      const {data,error}=await sb.functions.invoke('pauta-sync',{body:{informe:{cuenta_id,desde,hasta}}});
      if(error){let m='';try{const j=await error.context.json();m=j&&j.error}catch(e){}throw new Error(m||error.message||'El robot no respondió')}
      if(data&&data.error)throw new Error(data.error);
      let ventas=null;if(client_id){const v=await sb.from('portal_ventas').select('fecha,ventas,ingresos').eq('client_id',client_id).gte('fecha',desde).lte('fecha',hasta);if(!v.error)ventas=v.data||[]}
      return Object.assign(data,{ventas_portal:ventas})},
    // Ficha de marca del cliente para Collab IA (tabla pauta_fichas, 08_ficha_marca.sql). undefined = falta la tabla.
    async ficha(client_id){const {data,error}=await sb.from('pauta_fichas').select('*').eq('client_id',client_id).maybeSingle();if(error)return /pauta_fichas|does not exist|schema cache/i.test(error.message||'')?undefined:null;return data||null},
    async saveFicha(row){const {error}=await sb.from('pauta_fichas').upsert(Object.assign({},row,{actualizado:new Date().toISOString()}));if(error)throw err(/pauta_fichas|does not exist|schema cache/i.test(error.message||'')?{message:'Falta instalar la ficha de marca en Supabase (08_ficha_marca.sql).'}:error)},
    async reportes(client_id){const {data,error}=await sb.from('pauta_reportes').select('*').eq('client_id',client_id).order('creado',{ascending:false}).limit(12);return error?null:(data||[])},
    async pdfUrl(ruta){const {data,error}=await sb.storage.from('reportes').createSignedUrl(ruta,600);if(error)throw err(error);return data.signedUrl},
    async sync(){const {data,error}=await sb.functions.invoke('pauta-sync',{body:{}});
      if(error){let m='';try{const j=await error.context.json();m=j&&j.error}catch(e){}
        throw new Error(m||(/Failed to send|FunctionsFetchError|FunctionsRelayError|404/i.test((error.name||'')+' '+(error.message||''))?'No se encontró el robot pauta-sync en Supabase (o tiene "Verify JWT" prendido).':(error.message||'El robot de Meta no respondió')))}
      return data}
  },
  /* Portal de clientes: función "portal" (ver supabase/portal/) */
  async portal(accion,body){
    const {data,error}=await sb.functions.invoke('portal',{body:Object.assign({accion},body||{})});
    if(error){let m='';try{const j=await error.context.json();m=j&&j.error}catch(e){}
      const x=new Error(m||error.message||'El portal no respondió');x.code=/not found|404|Failed to send|FunctionsFetchError|FunctionsRelayError/i.test((error.name||'')+' '+(error.message||''))&&!m?'missing':'';throw x}
    return data;
  }
};

window.claude={
  async use(name){
    await ready;
    return {db,user,assets,downloads}[name]||null;
  }
};

/* ---------- arranque ---------- */
(async()=>{
  if(!window.supabase||!CFG.url||!CFG.key){
    document.addEventListener('DOMContentLoaded',()=>showLogin('Falta configurar la conexión con la base.',1));
    return;
  }
  sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'bo-auth'}});
  sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&started){Object.values(subs).flat().forEach(()=>{});location.reload()}});
  const go=async()=>{const s=await sb.auth.getSession();if(s.data.session)await afterAuth();else showLogin()};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
})();
