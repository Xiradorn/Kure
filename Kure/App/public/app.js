(() => {
'use strict';
const $=(q,root=document)=>root.querySelector(q);
const state={renderedPage:null,user:null,page:'dashboard',data:{},lan:null,import:null,sse:null,busy:false,period:null,primary:'#F18C94',confirmedPrimary:'#F18C94',sidebarCollapsed:false,themeMode:'dark',closeBehavior:'quit',filters:{},transactionOffset:0,hero:{mode:'reference',dim:18,x:68,y:46,zoom:100,custom_available:false},demo:{active:false}};
const clientId=globalThis.crypto?.randomUUID?.()||'kure-'+Math.random().toString(36).slice(2);
const pages=[['dashboard','home','Dashboard'],['movements','move','Movimenti'],['categories','bars','Categorie'],['accounts','wallet','Conti'],['budget','target','Budget'],['reports','trend','Report'],['documents','file','Documenti'],['settings','settings','Impostazioni'],['users','settings','Utenti'],['fiscal','receipt','Fisco e F24'],['bills','calendar','Scadenze']];
const themePresets=[['Sakura','#F18C94'],['Giada','#B6EADD'],['Glicine','#C9A7EA'],['Sora','#9CC4F1'],['Ambra','#F2BE81'],['Corallo','#F3A69D'],['Rubino','#CB6576'],['Lavanda','#B6A1DF'],['Oceano','#6FA5CC'],['Petrolio','#66B9BA'],['Matcha','#A7C879'],['Bosco','#7BA994'],['Sabbia','#D6B28B'],['Perla','#D1B7CE']];
/* Static, audited vector from assets/hero-kure.svg. Inline SVG inherits --primary and theme tokens. */
const heroMarkup=()=>"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"kure-hero-svg\" viewBox=\"0 0 1600 440\" preserveAspectRatio=\"xMidYMid slice\" role=\"presentation\" focusable=\"false\" aria-hidden=\"true\">\n <defs>\n  <linearGradient id=\"kure-sky\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop class=\"hero-sky-top\" offset=\"0\" stop-color=\"#181820\"/><stop class=\"hero-sky-bottom\" offset=\"1\" stop-color=\"#2D2630\"/></linearGradient>\n  <radialGradient id=\"kure-halo\"><stop offset=\"0\" class=\"hero-halo-center\" stop-color=\"#F18C94\" stop-opacity=\".39\"/><stop offset=\".52\" class=\"hero-halo-mid\" stop-color=\"#F18C94\" stop-opacity=\".17\"/><stop offset=\"1\" class=\"hero-halo-edge\" stop-color=\"#F18C94\" stop-opacity=\"0\"/></radialGradient>\n  <linearGradient id=\"kure-sun\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop class=\"hero-sun-top\" stop-color=\"#FBB0B4\"/><stop class=\"hero-sun-bottom\" offset=\"1\" stop-color=\"#D16371\"/></linearGradient>\n  <linearGradient id=\"kure-fog\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop class=\"hero-fog-top\" stop-color=\"#B59CA8\" stop-opacity=\"0\"/><stop class=\"hero-fog-bottom\" offset=\"1\" stop-color=\"#B59CA8\" stop-opacity=\".3\"/></linearGradient>\n  <linearGradient id=\"kure-sweep\" x1=\"0\" x2=\"1\"><stop class=\"hero-left-shade\" stop-color=\"#11131C\" stop-opacity=\".98\"/><stop class=\"hero-left-shade\" offset=\".32\" stop-color=\"#11131C\" stop-opacity=\".83\"/><stop class=\"hero-left-shade\" offset=\".60\" stop-color=\"#11131C\" stop-opacity=\".18\"/><stop offset=\"1\" stop-color=\"#11131C\" stop-opacity=\"0\"/></linearGradient>\n  <g id=\"kure-petal-shape\"><path d=\"M0-12C9-12 14-5 11 2C6 12-5 13-10 4C-13-4-8-12 0-12Z\"/></g>\n  <g id=\"kure-sakura-flower\"><path d=\"M0 0C-11-19-8-30 0-28C8-30 11-19 0 0Z\"/><path d=\"M0 0C12-14 25-14 26-5C33 3 18 10 0 0Z\"/><path d=\"M0 0C20 5 22 20 14 24C10 32-3 24 0 0Z\"/><path d=\"M0 0C-7 20-22 27-27 18C-36 12-25 1 0 0Z\"/><path d=\"M0 0C-21-10-25-23-16-26C-11-33-1-21 0 0Z\"/><circle r=\"4\" class=\"hero-flower-core\"/></g>\n </defs>\n <!-- 01 · sky and dynamic light -->\n <path class=\"hero-sky\" fill=\"url(#kure-sky)\" d=\"M0 0h1600v440H0z\"/>\n <ellipse class=\"hero-halo\" fill=\"url(#kure-halo)\" cx=\"1150\" cy=\"160\" rx=\"440\" ry=\"315\"/>\n <circle class=\"hero-sun\" fill=\"url(#kure-sun)\" cx=\"1160\" cy=\"173\" r=\"141\"/>\n <!-- 02 · distant ridges -->\n <path class=\"hero-ridge-far\" fill=\"#34323e\" d=\"M0 309 135 293 225 294 349 270 467 276 560 233 656 241 770 211 881 238 962 203 1042 223 1140 192 1291 245 1438 218 1600 251v189H0Z\"/>\n <path class=\"hero-ridge-mid\" fill=\"#2a2d37\" d=\"M0 345 136 327 248 332 345 312 435 320 556 270 674 285 783 252 912 292 1029 249 1181 266 1319 286 1420 269 1600 303v137H0Z\"/>\n <!-- 03 · Mount Fuji snow and rock separated -->\n <path class=\"hero-fuji-rock\" fill=\"#353644\" d=\"m829 333 333-236 319 248 119 95H714Z\"/>\n <path class=\"hero-fuji-snow\" fill=\"#f1edef\" d=\"m998 212 164-115 161 126-35-7-38 30-32-55-31 17-25-39-30 53-25-14-34 39-19-34-26 19Z\"/>\n <path class=\"hero-fuji-crest\" fill=\"#d7d2dd\" d=\"m1117 156 45-59 51 72-27-18-24 28-16-15-14 24Z\"/>\n <path class=\"hero-fuji-shadow\" fill=\"#515264\" d=\"m1164 168 14 126 91 72-49-100-19-43-18-28Z\"/>\n <!-- 04 · fog, foreground and left text contrast -->\n <ellipse fill=\"url(#kure-fog)\" cx=\"1024\" cy=\"343\" rx=\"710\" ry=\"78\"/>\n <path class=\"hero-ridge-front\" fill=\"#1a1c27\" d=\"M0 365q169-64 302-41 153-54 288-3 132-59 267-21 152-59 294-2 138-32 253-19 91 0 196 33v128H0Z\"/>\n <path class=\"hero-foreground\" fill=\"#161821\" d=\"M0 417q143-33 277-17 151-38 305-2 145-27 289 3 160-20 283-15 181-27 446 0v54H0Z\"/>\n <!-- 05 · cherry branch, blossoms, freely recolorable -->\n <g class=\"hero-branch\" fill=\"none\" stroke=\"#74454e\" stroke-width=\"9\" stroke-linecap=\"round\"><path d=\"M1650-10 1520 57 1396 88 1268 63\"/><path d=\"m1460 74 16-68m-71 83-40 63m142-105-18 80m-225-64-25 59\" stroke-width=\"5\"/></g>\n <g class=\"hero-flower\" fill=\"#F18C94\"><use href=\"#kure-sakura-flower\" transform=\"translate(1523 48) scale(.92)\"/><use href=\"#kure-sakura-flower\" transform=\"translate(1450 77) scale(.78)\"/><use href=\"#kure-sakura-flower\" transform=\"translate(1385 90) scale(.98)\"/><use href=\"#kure-sakura-flower\" transform=\"translate(1329 69) scale(.62)\"/><use href=\"#kure-sakura-flower\" transform=\"translate(1501 125) scale(.57)\"/><use href=\"#kure-sakura-flower\" transform=\"translate(1274 64) scale(.53)\"/><use href=\"#kure-sakura-flower\" transform=\"translate(1463 17) scale(.52)\"/></g>\n <g class=\"hero-petals\" fill=\"#F18C94\"><use class=\"hero-petal hero-petal-a\" href=\"#kure-petal-shape\" transform=\"translate(1122 94) rotate(-38) scale(.65)\"/><use class=\"hero-petal hero-petal-b\" href=\"#kure-petal-shape\" transform=\"translate(1050 185) rotate(28) scale(.52)\"/><use class=\"hero-petal hero-petal-c\" href=\"#kure-petal-shape\" transform=\"translate(960 114) rotate(55) scale(.47)\"/><use class=\"hero-petal hero-petal-d\" href=\"#kure-petal-shape\" transform=\"translate(884 235) rotate(-18) scale(.54)\"/><use class=\"hero-petal hero-petal-e\" href=\"#kure-petal-shape\" transform=\"translate(1285 211) rotate(32) scale(.43)\"/></g>\n <!-- 06 · clarity gradient; text remains legible on both modes -->\n <path class=\"hero-vignette\" fill=\"url(#kure-sweep)\" d=\"M0 0h1600v440H0z\"/>\n</svg>";
const paths={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 move:'<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/>',
 bars:'<path d="M4 20v-6m5 6V9m5 11V4m5 16v-9"/>',
 wallet:'<path d="M3 6h16a2 2 0 0 1 2 2v12H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14v3M16 13h5v5h-5a2.5 2.5 0 0 1 0-5Z"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 trend:'<path d="m3 18 7-7 4 4 7-8m-6 0h6v6"/>',
 file:'<path d="M5 3h9l5 5v13H5zM14 3v5h5M8 12h8M8 16h8"/>',
 settings:'<path d="M10 2h4l1 3 3 1 3-1 2 4-2 2v2l2 2-2 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-2-4 2-2v-2L1 9l2-4 3 1 3-1z"/><circle cx="12" cy="12" r="3.3"/>',
 receipt:'<path d="M5 2h14v20l-4-2-3 2-3-2-4 2zM8 7h8M8 11h8M8 15h5"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 10h18"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
 moon:'<path d="M21 12.7A9 9 0 0 1 11.3 3 9 9 0 1 0 21 12.7Z"/>',
 monitor:'<rect x="2" y="3" width="20" height="15" rx="2"/><path d="M8 22h8m-4-4v4"/>',
 wifi:'<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="20" r="1"/>'
};
const icon=(name,cls='')=>`<svg class="${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.home}</svg>`;
const systemTheme=typeof window!=='undefined'&&typeof window.matchMedia==='function'?window.matchMedia('(prefers-color-scheme: light)'):null;
function applyTheme(mode,persist=true){
  if(!['dark','light','system'].includes(mode))return;
  state.themeMode=mode;
  const light=mode==='light'||(mode==='system'&&systemTheme?.matches);
  document.documentElement.dataset.kureTheme=light?'light':'dark';
  document.documentElement.style.colorScheme=light?'light':'dark';
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=light?'#F6F5F4':'#15171E';
  const themeButton=document.querySelector('#quick-theme-toggle');if(themeButton)themeButton.innerHTML=icon(mode==='system'?'monitor':mode==='light'?'sun':'moon')+'<span>Tema</span>';
  if(persist)try{localStorage.setItem('kure.theme',mode);}catch{}
  document.querySelectorAll('[data-ui-theme]').forEach(el=>{el.classList.toggle('selected',el.dataset.uiTheme===mode);el.setAttribute('aria-pressed',String(el.dataset.uiTheme===mode));});
}
systemTheme?.addEventListener?.('change',()=>{if(state.themeMode==='system')applyTheme('system',false);});
const exportDatasetByPage={dashboard:'reports',movements:'transactions',categories:'categories',accounts:'accounts',budget:'budget',reports:'reports',documents:'invoices',settings:'all',fiscal:'fiscal',bills:'bills'};
async function exportData(dataset,format){
  const q=new URLSearchParams({dataset,format});const response=await fetch('/api/export?'+q.toString(),{credentials:'same-origin'});
  if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(error.error||'Esportazione non riuscita');}
  const blob=await response.blob();const objectUrl=URL.createObjectURL(blob);
  const name='Kure-'+dataset+'-'+isoToday()+'.'+(format==='csv'?'csv':'json');
  const link=document.createElement('a');link.href=objectUrl;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),10000);
}
const themeSwatches=()=>themePresets.map(([label,hex])=>`<button type="button" class="theme-swatch ${state.primary.toUpperCase()===hex.toUpperCase()?'selected':''}" data-theme-color="${hex}" title="${label}" aria-label="Colore ${label}" aria-pressed="${state.primary===hex}"><span aria-hidden="true"></span></button>`).join('');
function applyPrimary(hex,persist=true){
  if(!/^#[A-Fa-f0-9]{6}$/.test(hex))return;
  state.primary=hex.toUpperCase();
  document.documentElement.style.setProperty('--primary',state.primary);
  document.documentElement.style.setProperty('--primary-soft',`color-mix(in srgb, ${state.primary} 15%, transparent)`);
  document.documentElement.style.setProperty('--primary-muted',`color-mix(in srgb, ${state.primary} 34%, #1D1F27)`);
  document.documentElement.style.setProperty('--primary-glow',`color-mix(in srgb, ${state.primary} 23%, transparent)`);
  document.documentElement.style.setProperty('--primary-border',`color-mix(in srgb, ${state.primary} 46%, #35363D)`);
  if(persist)try{localStorage.setItem('kure.primary',state.primary);}catch{}
  document.querySelectorAll('[data-theme-color]').forEach(el=>{el.classList.toggle('selected',el.dataset.themeColor.toUpperCase()===state.primary);el.setAttribute('aria-pressed',String(el.dataset.themeColor.toUpperCase()===state.primary));});
  document.querySelectorAll('[data-theme-custom]').forEach(el=>el.value=state.primary);
  document.querySelectorAll('.quick-custom').forEach(el=>el.classList.toggle('selected',!themePresets.some(([,c])=>c.toUpperCase()===state.primary)));
}
async function savePrimary(hex){
  if(state.user?.role!=='owner')return toast('Solo il proprietario può modificare il tema globale.',true);
  const previous=state.confirmedPrimary;applyPrimary(hex);
  try{const result=await api('/api/appearance',{method:'POST',body:{primary:hex}});applyPrimary(result.primary);state.confirmedPrimary=state.primary;toast('Colore principale aggiornato in tutta Kure');}
  catch(err){applyPrimary(previous);toast(errorText(err),true);}
}
const money=cents=>(Number(cents||0)/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const numeric=cents=>(Number(cents||0)/100).toFixed(2);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateIT=s=>s?new Date(s+'T12:00:00').toLocaleDateString('it-IT'):'—';
const isoToday=()=>new Date().toLocaleDateString('sv-SE');
const formRows=fields=>fields.map(f=>field(...f)).join('');
function field(label,name,type='text',value='',options=''){
  const c=type==='select'?`<select name="${safe(name)}" required>${options}</select>`
  :type==='textarea'?`<textarea name="${safe(name)}" rows="2">${safe(value)}</textarea>`
  :`<input type="${safe(type)}" name="${safe(name)}" value="${safe(value)}" ${type==='number'?'step="0.01"':''} ${type==='password'?'minlength="12"':''} ${['due_date','confirmed','f24_code','transaction_id'].includes(name)?'':'required'}>`;
  return `<div class="field"><label>${safe(label)}</label>${c}</div>`;
}
const option=(value,label,selected=false)=>`<option value="${safe(value)}" ${selected?'selected':''}>${safe(label)}</option>`;
const actions=(items)=>items.map(x=>`<button class="btn ${x.primary?'primary':''}" data-action="${x.key}">${x.label}</button>`).join('');
const errorText=e=>e?.message||'Si è verificato un errore';
function toast(msg,error=false){document.querySelector('.toast')?.remove();const el=document.createElement('div');el.className='toast'+(error?' err':'');el.textContent=msg;document.body.append(el);setTimeout(()=>el.remove(),4700);}
async function api(url,{method='GET',body}={}){
  const headers={...(body!==undefined?{'Content-Type':'application/json'}:{}),...(method!=='GET'?{'X-Kure-Client':clientId}:{})};
  const res=await fetch(url,{method,headers,body:body!==undefined?JSON.stringify(body):undefined,credentials:'same-origin'});
  const data=await res.json().catch(()=>({}));
  if(!res.ok){if(res.status===401&&state.user){state.user=null;state.sse?.close();authView(false);}throw new Error(data.error||`Errore HTTP ${res.status}`);}
  return data;
}
function modal(title,html,callback,{submit='Salva'}={}){
  const back=document.createElement('div');back.className='modalback';
  back.innerHTML=`<div class="modal" role="dialog" aria-modal="true"><div class="modalhead"><h2>${safe(title)}</h2><button class="textbtn" type="button" data-close>×</button></div>
    <form class="modalbody"><div class="formcontent">${html}</div><div class="modalfoot"><button class="btn" type="button" data-close>Annulla</button><button class="btn primary" type="submit">${safe(submit)}</button></div></form></div>`;
  document.body.append(back);back.addEventListener('click',e=>{if(e.target===back||e.target.closest('[data-close]'))back.remove();});
  $('form',back).addEventListener('submit',async e=>{e.preventDefault();const btn=$('button[type="submit"]',back);btn.disabled=true;
    try{await callback(Object.fromEntries(new FormData(e.target)),back);back.remove();await load();}
    catch(err){toast(errorText(err),true);btn.disabled=false;}});
  back.addEventListener('keydown',e=>{if(e.key==='Escape')back.remove();});
  $('input,select',back)?.focus();
  return back;
}
function pill(status){return status==='paid'?'<span class="pill">Pagata</span>':status==='partial'?'<span class="pill amber">Parziale</span>':status==='review'?'<span class="pill amber">Da verificare</span>':'<span class="pill neutral">Aperta</span>';}
function empty(message){return `<div class="empty">${safe(message)}</div>`;}
function table(headers,rows){return `<div class="tablewrap"><table><thead><tr>${headers.map(h=>`<th>${safe(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${headers.length}">${empty('Nessun elemento. Puoi aggiungerne uno con il pulsante in alto.')}</td></tr>`}</tbody></table></div>`;}
function footerNote(){return '<p class="hint">I calcoli fiscali sono indicativi e non sostituiscono dichiarazioni, F24 e verifiche del commercialista.</p>';}
function root(){return $('#app');}
async function init(){try{const cached=localStorage.getItem('kure.primary');if(cached)applyPrimary(cached,false);state.sidebarCollapsed=localStorage.getItem('kure.sidebar.collapsed')==='1';applyTheme(localStorage.getItem('kure.theme')||'system',false);}catch{} try{const b=await api('/api/bootstrap');if(!b.configured)return authView(true);
  try{const r=await api('/api/me');state.user=r.user;await load();connectEvents();}
  catch{authView(false);}}
  catch(e){root().innerHTML=`<div class="authpage"><div class="authcard"><h1>Errore di avvio</h1><p>${safe(errorText(e))}</p></div></div>`;}}
function authView(setup){
  root().innerHTML=`<div class="authpage"><div class="authcard">
    <div class="logo kure-brand"><span class="torii-mark" role="img" aria-label="Torii"></span><div class="brand-wordmark"><b>Kure</b><small>PERSONAL FINANCE <span class="brand-kanji" lang="ja">家計簿</span></small></div></div>
    <h1>${setup?'Prima configurazione':'Bentornato'}</h1>
    <p class="hint">${setup?'Crea l’account proprietario. I dati saranno salvati esclusivamente sul PC host.':'Accedi per visualizzare e modificare i tuoi dati finanziari.'}</p>
    <form id="auth-form">${field('Nome utente','username')}${field('Password (minimo 12 caratteri)','password','password')}
      <button class="btn primary" type="submit">${setup?'Crea il proprietario':'Accedi'}</button></form>
    <p class="hint">${setup?'Il server LAN resta spento fino alla tua attivazione.':'Nessuna connessione al cloud richiesta.'}</p>
  </div></div>`;
  $('#auth-form').addEventListener('submit',async e=>{e.preventDefault();const btn=$('button[type="submit"]',e.target);btn.disabled=true;
    const b=Object.fromEntries(new FormData(e.target));try{
      if(setup)await api('/api/setup',{method:'POST',body:b});
      const r=await api('/api/login',{method:'POST',body:b});state.user=r.user;await load();connectEvents();
    }catch(err){toast(errorText(err),true);btn.disabled=false;}});
}
function connectEvents(){state.sse?.close();const s=new EventSource('/api/events');state.sse=s;
  let pending=false;s.onmessage=event=>{
    let data;try{data=JSON.parse(event.data);}catch{return;}
    // A mutation is already reflected in the initiating client: never redraw for its own SSE echo.
    if(data.origin===clientId||pending||document.querySelector('.modalback'))return;pending=true;
    setTimeout(()=>{pending=false;if(state.user)load().catch(()=>{});},450);};
}
function shell(){
  const active=pages.find(p=>p[0]===state.page)||pages[0];
  const subtitles={dashboard:'Ecco la panoramica delle tue finanze.',movements:'Ogni operazione, in un unico spazio.',categories:'Scopri dove si distribuiscono le tue spese.',accounts:'I saldi dei tuoi conti e i trasferimenti.',budget:'Il tuo equilibrio tra spese e risparmio.',reports:'Tendenze e indicatori, basati sui tuoi movimenti.',documents:'Fatture e documenti organizzati.',bills:'Pagamenti, impegni e date da ricordare.',fiscal:'Acconti, imposte, F24 e versamenti.',settings:'Personalizza Kure e proteggi i tuoi dati.',users:'Gestisci gli accessi a Kure.'};
  const quick={dashboard:{label:'+ Nuova operazione',action:'add-income'},movements:{label:'+ Nuova operazione',action:'add-income'},accounts:{label:'+ Nuovo conto',action:'add-account'},documents:{label:'+ Importa fatture',action:'import-invoices'},bills:{label:'+ Nuova scadenza',action:'add-bill'},budget:{label:'Modifica piano',action:'edit-budget'},fiscal:{label:'+ Scadenza F24',action:'add-tax-obligation'}};
  const q=state.user.role==='viewer'||(state.page==='fiscal'&&state.user.role!=='owner')?null:(quick[state.page]||null);
  const button=q?`<button class="btn primary" data-action="${q.action}">${q.label}</button>`:'';
  const cur=state.period||isoToday().slice(0,7);
  const monthItems=Array.from({length:24},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);const v=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return {v,label:d.toLocaleDateString('it-IT',{month:'long',year:'numeric'})};});
  const periodLabel=new Date(cur+'-01T12:00:00').toLocaleDateString('it-IT',{month:'long',year:'numeric'});
  const today=new Date().toLocaleDateString('it-IT',{day:'2-digit',month:'short',year:'numeric'});
  const primaryNav=pages.filter(p=>!['settings','users','fiscal','bills'].includes(p[0])),extraNav=pages.filter(p=>['settings','fiscal','bills'].includes(p[0])||(p[0]==='users'&&state.user.role==='owner')); 
  const navigation=arr=>arr.map(p=>`<button type="button" title="${safe(p[2])}" class="navbutton ${p[0]===state.page?'active':''}" data-page="${p[0]}" ${p[0]===state.page?'aria-current="page"':''}>${icon(p[1],'nav-icon')}<span>${safe(p[2])}</span></button>`).join('');
  root().innerHTML=`<div class="layout ${state.sidebarCollapsed?'sidebar-collapsed':''}"><aside class="sidebar">
    <div class="logo kure-brand"><span class="torii-mark" aria-hidden="true"></span><div class="brand-wordmark"><b>Kure</b><small>PERSONAL FINANCE <span class="brand-kanji" lang="ja">家計簿</span></small></div></div>
    <nav aria-label="Navigazione principale">${navigation(primaryNav)}<div class="nav-divider"></div>${navigation(extraNav)}</nav>
    <div class="sidebar-space"></div>
    <div class="nav-bottom"><span class="server-caption">${state.lan?.active?'LAN ATTIVA':'SERVER LOCALE'}</span><strong>${safe(state.user.username)}</strong><span>${safe({owner:'Proprietario',editor:'Collaboratore',viewer:'Sola lettura'}[state.user.role])}</span>
      <button class="btn ghost" data-action="logout">Esci →</button></div>
    <button type="button" class="sidebar-toggle" id="sidebar-toggle" aria-label="${state.sidebarCollapsed?'Espandi barra laterale':'Comprimi barra laterale'}" title="${state.sidebarCollapsed?'Espandi barra laterale':'Comprimi barra laterale'}">${state.sidebarCollapsed?'»':'«'}</button></aside>
    <main class="content"><header style="--hero-dim:${Number(state.hero.dim??18)/100};--hero-x:${Number(state.hero.x??68)}%;--hero-y:${Number(state.hero.y??46)}%;--hero-zoom:${Number(state.hero.zoom??100)/100}" class="topbar ${state.page==='dashboard'?'is-dashboard':''}"><div class="hero-art hero-${safe(state.hero.mode)}" aria-hidden="true">${state.hero.mode==='vector'?heroMarkup():`<img class="kure-hero-image" src="${state.hero.mode==='custom'?customHeroSrc():'/assets/hero-japan.webp'}" alt="">`}</div>
      <div class="topbar-row"><span class="eyebrow">KURE  /  ${safe(active[2]).toUpperCase()}</span>
       <div class="kure-top-actions">
       ${state.user.role==='owner'?`<div class="toolbar-menu"><button type="button" id="quick-lan-toggle" class="toolbar-trigger ${state.lan?.active?'is-live':''}" aria-expanded="false" aria-controls="quick-lan-panel">${icon('wifi')}<span>LAN ${state.lan?.active?'ON':'OFF'}</span></button>
         <div class="toolbar-popover lan-popover" id="quick-lan-panel" hidden><strong>Connessione LAN</strong><p class="hint">Accesso HTTPS solo sulla rete locale.</p>
         ${state.lan?.active?`<p class="code">${safe(state.lan.urls?.[0]||'')}</p><button type="button" class="btn" data-copy-lan> Copia indirizzo</button>`:`<label class="field">Interfaccia<select id="lan-host">${(state.lan?.ips||[]).map(ip=>option(ip,ip)).join('')||option('','Nessuna IPv4 disponibile')}</select></label><label class="field">Porta<input id="lan-port" type="number" min="1024" max="65535" value="${Number(state.lan?.port||8787)}"></label>`}
         <button class="btn ${state.lan?.active?'danger':'primary'}" type="button" data-action="${state.lan?.active?'stop-lan':'start-lan'}">${state.lan?.active?'Ferma LAN':'Avvia LAN'}</button></div></div>`:''}
       <div class="toolbar-menu"><button type="button" id="quick-theme-toggle" class="toolbar-trigger" aria-expanded="false" aria-controls="quick-theme-panel" aria-label="Cambia tema e colore">${icon(state.themeMode==='system'?'monitor':state.themeMode==='light'?'sun':'moon')}<span>Tema</span></button>
         <div class="toolbar-popover theme-popover" id="quick-theme-panel" hidden><strong>Aspetto</strong><div class="quick-theme-modes" role="group" aria-label="Tema visualizzazione">${[['light','sun','Chiaro'],['dark','moon','Scuro'],['system','monitor','Sistema']].map(([v,i,label])=>`<button type="button" data-ui-theme="${v}" aria-label="${label}" title="${label}" class="quick-mode ${state.themeMode===v?'selected':''}">${icon(i)}</button>`).join('')}</div>
         <p class="hint">Colore principale</p><div class="quick-colors">${themeSwatches()}<label class="quick-custom" title="Personalizza colore" aria-label="Personalizza colore"><span aria-hidden="true">+</span><input type="color" data-theme-custom aria-label="Seleziona un colore personalizzato" value="${state.primary}"></label></div></div></div>
       <span class="topbar-date">${today}</span></div></div>
      <div class="topbar-main"><div><h1>${state.page==='dashboard'?'Buongiorno!':safe(active[2])}</h1><p class="topbar-subtitle">${safe(subtitles[state.page])}</p></div>
      <div class="hero-actions">${state.page==='dashboard'?`<div class="period-control"><button class="period-picker" id="period-trigger" aria-expanded="false" aria-haspopup="listbox" aria-controls="period-months" type="button">${icon('calendar')}<span>${safe(periodLabel)}</span><span class="period-chevron">⌄</span></button><div class="month-popover" id="period-months" role="listbox" aria-label="Seleziona mese" hidden>${monthItems.map(m=>`<button type="button" role="option" class="month-option ${cur===m.v?'selected':''}" aria-selected="${cur===m.v}" data-period="${m.v}">${safe(m.label)}</button>`).join('')}</div></div>`:button}</div></div></header>
    <div class="export-toolbar" role="group" aria-label="Esportazione dei dati"><span>ESPORTA</span><button type="button" class="export-button" data-export="csv">CSV</button><button type="button" class="export-button" data-export="json">JSON</button><button type="button" class="export-button" data-export="pdf">Stampa / PDF</button></div>
    <div id="page"></div></main></div>`;
  document.querySelectorAll('[data-page]').forEach(el=>el.addEventListener('click',()=>{state.page=el.dataset.page;load().catch(e=>toast(errorText(e),true));}));
  $('#sidebar-toggle').onclick=()=>{state.sidebarCollapsed=!state.sidebarCollapsed;const layout=$('.layout');layout.classList.toggle('sidebar-collapsed',state.sidebarCollapsed);const button=$('#sidebar-toggle');button.textContent=state.sidebarCollapsed?'»':'«';button.setAttribute('aria-label',state.sidebarCollapsed?'Espandi barra laterale':'Comprimi barra laterale');button.title=button.getAttribute('aria-label');try{localStorage.setItem('kure.sidebar.collapsed',state.sidebarCollapsed?'1':'0');}catch{}};
  $('[data-action="logout"]').onclick=async()=>{await api('/api/logout',{method:'POST',body:{}});state.user=null;state.sse?.close();authView(false);};
}

let loadQueue=Promise.resolve();
function load(){const next=loadQueue.catch(()=>{}).then(loadCurrent);loadQueue=next;return next;}
async function loadCurrent(){
  if(!state.user)return;
  try{
    const page=state.page;
    const [appearance,hero]=await Promise.all([api('/api/appearance'),api('/api/hero')]);applyPrimary(appearance.primary,false);state.confirmedPrimary=state.primary;state.hero=hero;
    if(page==='dashboard'){[state.data.dashboard,state.data.transactions]=await Promise.all([api('/api/dashboard?period='+encodeURIComponent(state.period||isoToday().slice(0,7))),api('/api/transactions')]);}
    if(['movements','categories','accounts','reports'].includes(page)){
      const f=state.filters||{},query=new URLSearchParams();
      if(page==='movements'){
        for(const k of ['from','to','account_id','kind','category','q'])if(f[k])query.set(k,f[k]);
        query.set('limit','100');query.set('offset',String(state.transactionOffset));
      }
      [state.data.accounts,state.data.transactions,state.data.dashboard]=await Promise.all([api('/api/accounts'),api('/api/transactions'+(page==='movements'?'?'+query.toString():'')),api('/api/dashboard')]);
      if(page==='movements')state.data.invoices=await api('/api/invoices');
      if(['categories','reports'].includes(page))state.data.summary=await api('/api/reports/summary');
    }
    if(page==='documents')state.data.invoices=await api('/api/invoices');
    if(page==='bills')state.data.bills=await api('/api/bills');
    if(page==='budget'){
      [state.data.budget,state.data.reserves,state.data.dashboard]=await Promise.all([api('/api/settings/budget'),api('/api/reserves'),api('/api/dashboard')]);
    }
    if(page==='fiscal'){
      const year=String(state.fiscalYear||new Date().getFullYear());
      [state.data.fiscal,state.data.taxLedger]=await Promise.all([api('/api/fiscal?year='+year),api('/api/fiscal/obligations?year='+year)]);
    }
    if(state.user.role==='owner')state.lan=await api('/api/lan');
    if(page==='users'){if(state.user.role!=='owner'){state.page='dashboard';return load();}state.data.users=await api('/api/users');}
    if(page==='settings'){
      state.closeBehavior=(await api('/api/desktop-preferences')).closeBehavior;
      // LAN status is retrieved for all owner pages to populate the topbar.
      state.data.users=state.user.role==='owner'?await api('/api/users'):[];
      state.data.audit=state.user.role==='owner'?await api('/api/audit'):[];
      state.data.vault=state.user.role==='owner'?await api('/api/vault/status'):null;
    }
    if(state.page!==page||!state.user)return;
    const samePage=state.renderedPage===page;
    const previousScroll=samePage?window.scrollY:0;
    globalThis.kureShellEvents?.abort();globalThis.kureShellEvents=new AbortController();
    shell();
    const content={dashboard:dashboardPage,movements:accountsPage,categories:categoriesPage,accounts:accountsOverviewPage,budget:savingsPage,reports:reportsPage,documents:invoicesPage,bills:billsPage,fiscal:fiscalPage,settings:settingsPage,users:usersPage}[page];
    $('#page').innerHTML=content();
    if(!samePage)$('#page').classList.add('page-enter');
    wire(page);state.renderedPage=page;
    if(samePage)window.scrollTo(0,previousScroll);else window.scrollTo(0,0);
  }catch(e){toast(errorText(e),true);throw e;}
}
function dashboardPage(){
  const d=state.data.dashboard,s=d.settings,period=state.period||isoToday().slice(0,7);
  const now=isoToday().slice(0,7),row=d.monthly.find(x=>x.month===period);
  const income=d.income_cents,expenses=d.expenses_cents;
  const balance=income-expenses;
  const ts=(state.data.transactions||[]).filter(x=>x.occurred_on.startsWith(period)&&x.kind!=='transfer');
  const recent=(state.data.transactions||[]).filter(x=>x.kind!=='transfer').slice(0,4);
  const categories=compactCategories(d.categories||[]);
  const upcoming=d.upcoming||[];
  return `<div class="kpi-grid">
    ${kpi('Entrate',money(income),'+', 'wallet','kpi-income','Incassi nel periodo selezionato')}
    ${kpi('Uscite',money(expenses),'−','move','kpi-expense','Spese registrate nel periodo')}
    ${kpi('Saldo del periodo',money(balance),'=','target','kpi-balance','Entrate meno uscite')}
  </div>
  <div class="dashboard-main section">
    <div class="card chart-card"><div class="sectionhead"><h2>Andamento mensile</h2><span class="chart-period">Ultimi 6 mesi</span></div>${chartMonthly(d.monthly,period)}</div>
    <div class="card donut-card"><h2>Uscite per categoria</h2>${donutMarkup(categories,expenses)}</div>
  </div>
  <div class="dashboard-bottom section">
    <div class="card movement-card"><div class="sectionhead"><h2>Ultimi movimenti</h2><button class="btn ghost" data-link="movements">Vedi tutti →</button></div>
      ${recent.length?`<div class="recent-list">${recent.map(x=>`<div class="recent-item"><span class="recent-ico">${icon(x.amount_cents>=0?'wallet':'move')}</span><span class="recent-description"><b>${safe(x.description)}</b><small>${safe(x.category)} · ${dateIT(x.occurred_on)}</small></span><b class="recent-value ${x.amount_cents>=0?'positive':'negative'}">${x.amount_cents>0?'+ ':''}${money(x.amount_cents)}</b></div>`).join('')}</div>`:empty('Nessun movimento registrato. Usa «Nuova operazione» per iniziare.')}
    </div>
    <div class="card budget-card"><div class="sectionhead"><h2>Budget e risparmio</h2><button class="btn ghost" data-link="budget">Vedi dettagli →</button></div>
      ${budgetLine('Fondo emergenza',s.emergency_current_cents,s.emergency_goal_cents,'target')}
      ${budgetLine('Fondo fiscale',s.plan_fiscal_cents,s.plan_income_cents,'receipt')}
      ${budgetLine('Risparmio mensile',s.plan_saving_cents,s.plan_income_cents,'wallet')}
      <div class="budget-shortcut">Disponibilità sui conti <strong>${money(d.available_cents)}</strong></div>
    </div>
  </div>
  ${upcoming.length?`<div class="card upcoming-strip section"><b>Prossima scadenza</b><span>${safe(upcoming[0].title)} · ${dateIT(upcoming[0].due_date)}</span><b>${money(upcoming[0].amount_cents)}</b><button class="btn ghost" data-link="bills">Dettagli →</button></div>`:''}
  <p class="dashboard-footer">Dati reali registrati in Kure. I valori fiscali stimati non costituiscono una dichiarazione.</p>`;
}
function kpi(label,value,sign,ico,cls,foot){return `<article class="card kpi ${cls}"><div class="kpi-symbol">${icon(ico)}</div><div class="kpi-data"><div class="kpi-label">${safe(label)}</div><div class="kpi-value">${safe(value)}</div><div class="kpi-foot">${safe(foot)}</div></div></article>`;}
function budgetLine(label,current,target,ico){const ratio=target>0?Math.min(100,Math.max(0,100*current/target)):0;
  return `<div class="budget-line"><span class="budget-icon">${icon(ico)}</span><div class="budget-info"><b>${safe(label)}</b><small>${money(current)} / ${money(target)}</small><div class="progress"><span style="width:${ratio.toFixed(1)}%"></span></div></div><strong class="budget-percent">${Math.round(ratio)}%</strong></div>`;}
function compactCategories(sorted){const top=sorted.slice(0,5);if(sorted.length>5)top.push({label:'Altre',value:sorted.slice(5).reduce((sum,x)=>sum+x.value,0)});return top;}
function categorySummary(transactions){const grouped=new Map();for(const t of transactions){if(t.kind!=='expense'||t.amount_cents>=0)continue;const category=t.category||'Altro';grouped.set(category,(grouped.get(category)||0)+Math.abs(t.amount_cents));}
  const sorted=[...grouped.entries()].sort((a,b)=>b[1]-a[1]);const top=sorted.slice(0,5).map(([label,value])=>({label,value}));if(sorted.length>5)top.push({label:'Altre',value:sorted.slice(5).reduce((sum,x)=>sum+x[1],0)});return top;}
function donutMarkup(categories,totalCents){const total=categories.reduce((s,x)=>s+x.value,0),tones=['var(--primary)','color-mix(in srgb,var(--primary) 78%, #dcdce5)','color-mix(in srgb,var(--primary) 60%, #acacbe)','color-mix(in srgb,var(--primary) 43%, #8d8f9b)','color-mix(in srgb,var(--primary) 26%, #656876)','#777A85'];
  let pct=0;const stops=categories.map((x,i)=>{const from=pct;pct+=x.value/Math.max(1,total)*100;return `${tones[i]} ${from.toFixed(3)}% ${pct.toFixed(3)}%`;});
  return `<div class="donut-content"><div class="donut" style="background:${total?`conic-gradient(${stops.join(',')})`:'conic-gradient(#3B3D46 0 100%)'}"><div class="donut-inner"><strong>${money(totalCents)}</strong><small>Totale uscite</small></div></div><div class="donut-legend">${categories.length?categories.map((c,i)=>`<div class="legend-row"><span class="legend-dot" style="background:${tones[i]}"></span><span>${safe(c.label)}</span><b>${Math.round(100*c.value/total)}%</b></div>`).join(''):'<p class="hint">Nessuna uscita nel mese selezionato.</p>'}</div></div>`;
}
function metric(label,value,foot,style=''){return `<div class="card metric"><div class="label">${safe(label)}</div><div class="value ${style}">${safe(value)}</div><div class="foot">${safe(foot)}</div></div>`;}
function chartMonthly(rows,period=isoToday().slice(0,7)){
  const end=new Date(`${period}-01T12:00:00`);
  const months=Array.from({length:6},(_,i)=>{const d=new Date(end);d.setMonth(d.getMonth()-(5-i));return d.toISOString().slice(0,7)});
  const arr=months.map(m=>rows.find(r=>r.month===m)||{month:m,income:0,expense:0});
  const max=Math.max(100, ...arr.flatMap(x=>[Number(x.income||0),Number(x.expense||0)]));
  const maxValue=(Math.ceil(max/100000)*1000)||1000;
  const bars=arr.map((x,i)=>{const base=220,span=171,cx=88+i*83;
    const h1=Math.max(0,span*Number(x.income||0)/max),h2=Math.max(0,span*Number(x.expense||0)/max);
    return `<rect class="chart-income" x="${cx}" y="${base-h1}" width="22" height="${h1}" rx="3"/><rect class="chart-expense" x="${cx+25}" y="${base-h2}" width="22" height="${h2}" rx="3"/>
      <text x="${cx+23}" y="247" text-anchor="middle">${new Date(x.month+'-01T12:00:00').toLocaleDateString('it-IT',{month:'short'}).replace('.','')}</text>`;}).join('');
  const grid=[0,1,2,3,4].map(i=>{const y=220-43*i;return `<line x1="57" y1="${y}" x2="617" y2="${y}" class="chart-gridline"/><text x="47" y="${y+3}" text-anchor="end">${Math.round(maxValue*i/4).toLocaleString('it-IT')} €</text>`;}).join('');
  return `<div class="chart"><svg viewBox="0 0 635 258" role="img" aria-label="Andamento entrate e uscite dei sei mesi">${grid}${bars}</svg></div><div class="chart-legend"><span><i class="legend-income"></i>Entrate</span><span><i class="legend-expense"></i>Uscite</span></div>`;
}
function budgetBars(s){
  const total=Number(s.plan_income_cents||1);
  const lines=[['Fisco e previdenza',s.plan_fiscal_cents,'#ffffff'],['Spese personali',s.plan_living_cents,'#999999'],['Risparmio',s.plan_saving_cents,'#666666']];
  return lines.map(([label,value,color])=>`<div style="margin:18px 0"><div class="flexbetween small"><span class="muted">${label}</span><b>${money(value)}</b></div>
    <div class="progress" style="margin-top:8px"><span style="width:${Math.min(100,100*value/total)}%;background:${color}"></span></div></div>`).join('');
}
function accountTile(a,viewer){return `<div class="card metric account-tile"><div class="label">${safe(a.name)} · ${safe(a.type)} ${a.archived?'· ARCHIVIATO':''}</div>
  <div class="value">${a.track_balance?money(a.balance_cents):'<span class="muted">Non contabilizzato</span>'}</div>
  <div class="foot">${a.track_balance?'Saldo iniziale: '+money(a.opening_cents):'Non incluso nei saldi'} · ${a.movements_count} movimenti</div>
  ${viewer?'':`<div class="actions account-actions"><button class="btn ghost" data-edit-account="${safe(a.id)}">Modifica</button><button class="btn ghost" data-archive-account="${safe(a.id)}">${a.archived?'Riattiva':'Archivia'}</button><button class="btn danger" data-delete-account="${safe(a.id)}">Elimina</button></div>`}</div>`;}
function filtersToolbar(){const f=state.filters,acc=state.data.accounts||[],cats=[...new Set((state.data.transactions||[]).map(t=>t.category).filter(Boolean))].sort();
  return `<form id="transactions-filter" class="transactions-filter"><div class="filter-grid">
    <label>Cerca<input type="search" name="q" value="${safe(f.q||'')}" placeholder="Descrizione, conto, categoria"></label>
    <label>Da<input type="date" name="from" value="${safe(f.from||'')}"></label>
    <label>A<input type="date" name="to" value="${safe(f.to||'')}"></label>
    <label>Conto<select name="account_id">${option('','Tutti i conti',!f.account_id)}${acc.map(a=>option(a.id,a.name,f.account_id===a.id)).join('')}</select></label>
    <label>Tipo<select name="kind">${option('','Tutti',!f.kind)}${[['income','Entrate'],['expense','Uscite'],['transfer','Giroconti']].map(([k,v])=>option(k,v,k===f.kind)).join('')}</select></label>
    <label>Categoria<input name="category" value="${safe(f.category||'')}" placeholder="Tutte le categorie" list="category-suggestions"><datalist id="category-suggestions">${cats.map(c=>`<option value="${safe(c)}">`).join('')}</datalist></label>
  </div><div class="actions"><button class="btn primary" type="submit">Applica filtri</button><button class="btn ghost" type="button" id="reset-transaction-filters">Azzera</button></div></form>`;
}
function accountsPage(){const a=state.data.accounts,t=state.data.transactions,viewer=state.user.role==='viewer';
  return `<section class="account-commandbar"><div class="account-commandbar-heading"><strong>Operazioni rapide</strong><p>Registra un movimento o gestisci i conti.</p></div>
    ${viewer?'':`<div class="account-commandbar-buttons"><button class="btn primary" data-action="add-account">+ Nuovo conto</button><button class="btn" data-action="add-income">+ Entrata</button><button class="btn" data-action="add-expense">− Uscita</button><button class="btn" data-action="add-transfer">⇄ Giroconto</button></div>`}</section>
  <div class="grid three">${a.map(x=>accountTile(x,viewer)).join('')||empty('Non ci sono conti')}</div>
  <div class="section"><div class="sectionhead"><h2>Movimenti registrati</h2><span class="notch">${t.length} risultati nella pagina</span></div>
  ${filtersToolbar()}
  ${table(['Data','Descrizione','Conto','Categoria','Importo','Azioni'],t.map(x=>`<tr><td>${dateIT(x.occurred_on)}</td><td><b>${safe(x.description)}</b>${x.invoice_number?`<div class="sub">Fattura ${safe(x.invoice_number)}</div>`:''}</td>
    <td>${safe(x.account_name)}</td><td>${safe(x.category)}</td><td class="num ${x.amount_cents>=0?'accent':'bad'}"><b>${x.amount_cents>0?'+':''}${money(x.amount_cents)}</b></td>
    <td>${viewer?'':`<div class="actions compact"><button class="btn ghost" data-edit-transaction="${safe(x.id)}" ${x.transfer_group?'disabled title="Elimina e ricrea un giroconto"':''}>Modifica</button><button class="btn ghost" data-delete-transaction="${safe(x.id)}">Elimina</button></div>`}</td></tr>`))}
  <div class="actions pager"><button class="btn ghost" data-page-transactions="prev" ${state.transactionOffset===0?'disabled':''}>← Precedenti</button><span class="hint">Pagina ${1+Math.floor(state.transactionOffset/100)}</span><button class="btn ghost" data-page-transactions="next" ${t.length<100?'disabled':''}>Successivi →</button></div></div>`;
}
function accountsOverviewPage(){const accounts=state.data.accounts||[],transactions=state.data.transactions||[],viewer=state.user.role==='viewer';
 return `<div class="sectionhead"><p class="hint">I conti archiviano il passato senza perdere la storia contabile.</p>${viewer?'':actions([{key:'add-account',label:'+ Nuovo conto'}])}</div>
   <div class="grid three section">${accounts.map(a=>accountTile(a,viewer)).join('')||empty('Aggiungi il tuo primo conto per iniziare.')}</div>
   <div class="card section"><div class="sectionhead"><h2>Movimenti recenti</h2><button class="btn ghost" data-link="movements">Vedi tutti →</button></div>${table(['Data','Descrizione','Conto','Importo'],transactions.slice(0,8).map(x=>`<tr><td>${dateIT(x.occurred_on)}</td><td>${safe(x.description)}</td><td>${safe(x.account_name)}</td><td class="num">${money(x.amount_cents)}</td></tr>`))}</div>`;}
function categoriesPage(){const categories=compactCategories(state.data.summary.categories);
 const total=categories.reduce((v,c)=>v+c.value,0);
 return `<div class="sectionhead"><p class="hint">Analisi di tutte le spese registrate, esclusi i giroconti.</p></div>
 <div class="grid two section"><div class="card donut-card"><h2>Ripartizione delle uscite</h2>${donutMarkup(categories,total)}</div><div class="card"><h2>Spese per categoria</h2>${categories.length?categories.map(c=>`<div class="category-line"><div class="flexbetween"><b>${safe(c.label)}</b><b>${money(c.value)}</b></div><div class="progress"><span style="width:${(c.value/total*100).toFixed(1)}%"></span></div></div>`).join(''):empty('Registra un’uscita per vedere il riepilogo.')}</div></div>`;}
function reportsPage(){const d=state.data.dashboard||{monthly:[]},transactions=state.data.transactions||[],year=new Date().getFullYear();
 const summary=state.data.summary;const incomes=summary.income,expenses=summary.expense;
 return `<div class="grid three">${metric('Entrate anno '+year,money(incomes),'Somma dei movimenti registrati','accent')}
 ${metric('Uscite anno '+year,money(expenses),'Spese contabilizzate')}${metric('Risultato netto',money(incomes-expenses),'Entrate meno uscite')}</div>
 <div class="card section"><h2>Andamento finanziario</h2><p class="hint">Sei mesi più recenti · dati effettivi</p>${chartMonthly(d.monthly)}</div>
 <div class="card section"><h2>Categorie di spesa</h2>${donutMarkup(compactCategories(summary.year_categories),expenses)}</div>`;}
function invoicesPage(){const list=state.data.invoices,viewer=state.user.role==='viewer';
  return `<div class="sectionhead"><p class="hint">Importa fatture XML FatturaPA, PDF o ZIP, singolarmente o da un'intera cartella. Controlla i dati prima di salvarli.</p>
  ${viewer?'':actions([{key:'add-invoice',label:'+ Inserisci manualmente'}])}</div>
  <div class="grid three section">
  ${metric('Totale emesso',money(list.filter(x=>x.direction==='issued').reduce((s,x)=>s+x.total_cents,0)),'Somma dei documenti emessi')}
  ${metric('Da incassare',money(list.filter(x=>x.direction==='issued').reduce((s,x)=>s+Math.max(0,x.total_cents-x.paid_cents),0)),'Da riconciliare con i movimenti','accent')}
  ${metric('Da pagare',money(list.filter(x=>x.direction==='received').reduce((s,x)=>s+Math.max(0,x.total_cents-x.paid_cents),0)),'Fatture ricevute non saldate','warn')}</div>
  <div class="section">${table(['Data','Documento','Controparte','Importo','Pagato','Stato','Archivio','Azioni'],list.map(i=>`<tr>
    <td>${dateIT(i.issue_date)}</td><td><b>${safe(i.number)}</b><div class="sub">${i.direction==='issued'?'Emessa':'Ricevuta'}${i.review_required?' · Da verificare':''}</div></td>
    <td>${safe(i.counterpart)}</td><td class="num"><b>${money(i.total_cents)}</b></td><td class="num">${money(i.paid_cents)}</td><td>${pill(i.status)}</td>
    <td><span class="pill" title="Dati permanenti in Markdown">MD</span></td>
    <td>${viewer?'':`<div class="actions compact"><button class="btn ghost" data-edit-invoice="${safe(i.id)}">Modifica</button><button class="btn danger" data-delete-invoice="${safe(i.id)}">Elimina</button></div>`}</td></tr>`))}</div>`;
}
function billsPage(){const list=state.data.bills,viewer=state.user.role==='viewer';
  return `<div class="sectionhead"><p class="hint">F24, utenze, tasse, acconti, abbonamenti e altri conti da pagare.</p>
    ${viewer?'':actions([{key:'add-bill',label:'+ Nuova scadenza'}])}</div>
    <div class="grid three section">${metric('Da pagare',money(list.filter(x=>!x.paid).reduce((s,x)=>s+x.amount_cents,0)),'Totale scadenze aperte')}
      ${metric('Scaduti',money(list.filter(x=>!x.paid&&x.due_date<isoToday()).reduce((s,x)=>s+x.amount_cents,0)),'Richiedono attenzione','bad')}
      ${metric('Scadenze aperte',String(list.filter(x=>!x.paid).length),'Promemoria in archivio')}</div>
    <div class="section">${table(['Quando','Descrizione','Tipo','Importo','Stato',''],list.map(b=>`<tr>
      <td>${dateIT(b.due_date)}</td><td><b>${safe(b.title)}</b>${b.note?`<div class="sub">${safe(b.note)}</div>`:''}</td><td>${safe(b.category)}</td>
      <td class="num">${money(b.amount_cents)}</td><td>${b.paid?pill('paid'):b.due_date<isoToday()?'<span class="pill red">Scaduta</span>':pill('unpaid')}</td>
      <td>${viewer?'':`<div class="actions compact"><button class="btn" data-bill-toggle="${safe(b.id)}" data-paid="${b.paid}">${b.paid?'Riapri':'Segna pagata'}</button><button class="btn ghost" data-edit-bill="${safe(b.id)}">Modifica</button><button class="btn danger" data-delete-bill="${safe(b.id)}">Elimina</button></div>`}</td></tr>`))}</div>`;
}
function savingsPage(){const s=state.data.budget,r=state.data.reserves,d=state.data.dashboard,viewer=state.user.role==='viewer';
  const current=s.emergency_current_cents,goal=s.emergency_goal_cents,m=s.plan_saving_cents;
  const remaining=Math.max(0,goal-current),months=m>0?Math.ceil(remaining/m):null;
  return `<div class="sectionhead"><p class="hint">Piano operativo iniziale recuperato dalle nostre discussioni: 2.700 € mensili, con risparmio previsto di 650 €.</p>
    ${viewer?'':actions([{key:'add-reserve',label:'+ Accantonamento'}])}</div>
    <div class="grid four section">${metric('Reddito pianificato',money(s.plan_income_cents),'Obiettivo mensile')}
      ${metric('Fondo fiscale',money(s.plan_fiscal_cents),'Quota da mettere da parte','warn')}
      ${metric('Spese previste',money(s.plan_living_cents),'Budget ordinario')}
      ${metric('Risparmio previsto',money(s.plan_saving_cents),'Da destinare agli obiettivi','accent')}</div>
    <div class="grid two section"><div class="card"><h2>Fondo emergenza</h2>
      <div class="flexbetween" style="margin:20px 0 10px"><strong style="font-size:25px">${money(current)}</strong><span class="hint">Obiettivo ${money(goal)}</span></div>
      <div class="progress"><span style="width:${goal?Math.min(100,current/goal*100):100}%"></span></div>
      <p class="hint">${current>=goal?'Obiettivo raggiunto.':m>0?`Mancano ${money(remaining)} · ${months} mesi stimati al ritmo pianificato.`:'Inserisci un risparmio mensile per calcolare la durata.'}</p>
      <div class="info">Il fondo emergenza è un valore pianificato, non un conto bancario. Per rappresentare denaro indisponibile sul saldo, crea un accantonamento virtuale.</div></div>
      <div class="card"><h2>Accantonamenti virtuali</h2>
        ${r.map(x=>`<div class="flexbetween textline"><span>${safe(x.label)} <small class="muted">${safe(x.kind)}</small></span><strong>${money(x.amount_cents)}</strong>
        ${viewer?'':`<span class="actions compact"><button class="btn ghost" data-edit-reserve="${safe(x.id)}">Modifica</button><button class="btn danger" data-delete-reserve="${safe(x.id)}">Elimina</button></span>`}</div>`).join('')||empty('Nessun accantonamento registrato')}
        <div class="line"></div><div class="flexbetween"><strong>Totale riservato</strong><strong>${money(d.reserved_cents)}</strong></div>
        <div class="flexbetween"><span class="muted small">Disponibile dopo le riserve</span><strong class="accent">${money(d.available_cents)}</strong></div>
      </div></div>${footerNote()}`;
}
function fiscalPage(){const x=state.data.fiscal,p=x.profile,viewer=state.user.role!=='owner';
  return `<div class="sectionhead"><p class="hint">Stima semplificata sui soli movimenti di entrata marcati come fiscalmente rilevanti.</p>
    <div class="actions"><select id="tax-year" class="btn">${Array.from({length:6},(_,i)=>new Date().getFullYear()-4+i).map(y=>option(y,y,y===x.profile.year)).join('')}</select>
      ${viewer?'':`<button class="btn primary" data-action="edit-fiscal">Impostazioni fiscali</button>`}</div></div>
    <div class="info warn">${safe(x.warning)}</div>
    <div class="grid four section">${metric('Entrate rilevanti',money(x.revenue_cents),'Incassi contrassegnati come tassabili')}
      ${metric('Reddito forfettario',money(x.gross_tax_base_cents),`${p.coefficient}% degli incassi`)}
      ${metric('Contributi INPS stimati',money(x.inps_est_cents),`Aliquota di scenario ${p.inps_rate}%`,'warn')}
      ${metric('Imposta sostitutiva',money(x.substitute_tax_cents),`Aliquota di scenario ${p.income_tax_rate}%`,'accent')}</div>
    <div class="section grid two"><div class="card"><h2>Parametri utilizzati</h2>
      <div class="flexbetween textline"><span>Anno fiscale</span><b>${p.year}</b></div>
      <div class="flexbetween textline"><span>Coefficiente redditività</span><b>${p.coefficient}%</b></div>
      <div class="flexbetween textline"><span>Imposta sostitutiva</span><b>${p.income_tax_rate}%</b></div>
      <div class="flexbetween textline"><span>Gestione Separata</span><b>${p.inps_rate}%</b></div>
      <div class="flexbetween textline"><span>Contributi deducibili inseriti</span><b>${money(p.deductible_inps_cents)}</b></div>
      ${p.note?`<p class="hint">${safe(p.note)}</p>`:''}</div>
      <div class="card"><h2>Riepilogo puramente indicativo</h2>
        <div class="flexbetween textline"><span>Base imposta sostitutiva</span><b>${money(x.substitute_tax_base_cents)}</b></div>
        <div class="flexbetween textline"><span>INPS teorica</span><b>${money(x.inps_est_cents)}</b></div>
        <div class="flexbetween textline"><span>Imposta teorica</span><b>${money(x.substitute_tax_cents)}</b></div>
        <div class="line"></div><div class="flexbetween"><strong>Somma teorica</strong><strong style="font-size:22px">${money(x.total_est_cents)}</strong></div>
        <p class="hint">Non generare F24 da questi valori. Gli acconti e i saldi devono derivare dai prospetti effettivi.</p>
      </div></div>${fiscalLedgerPage(state.data.taxLedger)}`;
}
function fiscalLedgerPage(ledger){
  const viewer=state.user.role==='viewer';
  const row=ledger.obligations.map(o=>`<tr>
    <td><b>${safe(o.title)}</b><div class="sub">${safe(o.category)} · Anno imposta ${o.tax_year}${o.f24_code?' · Codice '+safe(o.f24_code):''}</div></td>
    <td>${dateIT(o.due_date)}</td><td class="num">${money(o.estimated_cents)}</td>
    <td class="num">${o.confirmed_cents===null?'<span class="pill amber">Da confermare</span>':money(o.confirmed_cents)}</td>
    <td class="num">${money(o.paid_cents)}</td><td class="num"><strong>${money(o.balance_cents)}</strong></td>
    <td>${o.paid_cents>0?pill(o.state==='settled'?'paid':'partial'):pill('unpaid')}</td>
    <td><div class="actions">${viewer?'':`<button class="btn" data-tax-pay="${safe(o.id)}">Versamento</button>
      <button class="btn" data-tax-confirm="${safe(o.id)}">Conferma</button>
      <button class="btn" data-tax-list="${safe(o.id)}">Dettagli</button>`}</div></td></tr>`);
  return `<div class="section card"><div class="sectionhead"><div><h2>Registro scadenze fiscali e F24</h2>
    <p class="hint">Importi confermati dal commercialista, versamenti realmente registrati e differenze rispetto alle stime.</p></div>
    ${viewer?'':`<button class="btn" data-action="add-tax-obligation">+ Scadenza fiscale</button>`}</div>
    <div class="grid four section">
      ${metric('Stima delle scadenze',money(ledger.estimated_cents),'Somma delle previsioni')}
      ${metric('Confermate',money(ledger.confirmed_cents),`${ledger.unconfirmed_count} importi ancora da confermare`)}
      ${metric('Versamenti',money(ledger.paid_cents),'Uscite collegate ai conti','accent')}
      ${metric('Residuo da versare',money(ledger.balance_cents),'Basato su confermato o stima','warn')}
    </div>
    ${table(['Tributo','Scadenza','Stimato','Confermato','Pagato','Residuo','Stato','Operazioni'],row)}
    <div class="info section">Ogni versamento si collega a un movimento di uscita: puoi crearlo contestualmente oppure collegare un movimento già esistente. Non registrare lo stesso F24 anche tra le scadenze ordinarie, per evitare di contarlo due volte nella pianificazione.</div>
  </div>`;
}
function customHeroSrc(){return '/api/hero/custom?v='+encodeURIComponent(state.hero?.revision||'legacy');}
function updateHeroDisplay(){
  const h=state.hero;
  const header=$('.topbar');
  if(header){
    for(const [key,value] of Object.entries({'--hero-x':h.x+'%','--hero-y':h.y+'%','--hero-zoom':h.zoom/100,'--hero-dim':h.dim/100}))header.style.setProperty(key,value);
    const art=header.querySelector('.hero-art');
    if(art){
      art.className='hero-art hero-'+h.mode;
      // Keep the rest of the topbar in place: only replace the illustration when source changes.
      if(h.mode==='vector'){
        if(!art.querySelector('svg'))art.innerHTML=heroMarkup();
      }else{
        const src=h.mode==='custom'?customHeroSrc():'/assets/hero-japan.webp';
        let img=art.querySelector('img');
        if(!img){art.innerHTML='<img class="kure-hero-image" alt="">';img=art.querySelector('img');}
        if(img.getAttribute('src')!==src)img.setAttribute('src',src);
      }
    }
  }
  const card=$('.hero-settings');if(!card)return;
  card.querySelectorAll('[data-hero-mode]').forEach(btn=>{
    btn.classList.toggle('primary',btn.dataset.heroMode===h.mode);
    btn.disabled=btn.dataset.heroMode==='custom'&&!h.custom_available;
  });
  const preview=$('#hero-crop-preview');
  if(preview){
    const src=h.mode==='vector'?null:(h.mode==='custom'?customHeroSrc():'/assets/hero-japan.webp');
    let img=preview.querySelector('img');
    let placeholder=preview.querySelector('.hero-vector-placeholder');
    if(src){
      placeholder?.remove();
      if(!img){img=document.createElement('img');img.alt='Anteprima ritaglio hero';img.draggable=false;preview.prepend(img);}
      if(img.getAttribute('src')!==src)img.setAttribute('src',src);
    }else{
      img?.remove();
      if(!placeholder){placeholder=document.createElement('div');placeholder.className='hero-vector-placeholder';preview.prepend(placeholder);}
      placeholder.textContent='SVG dinamico: i colori seguono il tema';
    }
    const hint=preview.querySelector('.hero-crop-hint');
    if(hint)hint.textContent=src?'Trascina per spostare l’inquadratura':'L’SVG mantiene la composizione originale';
    for(const id of ['x','y','zoom']){const input=$('#hero-'+id);if(input)input.disabled=!src;}
    for(const [key,value] of Object.entries({'--hero-x':h.x+'%','--hero-y':h.y+'%','--hero-zoom':h.zoom/100,'--preview-dim':h.dim/100}))preview.style.setProperty(key,value);
  }
}
function heroSettings(){const h=state.hero||{mode:'reference',dim:18,x:68,y:46,zoom:100,custom_available:false};
 const x=Number(h.x??68),y=Number(h.y??46),zoom=Number(h.zoom??100);
 const source=h.mode==='vector'?null:(h.mode==='custom'?customHeroSrc():'/assets/hero-japan.webp');
 return `<section class="card section hero-settings"><div class="sectionhead"><div><h2>Immagine superiore · Fuji e Sakura</h2><p class="hint">Regola in modo non distruttivo l'inquadratura: trascina la foto nell'anteprima oppure usa i controlli.</p></div></div>
 <div class="hero-mode-choices" role="group" aria-label="Modalità immagine">${[['reference','Originale'],['vector','SVG dinamico'],['custom','Immagine personale']].map(([m,label])=>`<button class="btn ${h.mode===m?'primary':''}" type="button" data-hero-mode="${m}" ${m==='custom'&&!h.custom_available?'disabled':''}>${label}</button>`).join('')}</div>
 <div class="hero-editor">
  <div class="hero-editor-frame" id="hero-crop-preview" tabindex="0" aria-label="Anteprima immagine: trascina per spostarla" style="--hero-x:${x}%;--hero-y:${y}%;--hero-zoom:${zoom/100}">
    ${source?`<img src="${source}" alt="Anteprima ritaglio hero" draggable="false">`:'<div class="hero-vector-placeholder">SVG dinamico: i colori seguono il tema</div>'}
    <div class="hero-crop-guide" aria-hidden="true"></div><span class="hero-crop-hint">${source?'Trascina per spostare l’inquadratura':'L’SVG mantiene la composizione originale'}</span>
  </div>
  <div class="hero-editor-controls">
    <label for="hero-x">Posizione orizzontale <output data-hero-readout="x">${x}%</output></label><input type="range" id="hero-x" min="0" max="100" step="1" value="${x}" ${!source?'disabled':''}>
    <label for="hero-y">Posizione verticale <output data-hero-readout="y">${y}%</output></label><input type="range" id="hero-y" min="0" max="100" step="1" value="${y}" ${!source?'disabled':''}>
    <label for="hero-zoom">Zoom e ritaglio <output data-hero-readout="zoom">${zoom}%</output></label><input type="range" id="hero-zoom" min="100" max="250" step="5" value="${zoom}" ${!source?'disabled':''}>
    <label for="hero-dim">Oscuramento <output data-hero-readout="dim">${Number(h.dim??18)}%</output></label><input type="range" id="hero-dim" min="0" max="65" step="1" value="${Number(h.dim??18)}">
    <div class="hero-editor-actions"><button class="btn" type="button" id="hero-reset-crop">Ripristina inquadratura</button><button class="btn primary" type="button" id="hero-save-crop">Applica inquadratura</button></div>
  </div>
 </div>
 <div class="field section"><label for="hero-file">Carica una tua immagine (PNG, JPEG o WebP)</label><input type="file" id="hero-file" accept="image/jpeg,image/png,image/webp"><small>Il file rimane in Data/Vault/assets/hero, senza modifiche distruttive. I parametri di ritaglio si salvano in Markdown.</small></div>
 </section>`;}
function appearanceSettings(){return `<section class="card appearance-settings"><div class="sectionhead"><div><h2>Aspetto di Kure</h2><p class="hint">Il colore principale è condiviso sulla LAN; la modalità chiara/scura resta personale su ogni dispositivo.</p></div><span class="notch">ZEN KAKU · JOST</span></div>
 <div class="theme-mode-controls"><label class="setting-label">Modalità visualizzazione</label><div class="theme-mode-picker" role="group" aria-label="Modalità tema">
 ${[['dark','Scuro'],['light','Chiaro'],['system','Sistema']].map(([v,label])=>`<button class="theme-mode-button ${state.themeMode===v?'selected':''}" data-ui-theme="${v}" aria-pressed="${state.themeMode===v}" type="button">${label}</button>`).join('')}
 </div><p class="hint">Sistema segue automaticamente la modalità scelta in Windows.</p></div>
 <div class="appearance-controls"><div><label class="setting-label">Colore principale</label><div class="settings-swatches">${themeSwatches()}</div><p class="hint">Sakura · Giada · Glicine · Sora · Ambra</p></div>
 <div class="theme-custom-field"><label class="setting-label" for="theme-color-input">Colore personalizzato</label><input id="theme-color-input" type="color" data-theme-custom value="${state.primary}"><code class="color-hex">${safe(state.primary)}</code></div>
 <div class="appearance-preview"><span class="preview-caption">ANTEPRIMA DAL VIVO</span><div><button class="btn primary" type="button">Pulsante</button><span class="pill">Attivo</span><div class="progress"><span style="width:62%"></span></div></div></div></div></section>`;}
function desktopCloseSettings(){return `<section class="card section"><div class="sectionhead"><div><h2>Chiusura della finestra</h2><p class="hint">Decidi cosa succede premendo X. Il menu di Kure vicino all’orologio contiene sempre l’azione “Esci completamente”.</p></div></div>
 <div class="field"><label for="close-behavior">Alla pressione della X</label><select id="close-behavior">
 ${option('quit','Chiudi completamente Kure, server e database',state.closeBehavior==='quit')}
 ${option('tray','Mantieni Kure attivo nell’area di notifica',state.closeBehavior==='tray')}
 </select></div><p class="hint">La modalità viene applicata dall’app desktop. In un normale browser la X chiude soltanto quella scheda; il server rimane gestito dal launcher.</p></section>`;}
function vaultSettings(){
  const v=state.data.vault;
  if(!v)return '';
  const entries=Object.values(v.entities||{}).reduce((n,x)=>n+Number(x||0),0);
  return `<section class="card section" aria-label="Kure Vault Markdown">
    <div class="sectionhead"><div><h2>Kure Vault · Markdown</h2>
      <p class="hint">I documenti Markdown sono la fonte ufficiale dei tuoi dati. Kure non crea un database finanziario su disco.</p>
    </div><span class="notch">VAULT V${Number(v.version)||1}</span></div>
    <div class="grid three section">
      ${metric('File Markdown',String(v.documents),'Archiviazione leggibile')}
      ${metric('Record',String(entries),'Conti, fatture, movimenti e altro')}
      ${metric('Stato',v.external_changes?'Da ricaricare':'Sincronizzato',v.external_changes?'Sono state rilevate modifiche ai file':'Nessuna modifica esterna')}
    </div>
    <div class="field"><label>Percorso dell'archivio</label>
      <div class="code vault-path">${safe(v.path)}</div></div>
    <div class="actions section"><button class="btn" type="button" data-copy-vault>Copia percorso</button>
      <button class="btn primary" type="button" data-action="reload-vault">Ricarica file Markdown</button></div>
    ${v.legacy_sqlite_present?'<div class="info">Il vecchio file finance.db è ancora conservato come copia di sicurezza e non è più utilizzato per registrare le modifiche.</div>':''}
    <p class="hint section">Per modificare un file con VS Code o Obsidian, chiudi Kure, modifica il documento e riapri l’app. Non modificare gli ID né sincronizzare la stessa cartella da più dispositivi contemporaneamente. I dati sono leggibili in chiaro: usa una cartella privata.</p>
  </section>`;
}
function settingsPage(){if(state.user.role!=='owner')return appearanceSettings()+desktopCloseSettings()+'<div class="info section">Solo il proprietario può modificare il tema condiviso e configurare LAN e utenti.</div><div class="card section"><h2>Sicurezza dell’account</h2><button class="btn" data-action="change-password">Cambia password</button></div>';
  const lan=state.lan,users=state.data.users,audit=state.data.audit;
  return `${appearanceSettings()}${heroSettings()}${desktopCloseSettings()}${vaultSettings()}<div class="card section"><div class="sectionhead"><div><h2>Esportazione dati</h2><p class="hint">Scarica tutti i dati gestionali in JSON, senza credenziali, oppure un backup cifrato che conserva il Vault Markdown e le impostazioni, non gli originali delle fatture.</p></div></div><div class="actions"><button class="btn" data-export-all>Esporta tutti i dati JSON</button><button class="btn" data-action="backup">Backup completo cifrato</button></div></div><div class="grid two section"><div class="card"><div class="sectionhead"><h2>Accesso web LAN</h2><span class="status ${lan.active?'':'off'}">${lan.active?'● Attivo':'● Spento'}</span></div>
    <p class="hint">Il server remoto è disattivato a ogni nuovo avvio. Si accende esclusivamente su richiesta. I dati restano sul PC host.</p>
    <div class="field"><label>Indirizzo IP dell'interfaccia LAN</label><select id="lan-host" ${lan.active?'disabled':''}>${lan.ips.map(ip=>option(ip,ip,ip===lan.host)).join('')||option('','Nessuna interfaccia IPv4 disponibile')}</select></div>
    <div class="field"><label>Porta HTTPS</label><input id="lan-port" type="number" min="1024" max="65535" value="${lan.port}" ${lan.active?'disabled':''}></div>
    <div class="actions"><button class="btn ${lan.active?'danger':'primary'}" data-action="${lan.active?'stop-lan':'start-lan'}">${lan.active?'Arresta server LAN':'Attiva server LAN'}</button></div>
    ${lan.active?`<div class="line"></div><h3>Indirizzi disponibili</h3>${lan.urls.map(url=>`<div class="code textline"><a href="${safe(url)}" target="_blank" rel="noreferrer">${safe(url)}</a></div>`).join('')||'<p class="hint">Nessun IP LAN rilevato</p>'}
      <p class="hint">Certificato HTTPS auto-firmato: attendibilità da configurare sui browser autorizzati.</p>
      <div class="hint">SHA-256 del certificato:</div><div class="code">${safe(lan.fingerprint)}</div>`:''}
    <div class="info warn section">Non usare port forwarding. La rete LAN va considerata attendibile; ogni utente deve usare credenziali personali. Il certificato TLS è self-signed.</div></div>
    <div class="card"><div class="sectionhead"><h2>Gestione utenze</h2><span class="notch">Solo admin</span></div><p class="hint">Crea, modifica, disattiva o elimina gli accessi dal pannello dedicato. Utenti attuali: ${users.length}.</p><button type="button" class="btn primary" data-link="users">Apri gestione utenti →</button></div></div>
    <div class="info warn section">Attenzione: i backup sono cifrati, ma i file Markdown e le immagini personalizzate in Data/ NON sono cifrati sul disco. Per dati reali utilizza un volume protetto (es. BitLocker) e mantieni l'accesso LAN limitato a una rete fidata.</div>
    <section class="card section"><div class="sectionhead"><div><h2>Ambiente di simulazione</h2><p class="hint">Crea un Vault temporaneo con conti e movimenti fittizi. Non modifica mai il tuo archivio personale.</p></div><span class="notch">DEV · ISOLATO</span></div><div class="actions"><button class="btn primary" data-action="start-demo">Apri simulazione</button><button class="btn" data-action="stop-demo">Chiudi simulazione</button></div><p class="hint">La simulazione si apre in una finestra separata, con un account demo temporaneo. Si elimina chiudendo Kure.</p></section>
    <section class="card section"><div class="sectionhead"><div><h2>Archivio Markdown senza originali</h2><p class="hint">Le nuove fatture vengono salvate esclusivamente come schede MD; l'XML o PDF è solo una fonte temporanea. Gli allegati delle vecchie versioni non vengono eliminati automaticamente.</p></div><button class="btn danger" type="button" id="purge-legacy-invoices">Elimina vecchi originali da Kure</button></div><p class="note">Operazione irreversibile. Effettua prima un backup della cartella Data. I file sorgenti sul tuo PC non vengono toccati.</p></section>
 <div class="grid two section"><div class="card"><h2>Backup cifrato</h2><p class="hint">Crea un archivio AES-256-GCM contenente tutti i Markdown del Vault, le immagini personalizzate e le credenziali locali protette nel backup. Conserva la password in un posto sicuro.</p>
      <button class="btn primary" data-action="backup">Scarica backup cifrato</button><p class="note">Il ripristino si effettua attraverso lo script incluso nei sorgenti.</p></div>
      <div class="card"><h2>Sicurezza dell’account</h2><p class="hint">Cambia la password del tuo account. Le altre sessioni verranno revocate.</p>
        <button class="btn" data-action="change-password">Cambia password</button></div></div>
    <div class="card section"><h2>Registro delle operazioni recenti</h2>
      ${table(['Quando','Utente','Operazione','Oggetto'],audit.slice(0,25).map(a=>`<tr><td>${safe(a.at)}</td><td>${safe(a.username||'—')}</td><td>${safe(a.action)}</td><td class="code">${safe(a.target||'—')}</td></tr>`))}</div>`;
}
function usersPage(){if(state.user?.role!=='owner')return '<div class="info">Accesso riservato al proprietario.</div>';
 const users=state.data.users||[];return `<section class="card section"><div class="sectionhead"><div><h2>Gestione utenti</h2><p class="hint">Accesso esclusivo admin. I collaboratori non possono gestire altri utenti o attivare la LAN.</p></div><button class="btn primary" data-action="add-user">+ Nuovo utente</button></div>
 ${table(['Nome','Ruolo','Stato','Azioni'],users.map(u=>`<tr><td><b>${safe(u.username)}</b></td><td>${safe(u.role)}</td><td>${u.disabled?'<span class="pill amber">Disabilitato</span>':'<span class="pill">Attivo</span>'}</td><td>${u.role==='owner'?'<span class="hint">Proprietario</span>':`<div class="actions compact"><button class="btn" data-edit-user="${safe(u.id)}">Modifica</button><button class="btn ghost" data-disable-user="${safe(u.id)}">${u.disabled?'Riattiva':'Disattiva'}</button><button class="btn danger" data-remove-user="${safe(u.id)}">Elimina</button></div>`}</td></tr>`))}
 <p class="hint">Modifiche e reset password invalidano le sessioni esistenti dell'utente interessato.</p></section>`;}
function editUser(id){const u=(state.data.users||[]).find(u=>u.id===id);if(!u||u.role==='owner')return;
 return modal('Modifica utente · '+u.username,field('Nome utente','username','text',u.username)+field('Ruolo','role','select',u.role,option('editor','Collaboratore',u.role==='editor')+option('viewer','Sola lettura',u.role==='viewer'))+'<div class="field"><label>Nuova password (opzionale)</label><input type="password" name="password" minlength="12" placeholder="Lascia vuoto per non cambiarla"></div>',b=>api('/api/users/'+id,{method:'PATCH',body:b}));}
function wire(page){
  document.querySelectorAll('[data-ui-theme]').forEach(el=>el.addEventListener('click',()=>applyTheme(el.dataset.uiTheme)));
  document.querySelectorAll('[data-export]').forEach(el=>el.addEventListener('click',()=>{
    const format=el.dataset.export;
    if(format==='pdf'){window.print();return;}
    exportData(exportDatasetByPage[page]||'all',format).catch(err=>toast(errorText(err),true));
  }));
  document.querySelectorAll('[data-export-all]').forEach(el=>el.addEventListener('click',()=>exportData('all','json').catch(err=>toast(errorText(err),true))));
  document.querySelectorAll('[data-theme-color]').forEach(el=>el.addEventListener('click',()=>savePrimary(el.dataset.themeColor)));
  document.querySelectorAll('[data-theme-custom]').forEach(el=>el.addEventListener('input',()=>{applyPrimary(el.value);document.querySelectorAll('.color-hex').forEach(c=>c.textContent=el.value.toUpperCase());}));
  document.querySelectorAll('[data-theme-custom]').forEach(el=>el.addEventListener('change',()=>savePrimary(el.value)));
  function dropdown(triggerId,panelId){const trigger=$('#'+triggerId),panel=$('#'+panelId);if(!trigger||!panel)return;trigger.addEventListener('click',e=>{e.stopPropagation();const open=!panel.hidden;document.querySelectorAll('.toolbar-popover,.month-popover').forEach(p=>{p.hidden=true;});document.querySelectorAll('[aria-expanded]').forEach(b=>{if(b.id==='quick-lan-toggle'||b.id==='quick-theme-toggle'||b.id==='period-trigger')b.setAttribute('aria-expanded','false');});panel.hidden=open;trigger.setAttribute('aria-expanded',String(!open));if(!open&&panelId==='period-months'){panel.querySelector('[aria-selected="true"]')?.scrollIntoView({block:'nearest'});}});}
  dropdown('period-trigger','period-months');dropdown('quick-lan-toggle','quick-lan-panel');dropdown('quick-theme-toggle','quick-theme-panel');
  document.querySelectorAll('[data-period]').forEach(el=>el.addEventListener('click',()=>{state.period=el.dataset.period;load().catch(err=>toast(errorText(err),true));}));
  $('#period-months')?.addEventListener('keydown',e=>{const options=[...document.querySelectorAll('#period-months [data-period]')];const i=options.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();options[(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();}if(e.key==='Home'){e.preventDefault();options[0]?.focus();}if(e.key==='End'){e.preventDefault();options.at(-1)?.focus();}});
  $('#period-trigger')?.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();e.currentTarget.click();$('#period-months .selected')?.focus();}});
  document.querySelector('[data-copy-lan]')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(state.lan.urls[0]);toast('Indirizzo LAN copiato');}catch{toast('Copia non disponibile',true);}});
  document.addEventListener('pointerdown',function dismiss(e){if(!e.target.closest('.toolbar-menu,.period-control')){document.querySelectorAll('.toolbar-popover,.month-popover').forEach(p=>p.hidden=true);document.querySelectorAll('#quick-lan-toggle,#quick-theme-toggle,#period-trigger').forEach(b=>b.setAttribute('aria-expanded','false'));}}, {signal:globalThis.kureShellEvents.signal});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.querySelectorAll('.toolbar-popover,.month-popover').forEach(p=>p.hidden=true);document.querySelectorAll('#quick-lan-toggle,#quick-theme-toggle,#period-trigger').forEach(b=>b.setAttribute('aria-expanded','false'));}}, {signal:globalThis.kureShellEvents.signal});
  document.querySelectorAll('[data-link]').forEach(e=>e.addEventListener('click',()=>{state.page=e.dataset.link;load();}));
  document.querySelectorAll('[data-action]').forEach(e=>{
    if(e.dataset.action==='logout')return;
    e.addEventListener('click',()=>handleAction(e.dataset.action).catch(err=>toast(errorText(err),true)));
  });
  document.querySelectorAll('[data-edit-user]').forEach(el=>el.addEventListener('click',()=>editUser(el.dataset.editUser)));
  document.querySelectorAll('[data-disable-user]').forEach(el=>el.addEventListener('click',async()=>{const u=(state.data.users||[]).find(x=>x.id===el.dataset.disableUser);if(!u)return;if(!confirm((u.disabled?'Riattivare':'Disattivare')+' l’account '+u.username+'?'))return;try{await api('/api/users/'+u.id,{method:'PATCH',body:{disabled:!u.disabled}});await load();}catch(e){toast(errorText(e),true);}}));
  $('#purge-legacy-invoices')?.addEventListener('click',async()=>{if(!confirm('Hai salvato una copia della cartella Data? Eliminare definitivamente da Kure gli originali XML/PDF delle vecchie importazioni, mantenendo solo le schede Markdown?'))return;const phrase=prompt('Scrivi ELIMINA ORIGINALI per confermare');if(phrase!=='ELIMINA ORIGINALI')return;try{const r=await api('/api/documents/cleanup',{method:'POST',body:{confirm:'ELIMINA ORIGINALI'}});toast(`${r.deleted} allegati preesistenti rimossi; le schede Markdown rimangono disponibili`);await load();}catch(e){toast(errorText(e),true);}});
  document.querySelectorAll('[data-hero-mode]').forEach(el=>el.addEventListener('click',async()=>{try{const h=await api('/api/hero',{method:'PUT',body:{mode:el.dataset.heroMode,dim:state.hero.dim}});state.hero={...state.hero,...h};updateHeroDisplay();toast('Sfondo aggiornato');}catch(e){toast(errorText(e),true);}}));
  {
    const crop=$('#hero-crop-preview');const cx=$('#hero-x'),cy=$('#hero-y'),cz=$('#hero-zoom'),cd=$('#hero-dim');
    if(crop){
      const clamp=(n,min,max)=>Math.max(min,Math.min(max,Math.round(n)));
      const repaint=()=>{const x=Number(cx?.value??68),y=Number(cy?.value??46),zoom=Number(cz?.value??100),dim=Number(cd?.value??18);
        crop.style.setProperty('--hero-x',x+'%');crop.style.setProperty('--hero-y',y+'%');crop.style.setProperty('--hero-zoom',zoom/100);
        crop.style.setProperty('--preview-dim',dim/100);
        ['x','y','zoom','dim'].forEach(k=>{const o=crop.closest('.hero-settings')?.querySelector('[data-hero-readout="'+k+'"]');if(o)o.textContent=({x,y,zoom,dim})[k]+'%';});
      };
      [cx,cy,cz,cd].filter(Boolean).forEach(el=>el.addEventListener('input',repaint));repaint();
      let moving=null;
      crop.addEventListener('pointerdown',e=>{if(!cx||cx.disabled||e.button!==0)return;moving={id:e.pointerId,x:e.clientX,y:e.clientY,px:Number(cx.value),py:Number(cy.value)};crop.setPointerCapture(e.pointerId);crop.classList.add('dragging');});
      crop.addEventListener('pointermove',e=>{if(!moving||moving.id!==e.pointerId)return;const rect=crop.getBoundingClientRect();cx.value=String(clamp(moving.px-(e.clientX-moving.x)*100/rect.width,0,100));cy.value=String(clamp(moving.py-(e.clientY-moving.y)*100/rect.height,0,100));repaint();});
      const stop=()=>{moving=null;crop.classList.remove('dragging');};crop.addEventListener('pointerup',stop);crop.addEventListener('pointercancel',stop);crop.addEventListener('lostpointercapture',stop);
      crop.addEventListener('keydown',e=>{if(!cx||cx.disabled||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const horizontal=e.key.endsWith('Left')||e.key.endsWith('Right');const input=horizontal?cx:cy;input.value=String(clamp(Number(input.value)+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-2:2),0,100));repaint();});
      $('#hero-reset-crop')?.addEventListener('click',()=>{if(cx)cx.value='68';if(cy)cy.value='46';if(cz)cz.value='100';repaint();});
      $('#hero-save-crop')?.addEventListener('click',async()=>{const button=$('#hero-save-crop');if(button.disabled)return;button.disabled=true;try{const h=await api('/api/hero',{method:'PUT',body:{mode:state.hero.mode,dim:Number(cd.value),x:Number(cx.value),y:Number(cy.value),zoom:Number(cz.value)}});state.hero={...state.hero,...h};updateHeroDisplay();toast('Inquadratura salvata nel Vault');}catch(err){toast(errorText(err),true);}finally{button.disabled=false;}});
    }
  }
  $('#hero-file')?.addEventListener('change',async e=>{const input=e.currentTarget;const file=input.files?.[0];if(!file)return;if(file.size>8*1024*1024){toast('Massimo 8 MB',true);input.value='';return;}input.disabled=true;try{const reader=new FileReader();const base64=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});const h=await api('/api/hero/upload',{method:'POST',body:{base64}});state.hero={...state.hero,...h,custom_available:true};for(const [key,value] of Object.entries({x:50,y:50,zoom:100})){const range=$('#hero-'+key);if(range)range.value=String(value);const label=document.querySelector('[data-hero-readout="'+key+'"]');if(label)label.textContent=value+'%';}updateHeroDisplay();toast('Nuova immagine caricata; inquadratura centrata');}catch(err){toast(errorText(err),true);}finally{input.disabled=false;input.value='';}});
  document.querySelectorAll('[data-bill-toggle]').forEach(e=>e.addEventListener('click',async()=>{
    try{await api('/api/bills/'+e.dataset.billToggle,{method:'PATCH',body:{paid:e.dataset.paid!=='1'}});await load();}
    catch(err){toast(errorText(err),true);}}));
  document.querySelectorAll('[data-delete-reserve]').forEach(e=>e.addEventListener('click',async()=>{
    if(!confirm('Eliminare questo accantonamento virtuale?'))return;
    try{await api('/api/reserves/'+e.dataset.deleteReserve,{method:'DELETE'});await load();}catch(err){toast(errorText(err),true);}}));
  document.querySelectorAll('[data-delete-transaction]').forEach(e=>e.addEventListener('click',async()=>{
    if(!confirm('Eliminare questo movimento? I saldi verranno ricalcolati.'))return;
    try{await api('/api/transactions/'+e.dataset.deleteTransaction,{method:'DELETE'});await load();}catch(err){toast(errorText(err),true);}}));
  document.querySelectorAll('[data-remove-user]').forEach(e=>e.addEventListener('click',async()=>{
    if(!confirm('Rimuovere questo utente e terminare le sue sessioni?'))return;
    try{await api('/api/users/'+e.dataset.removeUser,{method:'DELETE'});await load();}catch(err){toast(errorText(err),true);}}));
  document.querySelectorAll('[data-edit-bill]').forEach(e=>e.addEventListener('click',()=>editBill(e.dataset.editBill)));
  document.querySelectorAll('[data-delete-bill]').forEach(e=>e.addEventListener('click',async()=>{
    if(!confirm('Eliminare definitivamente questa scadenza?'))return;
    try{await api('/api/bills/'+e.dataset.deleteBill,{method:'DELETE'});await load();}catch(err){toast(errorText(err),true);}
  }));
  document.querySelectorAll('[data-edit-reserve]').forEach(e=>e.addEventListener('click',()=>editReserve(e.dataset.editReserve)));
  document.querySelectorAll('[data-edit-invoice]').forEach(e=>e.addEventListener('click',()=>editInvoice(e.dataset.editInvoice)));
  document.querySelectorAll('[data-delete-invoice]').forEach(e=>e.addEventListener('click',async()=>{
    const inv=(state.data.invoices||[]).find(x=>x.id===e.dataset.deleteInvoice);if(!inv)return;
    if(!confirm('Eliminare la scheda Markdown della fattura '+inv.number+'? I documenti collegati a pagamenti non possono essere cancellati.'))return;
    try{await api('/api/invoices/'+inv.id,{method:'DELETE'});await load();}catch(err){toast(errorText(err),true);}
  }));
  document.querySelectorAll('[data-edit-account]').forEach(e=>e.addEventListener('click',()=>editAccount(e.dataset.editAccount)));
  document.querySelectorAll('[data-archive-account]').forEach(e=>e.addEventListener('click',()=>toggleArchiveAccount(e.dataset.archiveAccount)));
  document.querySelectorAll('[data-delete-account]').forEach(e=>e.addEventListener('click',()=>removeAccount(e.dataset.deleteAccount)));
  document.querySelectorAll('[data-edit-transaction]').forEach(e=>e.addEventListener('click',()=>editTransaction(e.dataset.editTransaction)));
  const filter=$('#transactions-filter');if(filter){
    filter.addEventListener('submit',e=>{e.preventDefault();state.filters=Object.fromEntries(new FormData(filter));state.transactionOffset=0;load();});
    $('#reset-transaction-filters').onclick=()=>{state.filters={};state.transactionOffset=0;load();};
    document.querySelectorAll('[data-page-transactions]').forEach(e=>e.addEventListener('click',()=>{
      state.transactionOffset=Math.max(0,state.transactionOffset+(e.dataset.pageTransactions==='next'?100:-100));load();
    }));
  }
  const copyVault=$('[data-copy-vault]');if(copyVault)copyVault.onclick=async()=>{
    try{await navigator.clipboard.writeText(state.data.vault.path);toast('Percorso Vault copiato');}
    catch{toast('Puoi copiare il percorso mostrato nella sezione Vault',true);}
  };
  const closeSelect=$('#close-behavior');if(closeSelect)closeSelect.onchange=async()=>{
    try{const pref=await api('/api/desktop-preferences',{method:'PUT',body:{closeBehavior:closeSelect.value}});state.closeBehavior=pref.closeBehavior;toast('Comportamento della X aggiornato');}
    catch(err){toast(errorText(err),true);closeSelect.value=state.closeBehavior;}
  };
  if(page==='fiscal'){
    $('#tax-year').addEventListener('change',e=>{state.fiscalYear=+e.target.value;load();});
    document.querySelectorAll('[data-tax-pay]').forEach(e=>e.addEventListener('click',()=>addFiscalPayment(e.dataset.taxPay).catch(err=>toast(errorText(err),true))));
    document.querySelectorAll('[data-tax-confirm]').forEach(e=>e.addEventListener('click',()=>confirmFiscal(e.dataset.taxConfirm)));
    document.querySelectorAll('[data-tax-list]').forEach(e=>e.addEventListener('click',()=>listFiscalPayments(e.dataset.taxList).catch(err=>toast(errorText(err),true))));
  }
}
async function handleAction(action){
  switch(action){
    case 'add-account': return addAccount();
    case 'add-income': return addTransaction('income');
    case 'add-expense': return addTransaction('expense');
    case 'add-transfer': return addTransfer();
    case 'add-invoice': return addInvoice();
    case 'import-invoices': return importInvoices();
    case 'add-bill': return addBill();
    case 'edit-budget': return editBudget();
    case 'add-reserve': return addReserve();
    case 'edit-fiscal': return editFiscal();
    case 'add-tax-obligation': return addFiscalObligation();
    case 'add-user': return addUser();
    case 'reload-vault': {
      if(!confirm('Ricaricare tutti i file Markdown dal disco? I file non validi verranno rifiutati.'))return;
      const result=await api('/api/vault/reload',{method:'POST',body:{}});
      toast(`Vault ricaricato · ${result.documents} documenti`);return load();
    }
    case 'backup': return downloadBackup();
    case 'change-password': return changePassword();
    case 'start-demo':{
      if(!confirm('Avviare una simulazione separata con soli dati fittizi? L’archivio personale non sarà modificato.'))return;
      const r=await api('/api/demo/start',{method:'POST',body:{}});
      modal('Ambiente demo pronto',`<p class="hint">Apri <strong>${safe(r.url)}</strong> in una nuova finestra. Le credenziali demo sono:</p><p class="code">Utente: ${safe(r.username)}<br>Password: ${safe(r.password)}</p><p class="hint">Sono temporanee. La simulazione non modifica il tuo Vault.</p><button type="button" class="btn" id="open-demo-window">Apri finestra demo</button>`,async()=>{}, {submit:'Chiudi'});
      $('#open-demo-window')?.addEventListener('click',()=>window.open(r.url,'_blank','noopener'));
      return;
    }
    case 'stop-demo':await api('/api/demo/stop',{method:'POST',body:{}});toast('Simulazione chiusa');return;
    case 'start-lan': {
      if(!confirm('Attivare il server HTTPS sulla rete locale? Sarà raggiungibile dagli altri dispositivi nella LAN con autenticazione obbligatoria.'))return;
      const port=Number($('#lan-port').value),host=$('#lan-host').value;
      await api('/api/lan/start',{method:'POST',body:{port,host}});toast('Accesso LAN attivato');return load();
    }
    case 'stop-lan': await api('/api/lan/stop',{method:'POST',body:{}});toast('Server LAN arrestato');return load();
  }
}
function accountFields(account={}){return field('Nome del conto','name','text',account.name||'')+
  field('Tipo','type','select',account.type||'bank',option('bank','Conto corrente',account.type==='bank')+option('cash','Contanti',account.type==='cash')+option('card','Carta',account.type==='card')+option('other','Altro',account.type==='other'))+
  field('Saldo iniziale (€)','opening','text',account.opening_cents===undefined?'0,00':numeric(account.opening_cents))+
  `<label class="checkfield"><input type="checkbox" name="track_balance" value="1" ${account.track_balance!==0?'checked':''}> Registra gli importi e includi il conto nel saldo complessivo</label>`+
  '<p class="hint">Disattivando la contabilizzazione il conto resta disponibile per annotazioni e movimenti, ma non contribuisce alla liquidità totale.</p>';
}
function addAccount(){return modal('Nuovo conto',accountFields(),b=>api('/api/accounts',{method:'POST',body:{...b,track_balance:!!b.track_balance}}));}
function editAccount(id){const a=(state.data.accounts||[]).find(x=>x.id===id);if(!a)return;
  return modal('Modifica conto · '+a.name,accountFields(a),b=>api('/api/accounts/'+id,{method:'PATCH',body:{...b,track_balance:!!b.track_balance}}));}
