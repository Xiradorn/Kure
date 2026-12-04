import {parseMarkdown,dateOf,kindOf,moneyCents,monthTotals,balances,uniqueRows} from './kure-model.js';
const $=sel=>document.querySelector(sel);
const demo=[
 {name:'Supermercato',occurred_on:'2026-11-14',kind:'expense',amount_cents:-4580,category:'alimentari'},
 {name:'Compenso',occurred_on:'2026-11-14',kind:'income',amount_cents:270000,category:'lavoro'},
 {name:'Trasporti',occurred_on:'2026-11-12',kind:'expense',amount_cents:-3200,category:'mobilità'}
];
let records=demo.map(fields=>({fields,body:''})),accounts=[],mode='demo';
const money=n=>(n/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(){
 const month=$('#month').value, q=$('#query').value.toLowerCase();
 const current=records.filter(r=>dateOf(r).startsWith(month));
 const totals=monthTotals(current,month);
 $('#income').textContent=money(totals.income);
 $('#expense').textContent=money(totals.expense);
 $('#net').textContent=money(totals.net);
 const matching=current.filter(r=>(JSON.stringify(r.fields)+' '+r.body).toLowerCase().includes(q));
 $('#count').textContent=matching.length;
 $('#transactions').innerHTML=matching.length?matching.sort((a,b)=>dateOf(b).localeCompare(dateOf(a))).slice(0,100).map(row=>{
  const f=row.fields,kind=kindOf(row),value=moneyCents(row),sign=kind==='expense'?'−':kind==='income'?'+':'';
  const title=f.name??f.description??f.descrizione??(row.body.split('\n').find(x=>x.startsWith('# '))?.slice(2))??f.id??'Movimento';
  const style=kind==='expense'?'negative':kind==='income'?'positive':'';
  const amount=value===null?'—':(sign+money(Math.abs(value)));
  return `<div class="transaction"><div><div class="name">${esc(title)}</div><div class="meta">${esc(dateOf(row))} · ${esc(f.category??f.categoria??'—')}</div></div><div class="amount ${style}">${esc(amount)}</div></div>`;
 }).join(''):'<p class="empty">Nessun movimento per questo mese</p>';
 $('#accountsCount').textContent=accounts.length;
 const sums=balances(accounts,records);
 $('#accounts').innerHTML=sums.length?sums.map(a=>`<div class="account">${esc(a.name)}<span>${a.archived?'Archiviato · '+esc(money(a.balance)):a.trackBalance?esc(money(a.balance)):'Saldo escluso'}</span></div>`).join(''):'<p class="empty">Importa file conto .md per visualizzarli</p>';
 $('#environment').textContent=mode==='demo'?'MODALITÀ DEMO':'VAULT IMPORTATO · SOLO LETTURA';
}
$('#month').value=new Date().toISOString().slice(0,7);
if(new Date().getFullYear()===2026&&mode==='demo')$('#month').value='2026-11';
$('#query').addEventListener('input',render);$('#month').addEventListener('change',render);
$('#import').addEventListener('click',()=>$('#files').click());$('#chooseFolder').addEventListener('click',()=>$('#folder').click());
async function importFiles(list){
 const imported=[];
 for(const file of Array.from(list||[])){
  if(!file.name.toLowerCase().endsWith('.md')||file.size>1_000_000)continue;
  const doc=parseMarkdown(await file.text());if(!doc)continue;
  const p=(file.webkitRelativePath||file.name).replaceAll('\\','/');
  // Private files and user credentials are explicitly forbidden, including a full-folder import.
  if(/(^|\/)(security|users|sessions|audit)(\/|$)/i.test(p))continue;
  imported.push({...doc,path:p});
 }
 if(imported.length){
  let unique;try{unique=uniqueRows(imported);}catch(e){alert(e.message);return;}
  accounts=unique.filter(r=>/(^|\/)conti\//.test(r.path)||r.fields.schema==='kure.accounts/v1');
  records=unique.filter(r=>/(^|\/)movimenti\//.test(r.path)||r.fields.schema==='kure.transactions/v1');
  const dates=records.map(r=>dateOf(r).slice(0,7)).filter(m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m));
  if(dates.length)$('#month').value=dates.sort().at(-1);
  mode='import';render();
  alert(`Importati ${imported.length} file .md in sola lettura. Non sono state apportate modifiche ai file.`);
 }else alert('Nessun file .md finanziario valido trovato. Non sono stati letti file di sicurezza.');
}
for(const el of [$('#files'),$('#folder')])el.addEventListener('change',async()=>{await importFiles(el.files);el.value='';});
$('#theme').addEventListener('click',()=>{document.body.classList.toggle('light');$('#theme').textContent=document.body.classList.contains('light')?'☀':'☾';});
render();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
