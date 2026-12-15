/* Base · 12-celular — barra inferior, menú completo y ajustes para iPhone y Android. */
'use strict';
const isPhone=()=>matchMedia('(max-width:760px)').matches;
// Barra de abajo: Inicio, Mis tareas, la sección principal del rol, Avisos y Menú
function mbTabs(){
  const al=allowedViews();const r=curRole();
  const third={direccion:'tareas',ejecutiva:'tareas',pauta:'pauta',audiovisual:'audiovisual',content:'tareas',diseno:'tareas'}[r]||'tareas';
  const L=Object.fromEntries(VIEWS.map(v=>[v[0],v]));
  return ['inicio','mis',third].filter((v,i,a)=>al.includes(v)&&a.indexOf(v)===i).map(v=>L[v]);
}
function mbRender(){
  const el=document.getElementById('tabbar');if(!el)return;
  const p=me();const ow=p?myWork(p.id).filter(w=>w.status!=='cliente'&&w.due&&w.due<TODAY()).length:0;
  const un=(p?myNotifs().filter(n=>!n.read).length:0)+(S.status==='live'?mxUnseen():0);
  const tabs=mbTabs();const inTabs=tabs.some(t=>t[0]===S.view);
  const b=(act,v,ic,lbl,on,badge)=>`<button class="${on?'on':''}" data-act="${act}" ${v?`data-v="${v}"`:''} aria-label="${lbl}">${ic}<span>${lbl}</span>${badge?`<i>${badge}</i>`:''}</button>`;
  el.innerHTML=tabs.map(([k,l,ic])=>b('go',k,I[ic],k==='mis'?'Mis tareas':l,S.view===k&&!S.drawer,k==='mis'&&ow?ow:0)).join('')
    +b('bell','',I.bell,'Avisos',S.drawer&&S.drawer.type==='notifs',un>99?'99+':un)
    +b('mb-menu','',`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,'Menú',!inTabs&&!S.drawer||S.mx.menu,0);
}
function mbMenu(){
  const root=document.getElementById('mx-root');if(!root)return;
  if(!S.mx.menu){if(root.querySelector('.mb-sheet'))root.innerHTML='';return}
  const al=allowedViews();
  const nav=document.getElementById('nav');const cts={};if(nav)nav.querySelectorAll('button[data-v]').forEach(x=>{const c=x.querySelector('.ct');if(c)cts[x.dataset.v]=c.outerHTML});
  root.innerHTML=`<div class="scrim" data-act="mb-close"></div><div class="mb-sheet" role="dialog" aria-label="Menú"><div class="mb-grip"></div>
   <div class="mb-grid">${VIEWS.filter(v=>al.includes(v[0])).map(([k,l,ic])=>`<button class="${S.view===k?'on':''}" data-act="mb-go" data-v="${k}">${I[ic]}<span>${l}</span>${cts[k]||''}</button>`).join('')}</div>
   ${viewAsBox()}
   <div class="mb-foot"><span>${window.BO&&BO.member?esc(BO.member.email):''}</span><span>Tema: ${mxThemeBtn()}</span><button class="btn ghost" data-act="logout">Salir</button></div></div>`;
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act;
  if(a==='mb-menu'){e.stopImmediatePropagation();S.mx.menu=!S.mx.menu;if(S.drawer){Object.keys(pend).forEach(flush);S.drawer=null;S.confirm=null;renderDrawer()}mxOverlay();mbMenu();mbRender();return}
  if(a==='mb-close'){e.stopImmediatePropagation();S.mx.menu=false;mbMenu();mbRender();return}
  if(a==='mb-go'){e.stopImmediatePropagation();S.mx.menu=false;mbMenu();if(el.dataset.v==='clientes')S.mx.cli=null;go(el.dataset.v);window.scrollTo(0,0);return}
  if(S.mx.menu&&(a==='mx-theme'||a==='logout')){setTimeout(()=>{mbMenu()},0)}
  if(a==='go'&&isPhone()){S.drawer=null;setTimeout(()=>window.scrollTo(0,0),0)}
},true);
// Ver como desde el menú del celular
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.viewas&&S.mx.menu){S.mx.menu=false;mbMenu()}},true);
// Barra inferior y menú se dibujan junto con el menú lateral
{const _rn=renderNav;renderNav=function(){_rn();mbRender();if(S.mx.menu)mbMenu()}}
// Cuando llegan datos de la base se dibuja una sola vez por cuadro (antes: una vez por colección)
let mbRaf=0;function renderSoon(){if(mbRaf)return;mbRaf=requestAnimationFrame(()=>{mbRaf=0;render()})}
// Escape cierra el menú
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.mx.menu){S.mx.menu=false;mbMenu();mbRender()}});
// Instalar como app (PWA): guarda los archivos de la página para abrir al instante
if('serviceWorker' in navigator&&location.protocol==='https:'){addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))}