async function toggleArchiveAccount(id){const a=(state.data.accounts||[]).find(x=>x.id===id);if(!a)return;
  if(!confirm(a.archived?'Riattivare questo conto?':'Archiviare il conto? I suoi movimenti resteranno conservati.'))return;
  try{await api('/api/accounts/'+id,{method:'PATCH',body:{archived:!a.archived}});await load();}catch(err){toast(errorText(err),true);}}
async function removeAccount(id){const a=(state.data.accounts||[]).find(x=>x.id===id);if(!a)return;
  const name=prompt('Eliminazione definitiva di '+a.name+'. Scrivi il nome ESATTO del conto per confermare:');if(name===null||name!==a.name)return;
  const deleteMovements=Number(a.movements_count)>0&&confirm('ATTENZIONE: il conto contiene '+a.movements_count+' movimenti. Eliminare definitivamente anche i suoi movimenti e gli eventuali giroconti correlati?\n\nAnnulla: conserva i dati, usa invece Archivia.');
  if(Number(a.movements_count)>0&&!deleteMovements)return;
  try{await api('/api/accounts/'+id,{method:'DELETE',body:{confirm_name:name,delete_movements:deleteMovements}});await load();toast('Conto eliminato');}catch(err){toast(errorText(err),true);}}
function editTransaction(id){const a=(state.data.transactions||[]).find(x=>x.id===id);if(!a)return;
  const accounts=state.data.accounts||[];
  return modal('Modifica movimento',`<div class="fieldrow">
    ${field('Tipo','kind','select',a.kind,option('income','Entrata',a.kind==='income')+option('expense','Uscita',a.kind==='expense'))}
    ${field('Conto','account_id','select',a.account_id,accounts.map(x=>option(x.id,x.name,x.id===a.account_id)).join(''))}</div>
    <div class="fieldrow">${field('Data','occurred_on','date',a.occurred_on)}${field('Importo (€)','amount','text',numeric(Math.abs(a.amount_cents)))}</div>
    ${field('Categoria','category','text',a.category)}${field('Descrizione','description','text',a.description)}
    <label class="checkfield"><input type="checkbox" name="tax_relevant" value="1" ${a.tax_relevant?'checked':''}> Rilevante fiscalmente (solo entrate)</label>
    <p class="hint">La fattura collegata e gli eventuali vincoli F24 vengono verificati prima di salvare.</p>`,
    b=>api('/api/transactions/'+id,{method:'PATCH',body:{...b,tax_relevant:!!b.tax_relevant}}));}

function accountOptions(accounts){return accounts.filter(a=>!a.archived).map(a=>option(a.id,a.name)).join('');}
function addTransaction(kind){
  const accounts=state.data.accounts||[];
  if(!accounts.length)return toast('Crea prima un conto',true);
  const invoices=(state.data.invoices||[]).filter(i=>i.direction===(kind==='income'?'issued':'received')&&i.status!=='paid');
  return modal(kind==='income'?'Registra un’entrata':'Registra un’uscita',
    `<div class="fieldrow">${field('Conto','account_id','select','',accountOptions(accounts))}${field('Data','occurred_on','date',isoToday())}</div>`+
    `<div class="fieldrow">${field('Importo (€)','amount','text','0,00')}${field('Categoria','category','text',kind==='income'?'Compenso professionale':'Spesa personale')}</div>`+
    field('Descrizione','description','text',kind==='income'?'Incasso':'Pagamento')+
    `<div class="field"><label>Fattura da collegare (facoltativa)</label><select name="invoice_id">${option('','Nessuna fattura')}${invoices.map(i=>option(i.id,`${i.number} · ${i.counterpart} · ${money(i.total_cents-i.paid_cents)} aperti`)).join('')}</select></div>`+
    (kind==='income'?'<label class="checkfield"><input type="checkbox" name="tax_relevant" value="1" checked> Incasso rilevante per la stima fiscale del forfettario</label>':''),
    b=>api('/api/transactions',{method:'POST',body:b}));
}
function addTransfer(){const a=state.data.accounts||[];if(a.length<2)return toast('Servono almeno due conti per un giroconto',true);
  return modal('Giroconto tra conti',
    `<div class="fieldrow">${field('Da conto','from','select','',accountOptions(a))}${field('A conto','to','select','',a.map((v,i)=>option(v.id,v.name,i===1)).join(''))}</div>`+
    `<div class="fieldrow">${field('Importo (€)','amount','text','0,00')}${field('Data','occurred_on','date',isoToday())}</div>`+
    field('Nota','description','text','Trasferimento tra conti')+
    '<p class="hint">Il giroconto sposta liquidità tra conti, senza generare reddito o spesa.</p>',
    b=>api('/api/transfers',{method:'POST',body:b}));
}
function invoiceFields(){return field('Emessa o ricevuta?','direction','select','',option('issued','Emessa')+option('received','Ricevuta'))+
  `<div class="fieldrow">${field('Numero fattura','number')}${field('Controparte','counterpart')}</div>`+
  `<div class="fieldrow">${field('Data documento','issue_date','date',isoToday())}${field('Scadenza (facoltativa)','due_date','date','')}</div>`+
  field('Importo totale (€)','amount','text','0,00')+
  `<p class="hint">La fattura resta aperta fino alla registrazione di uno o più movimenti collegati. L'importo della fattura non modifica direttamente il saldo del conto.</p>`;
}
function editInvoice(id){const i=(state.data.invoices||[]).find(x=>x.id===id);if(!i)return;
  const html=field('Direzione','direction','select',i.direction,option('issued','Emessa',i.direction==='issued')+option('received','Ricevuta',i.direction==='received'))+
    `<div class="fieldrow">${field('Numero fattura','number','text',i.number)}${field('Controparte','counterpart','text',i.counterpart)}</div>`+
    `<div class="fieldrow">${field('Data documento','issue_date','date',i.issue_date)}${field('Scadenza','due_date','date',i.due_date||'')}</div>`+
    field('Totale (€)','amount','text',numeric(i.total_cents))+
    `<p class="hint">La modifica aggiorna direttamente il Markdown. L’XML/PDF non è necessario dopo l’importazione. I pagamenti collegati devono restare coerenti.</p>`;
  return modal('Modifica fattura '+i.number,html,b=>api('/api/invoices/'+id,{method:'PATCH',body:b}));}
function editBill(id){const b=(state.data.bills||[]).find(x=>x.id===id);if(!b)return;
  return modal('Modifica scadenza',field('Descrizione','title','text',b.title)+
    `<div class="fieldrow">${field('Importo (€)','amount','text',numeric(b.amount_cents))}${field('Scadenza','due_date','date',b.due_date)}</div>`+
    field('Categoria','category','text',b.category)+field('Nota','note','textarea',b.note||''),
    data=>api('/api/bills/'+id,{method:'PATCH',body:data}));}
function editReserve(id){const r=(state.data.reserves||[]).find(x=>x.id===id);if(!r)return;
  return modal('Modifica accantonamento',field('Nome','label','text',r.label)+
    `<div class="fieldrow">${field('Importo (€)','amount','text',numeric(r.amount_cents))}${field('Tipo','kind','select',r.kind,option('tax','Fisco',r.kind==='tax')+option('saving','Risparmio',r.kind==='saving')+option('other','Altro',r.kind==='other'))}</div>`,
    data=>api('/api/reserves/'+id,{method:'PATCH',body:data}));}
function addInvoice(){return modal('Inserisci fattura',invoiceFields(),b=>api('/api/invoices',{method:'POST',body:b}));}
function addBill(){return modal('Nuova scadenza',
  field('Descrizione','title','text','Pagamento F24')+
  `<div class="fieldrow">${field('Importo (€)','amount','text','0,00')}${field('Scadenza','due_date','date',isoToday())}</div>`+
  field('Categoria','category','select','',option('Tasse','Tasse e acconti')+option('INPS','Contributi INPS')+option('Bollette','Bollette')+option('Abbonamenti','Abbonamenti')+option('Altro','Altro'))+
  field('Nota','note','textarea',''),b=>api('/api/bills',{method:'POST',body:b}));}
function editBudget(){const s=state.data.budget;
  const content=`<div class="info">I valori sono obiettivi di pianificazione, non movimenti bancari. Inserisci gli importi in euro.</div><div class="fieldrow section">
    ${field('Entrata prevista al mese (€)','income','text',numeric(s.plan_income_cents))}
    ${field('Fondo fiscale mensile (€)','fiscal','text',numeric(s.plan_fiscal_cents))}
    ${field('Budget spese personali (€)','living','text',numeric(s.plan_living_cents))}
    ${field('Risparmio mensile (€)','saving','text',numeric(s.plan_saving_cents))}
    ${field('Fondo emergenza attuale (€)','current','text',numeric(s.emergency_current_cents))}
    ${field('Obiettivo fondo emergenza (€)','goal','text',numeric(s.emergency_goal_cents))}</div>`;
  return modal('Modifica il piano di risparmio',content,b=>{
    const toCents=v=>{const raw=String(v).trim();const s=raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw;const n=Number(s);if(!Number.isFinite(n)||n<0)throw Error('Importo non valido');return Math.round(n*100);};
    return api('/api/settings/budget',{method:'PUT',body:{plan_income_cents:toCents(b.income),plan_fiscal_cents:toCents(b.fiscal),plan_living_cents:toCents(b.living),plan_saving_cents:toCents(b.saving),emergency_current_cents:toCents(b.current),emergency_goal_cents:toCents(b.goal)}});
  });
}
function addReserve(){return modal('Crea accantonamento virtuale',
  field('Nome del fondo','label','text','Riserva fiscale')+
  `<div class="fieldrow">${field('Importo accantonato (€)','amount','text','0,00')}${field('Tipo','kind','select','',option('tax','Fisco')+option('saving','Risparmio')+option('other','Altro'))}</div>`+
  '<p class="hint">Le riserve riducono la disponibilità libera a fini di pianificazione. Non generano alcun movimento bancario.</p>',
  b=>api('/api/reserves',{method:'POST',body:b}));}
function editFiscal(){const p=state.data.fiscal.profile;
  return modal('Parametri fiscali · '+p.year,
    `<div class="info warn">Modifica questi parametri esclusivamente sulla base della tua posizione fiscale effettiva e dei dati verificati con il commercialista.</div><div class="fieldrow section">
    ${field('Coefficiente redditività (%)','coefficient','number',p.coefficient)}
    ${field('Imposta sostitutiva (%)','income_tax_rate','number',p.income_tax_rate)}
    ${field('Aliquota previdenziale (%)','inps_rate','number',p.inps_rate)}
    ${field('Contributi versati deducibili (€)','deductible','text',numeric(p.deductible_inps_cents))}</div>`+
    field('Nota e fonte dei parametri','note','textarea',p.note||''),
    b=>api('/api/fiscal/'+p.year,{method:'PUT',body:{coefficient:Number(b.coefficient),income_tax_rate:Number(b.income_tax_rate),inps_rate:Number(b.inps_rate),deductible_inps_cents:Math.round(Number(String(b.deductible).includes(',')?String(b.deductible).replace(/\./g,'').replace(',','.'):b.deductible)*100),note:b.note}}));
}
function findObligation(id){return state.data.taxLedger?.obligations.find(o=>o.id===id);}
function addFiscalObligation(){
  const year=state.data.fiscal.profile.year;
  return modal('Registra una scadenza fiscale',
    '<div class="info">Gli importi stimati non sono quelli confermati dal commercialista. Puoi aggiungere il valore confermato successivamente.</div>'+
    field('Descrizione del tributo','title','text','Secondo acconto imposta sostitutiva')+
    `<div class="fieldrow">${field('Anno d’imposta','tax_year','number',year)}
    ${field('Tipologia','category','select','',option('balance','Saldo')+option('advance1','Primo acconto')+option('advance2','Secondo acconto')+option('inps','INPS')+option('other','Altro'))}</div>`+
    `<div class="fieldrow">${field('Data versamento','due_date','date',isoToday())}${field('Codice tributo (facoltativo)','f24_code','text','1791')}</div>`+
    `<div class="fieldrow">${field('Stima (€)','estimated','text','0,00')}${field('Confermato dal commercialista (€)','confirmed','text','')}</div>`+
    field('Riferimenti o note (facoltativi)','note','textarea',''),
    b=>api('/api/fiscal/obligations',{method:'POST',body:b}));
}
function confirmFiscal(id){
  const ob=findObligation(id);if(!ob)return;
  return modal('Conferma importo · '+ob.title,
    '<div class="info">Confronta i valori con il prospetto ricevuto dal commercialista; il dato confermato sostituisce la stima nel calcolo del residuo.</div>'+
    field('Importo confermato (€)','confirmed','text',ob.confirmed_cents===null?'':numeric(ob.confirmed_cents))+
    field('Riferimento F24 / note','note','textarea',ob.note||''),
    b=>api('/api/fiscal/obligations/'+id,{method:'PATCH',body:b}));
}
async function addFiscalPayment(id){
  const ob=findObligation(id);if(!ob)return;
  const [accounts,txs]=await Promise.all([api('/api/accounts'),api('/api/transactions')]);
  const active=accounts.filter(a=>!a.archived),expense=txs.filter(t=>t.kind==='expense');
  if(!active.length&&!expense.length)return toast('Crea prima un conto corrente',true);
  const existingOptions=expense.map(t=>option(t.id,`${dateIT(t.occurred_on)} · ${t.account_name} · ${money(-t.amount_cents)} · ${t.description}`)).join('');
  const remaining=Math.max(0,ob.balance_cents);
  return modal('Versamento F24 · '+ob.title,
    `<div class="info">Residuo previsto: <b>${money(remaining)}</b> · Somme già versate: ${money(ob.paid_cents)}. L’importo versato si rifletterà sul saldo del conto senza duplicazioni.</div>`+
    field('Importo (€)','amount','text',numeric(remaining||0))+
    field('Data effettiva del pagamento','paid_on','date',isoToday())+
    field('Origine del movimento','mode','select','',option('new','Registra anche l’uscita sul conto')+option('existing','Collega un’uscita già esistente'))+
    field('Conto di addebito (se nuovo movimento)','account_id','select','',active.map(a=>option(a.id,a.name)).join(''))+
    field('Movimento già registrato (se collegamento)','transaction_id','select','',option('','Seleziona un’uscita')+existingOptions)+
    field('Nota (facoltativa)','note','textarea',''),
    b=>{
      if(b.mode==='existing'&&!b.transaction_id)throw Error('Seleziona un movimento di uscita esistente');
      return api('/api/fiscal/obligations/'+id+'/payments',{method:'POST',body:{...b,
        transaction_id:b.mode==='existing'?b.transaction_id:undefined}});
    });
}
async function listFiscalPayments(id){
  const ob=findObligation(id);if(!ob)return;
  const items=await api('/api/fiscal/obligations/'+id+'/payments');
  const html=items.length?table(['Data','Conto','Importo','Origine',''],items.map(item=>`<tr>
    <td>${dateIT(item.paid_on)}</td><td>${safe(item.account_name)}</td><td class="num">${money(item.amount_cents)}</td>
    <td>${item.source==='new'?'Creato insieme al versamento':'Movimento esistente'}</td><td><button type="button" class="btn danger" data-delete-fiscal-payment="${safe(item.id)}">Annulla</button></td></tr>`)):
    empty('Nessun versamento registrato.');
  const dialog=modal('Dettaglio versamenti · '+ob.title,html,async()=>{}, {submit:'Chiudi'});
  dialog.querySelectorAll('[data-delete-fiscal-payment]').forEach(e=>e.addEventListener('click',async()=>{
    if(!confirm('Annullare il collegamento fiscale? Se il movimento bancario è stato creato dal versamento, sarà rimosso anche quello.'))return;
    try{await api('/api/fiscal/payments/'+e.dataset.deleteFiscalPayment,{method:'DELETE'});dialog.remove();await load();}
    catch(err){toast(errorText(err),true);}
  }));
}
function addUser(){return modal('Nuovo accesso LAN',
  field('Nome utente','username')+field('Password temporanea (almeno 12 caratteri)','password','password')+
  field('Permessi','role','select','',option('editor','Collaboratore: può modificare')+option('viewer','Sola lettura'))+
  '<p class="hint">Condividi le credenziali tramite un canale sicuro. Ogni utente ha una sessione personale e un registro delle modifiche.</p>',
  b=>api('/api/users',{method:'POST',body:b}));}
function changePassword(){return modal('Modifica password',
  field('Password attuale','current','password')+field('Nuova password (minimo 12 caratteri)','new_password','password'),
  b=>api('/api/password',{method:'POST',body:b}));}
function downloadBackup(){return modal('Esporta backup protetto',
  '<p class="hint">Il file contiene dati personali e documenti. È cifrato con una password non salvata dall’applicazione. Senza password non sarà possibile ripristinarlo.</p>'+
  field('Password del backup (almeno 12 caratteri)','password','password'),
  async b=>{
    const res=await fetch('/api/backup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
    if(!res.ok){const data=await res.json().catch(()=>({}));throw Error(data.error||'Backup non riuscito');}
    const blob=await res.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`Kure-Vault-Backup-${isoToday()}.kurebak`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
    toast('Backup cifrato creato');
  },{submit:'Crea e scarica'});
}
// Importazione cartella: il browser legge solo i file selezionati dall'utente.
// L’importazione legge solo i file selezionati: sul disco Kure restano esclusivamente schede Markdown.
function importInvoices(){
  state.import=null;
  const MAX_FILES=120, MAX_DOCUMENTS=200, MAX_SIZE=25*1024*1024;
  let selectionId=0;
  const back=modal('Importa fatture · file o cartella',
    `<div class="info">Importa <b>XML FatturaPA, PDF o ZIP</b> senza collegare account esterni. Puoi selezionare un'intera cartella, incluse le sottocartelle. Gli originali sul tuo PC non vengono modificati o copiati da Kure: salviamo solo le schede Markdown. Ogni file massimo 25 MB.</div>
    <div class="import-source-grid section">
      <label class="import-source"><strong>Seleziona file</strong><small>Uno o più PDF / XML / ZIP</small>
        <input type="file" id="invoice-file" accept=".pdf,.xml,.zip" multiple></label>
      <label class="import-source"><strong>Seleziona cartella</strong><small>Ricerca anche nelle sottocartelle</small>
        <input type="file" id="invoice-folder" webkitdirectory directory multiple></label>
    </div>
    <div id="import-status" class="import-status" role="status" aria-live="polite">Scegli file o cartella per vedere l'anteprima. Nessuna fattura viene importata senza conferma.</div>
    <div id="import-preview" class="section"></div>`,
    async (_b,element)=>{
      if(!state.import?.files?.length)throw new Error('Seleziona prima file o cartella e attendi l’analisi');
      const rows=[...element.querySelectorAll('.importgrid')].filter(el=>!el.querySelector('[name="skip"]')?.checked);
      if(!rows.length)throw new Error('Nessun documento nuovo selezionato');
      const groups=new Map();
      for(const row of rows){
        const index=Number(row.dataset.fileIndex);
        if(!Number.isSafeInteger(index)||!state.import.files[index])throw new Error('Riferimento a un file non valido');
        const get=k=>row.querySelector(`[name="${k}"]`)?.value?.trim()||'';
        for(const fieldName of ['number','counterpart','amount','issue_date'])if(!get(fieldName))
          throw new Error(`Completa ${fieldName} per ${row.dataset.displayName||'il documento'}`);
        const item={index:Number(row.dataset.entryIndex),direction:get('direction'),number:get('number'),
          counterpart:get('counterpart'),issue_date:get('issue_date'),due_date:get('due_date')||null,
          amount:get('amount'),vat_number:get('vat_number')};
        if(!groups.has(index))groups.set(index,[]);
        groups.get(index).push(item);
      }
      const status=$('#import-status',element);
      let success=0,failures=[];let completed=0;
      for(const [fileIndex,items] of groups){
        const file=state.import.files[fileIndex];
        status.textContent=`Importazione in corso · ${completed+1} di ${groups.size} file…`;
        try{
          const base64=await invoiceFileBase64(file);
          const result=await api('/api/import/commit',{method:'POST',body:{filename:file.name,base64,items}});
          for(const item of result.results){if(item.ok)success++;else failures.push(`${file.name}: ${item.error}`);}
        }catch(e){failures.push(`${file.name}: ${errorText(e)}`);}
        completed++;
      }
      state.import=null;
      if(!success)throw new Error(`Nessuna fattura importata. ${failures[0]||'Verifica i documenti.'}`);
      toast(`${success} fatture importate${failures.length?` · ${failures.length} errori (es. ${failures[0]})`:''}`,!!failures.length);
    },{submit:'Conferma e importa'});
  const form=$('form',back);
  // Le righe marcate "Non importare" non devono bloccare la validazione del browser.
  // Controlliamo esplicitamente solo i campi dei documenti selezionati.
  form.noValidate=true;
  const submit=$('button[type="submit"]',back);submit.disabled=true;
  const area=$('#import-preview',back),status=$('#import-status',back);
  const human=n=>n.toLocaleString('it-IT');
  for(const id of ['#invoice-file','#invoice-folder']){
    $(id,back).addEventListener('change',async e=>{
      const current=++selectionId;
      const all=[...e.target.files];
      // Il selettore cartella include anche altri tipi (es. screenshot, note): ignorarli.
      const files=all.filter(f=>/\.(pdf|xml|zip)$/i.test(f.name));
      area.innerHTML='';state.import=null;submit.disabled=true;
      if(!all.length){status.textContent='Nessuna selezione.';return;}
      if(!files.length){status.textContent='La cartella non contiene file PDF, XML o ZIP.';return;}
      if(files.length>MAX_FILES){status.textContent=`Troppi file (${human(files.length)}). Seleziona massimo ${MAX_FILES} documenti per importazione.`;return;}
      status.textContent=`Analisi in corso: 0 di ${files.length} file · ${all.length-files.length} file non supportati ignorati.`;
      const entries=[], errors=[],seen=new Set();
      for(let index=0;index<files.length;index++){
        if(current!==selectionId||!back.isConnected)return;
        const file=files[index];
        const displayName=file.webkitRelativePath||file.name;
        if(!file.size||file.size>MAX_SIZE){errors.push(`${displayName}: file vuoto o maggiore di 25 MB`);continue;}
        try{
          const base64=await invoiceFileBase64(file);
          const response=await api('/api/import/preview',{method:'POST',body:{filename:file.name,base64}});
          for(const result of response.items){
            if(result.error){errors.push(`${displayName}: ${result.error}`);continue;}
            const batchDuplicate=seen.has(result.sha256);
            if(result.sha256)seen.add(result.sha256);
            entries.push({...result,fileIndex:index,entryIndex:result.index,displayName,
              duplicate:result.duplicate||batchDuplicate,
              duplicateReason:batchDuplicate?'Presente due volte nella selezione':'Documento già importato'});
            if(entries.length>MAX_DOCUMENTS){state.import=null;area.innerHTML='';status.textContent=`Troppi documenti: massimo ${MAX_DOCUMENTS} per importazione. Dividi la cartella in gruppi più piccoli.`;return;}
          }
        }catch(e){errors.push(`${displayName}: ${errorText(e)}`);}
        status.textContent=`Analisi in corso · ${index+1} di ${files.length} file…`;
      }
      if(current!==selectionId||!back.isConnected)return;
      state.import={files,entries};
      const unique=entries.filter(x=>!x.duplicate).length;
      const ignored=all.length-files.length;
      status.textContent=`${human(entries.length)} documenti rilevati · ${human(unique)} nuovi · ${human(entries.length-unique)} duplicati · ${human(errors.length)} errori${ignored?` · ${human(ignored)} altri file ignorati`:''}`;
      const fieldPreview=entry=>{
        const isXml=entry.method?.includes('XML'),defaultDirection=isXml?'issued':'received';
        const counterpart=entry.counterpart||'';
        return `<div class="importgrid" data-file-index="${entry.fileIndex}" data-entry-index="${entry.entryIndex}" data-display-name="${safe(entry.displayName)}">
          <div class="flexbetween import-document-label"><b title="${safe(entry.displayName)}">${safe(entry.displayName)}</b><span class="notch">${safe(entry.method||'Documento')}</span></div>
          ${entry.duplicate?`<div class="info warn import-full">${safe(entry.duplicateReason)} · escluso automaticamente.</div>`:''}
          <label><span>Tipo fattura</span><select name="direction" class="import-direction">${option('issued','Emessa',defaultDirection==='issued')}${option('received','Ricevuta',defaultDirection==='received')}</select></label>
          <label><span>Controparte</span><input name="counterpart" value="${safe(counterpart)}" data-issuer="${safe(entry.issuer||'')}" data-recipient="${safe(entry.recipient||'')}"></label>
          <label><span>Numero</span><input name="number" value="${safe(entry.number||'')}"></label>
          <label><span>Importo (€)</span><input name="amount" value="${safe(entry.amount||'')}"></label>
          <label><span>Data documento</span><input name="issue_date" type="date" value="${safe(entry.issue_date||'')}"></label>
          <label><span>Scadenza (facoltativa)</span><input name="due_date" type="date" value="${safe(entry.due_date||'')}"></label>
          <input name="vat_number" type="hidden" value="${safe(entry.vat_number||'')}">
          <label class="checkfield import-full"><input type="checkbox" name="skip" ${entry.duplicate?'checked':''}> Non importare questo documento</label>
          ${entry.review_required?'<p class="hint import-full">Verifica i dati prima di importare: per i PDF la lettura è indicativa.</p>':''}
        </div>`;
      };
      area.innerHTML=entries.map(fieldPreview).join('')+
        (errors.length?`<details class="import-errors"><summary>${human(errors.length)} file non analizzati correttamente</summary><ul>${errors.slice(0,30).map(e=>`<li>${safe(e)}</li>`).join('')}</ul></details>`:'');
      area.querySelectorAll('.import-direction').forEach(el=>el.addEventListener('change',()=>{
        const row=el.closest('.importgrid'),target=row.querySelector('[name="counterpart"]');
        const v=el.value==='issued'?target.dataset.recipient:target.dataset.issuer;
        if(v)target.value=v;
      }));
      const refresh=()=>{
        const active=[...area.querySelectorAll('.importgrid')].filter(r=>!r.querySelector('[name="skip"]').checked).length;
        submit.disabled=!active;
        submit.textContent=active?`Conferma e importa (${active})`:'Nessun documento nuovo';
      };
      area.querySelectorAll('[name="skip"]').forEach(el=>el.addEventListener('change',refresh));
      refresh();
    });
  }
}
function invoiceFileBase64(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=()=>reject(new Error('Impossibile leggere il documento'));
    reader.readAsDataURL(file);
  });
}

init();
})();
