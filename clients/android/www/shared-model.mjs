// Kure shared financial model. No filesystem, network or platform dependencies.
const fail=s=>{throw new Error('Kure Vault: '+s);};
const invalid=s=>Object.assign(new Error(s),{status:409});
const strKey=k=>String(k);
function listOf(data,name){return [...(data.get(name)?.values()||[])];}
export function validDate(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
export function parseFrontmatter(text){
 const normalized=text.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
 if(!normalized.startsWith('---\n'))fail('Frontmatter assente');
 const end=normalized.indexOf('\n---\n',4);if(end<0)fail('Frontmatter incompleto');
 const fields=Object.create(null);
 for(const line of normalized.slice(4,end).split('\n')){
  if(!line.trim()||line.trim().startsWith('#'))continue;
  const m=/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(line);if(!m)fail('Frontmatter non valido');
  if(Object.hasOwn(fields,m[1]))fail('Proprietà duplicata: '+m[1]);
  try{fields[m[1]]=JSON.parse(m[2]);}catch{if(/^[\w./ -]+$/.test(m[2]))fields[m[1]]=m[2];else fail('Valore non valido: '+m[1]);}
 }
 return {fields:{...fields},body:normalized.slice(end+5)};
}
export function uniqueRows(rows){const ids=new Map(),out=[];for(const row of rows){const f=row.fields;const id=f.id??f.year;if(id===undefined||id===null){out.push(row);continue;}const key=String(f.schema||'')+':'+id;const signature=JSON.stringify(Object.entries(f).sort(([a],[b])=>a.localeCompare(b)));if(ids.has(key)){if(ids.get(key)!==signature)fail('Conflitto tra copie dello stesso ID: '+id);continue;}ids.set(key,signature);out.push(row);}return out;}
export function categoryTotals(rows){const result=new Map();for(const t of rows){if(t.kind==='expense'){const key=t.category||'Altro';result.set(key,(result.get(key)||0)-t.amount_cents);}}return [...result].map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value);}
export function periodTotals(rows,period){let income=0,expense=0;for(const t of rows){if(!String(t.occurred_on).startsWith(period))continue;if(t.kind==='income')income+=t.amount_cents;else if(t.kind==='expense')expense-=t.amount_cents;}return {income,expense,net:income-expense};}
export function validate(data){
 const get=(name,id)=>data.get(name)?.get(strKey(id));
 const unique=(name,key)=>{
  const set=new Set();for(const row of listOf(data,name)){
   const v=row[key];if(v===null||v===undefined)continue;
   const k=strKey(v).toLowerCase();if(set.has(k))throw invalid(`Valore duplicato: ${name}.${key}`);set.add(k);
  }
 };
 unique('users','username');unique('invoices','file_sha256');
 const invoiceTotals=new Map();
 for(const i of listOf(data,'invoices')){
  if(!['issued','received'].includes(i.direction)||!Number.isSafeInteger(i.total_cents)||i.total_cents<0||!validDate(i.issue_date)||(i.due_date&&!validDate(i.due_date)))fail('Fattura non valida: '+i.id);
 }
 for(const u of listOf(data,'users'))if(!['owner','editor','viewer'].includes(u.role)||typeof u.username!=='string')fail('Utente non valido: '+u.id);
 for(const a of listOf(data,'accounts')){
  if(typeof a.name!=='string'||!Number.isSafeInteger(a.opening_cents)||![0,1].includes(Number(a.track_balance??1)))fail('Conto non valido: '+a.id);
 }
 for(const t of listOf(data,'transactions')){
  if(!get('accounts',t.account_id))fail('Movimento senza conto: '+t.id);
  if(!validDate(t.occurred_on))fail('Data movimento non valida: '+t.id);
  if(t.invoice_id){const i=get('invoices',t.invoice_id);if(!i)fail('Movimento con fattura mancante: '+t.id);
   if(t.kind!==(i.direction==='issued'?'income':'expense'))fail('Pagamento incoerente con fattura: '+t.id);
   invoiceTotals.set(i.id,(invoiceTotals.get(i.id)||0)+Math.abs(t.amount_cents));}
  if((t.kind==='transfer')!==Boolean(t.transfer_group))fail('Giroconto senza gruppo o gruppo non valido: '+t.id);
  if(!Number.isSafeInteger(t.amount_cents)||t.amount_cents===0)fail('Importo movimento non valido: '+t.id);
  if((t.kind==='income'&&t.amount_cents<=0)||(t.kind==='expense'&&t.amount_cents>=0)||!['income','expense','transfer'].includes(t.kind))fail('Tipo movimento non valido: '+t.id);
 }
 for(const [id,total] of invoiceTotals)if(!Number.isSafeInteger(total)||total>get('invoices',id).total_cents)fail('Pagamenti superiori alla fattura: '+id);
 for(const p of listOf(data,'fiscal_payments')){
  if(!get('fiscal_obligations',p.obligation_id)||!get('transactions',p.transaction_id))fail('Versamento F24 non collegato: '+p.id);
  if(!Number.isSafeInteger(p.amount_cents)||p.amount_cents<=0)fail('Versamento F24 non valido: '+p.id);
 }
 const paymentAllocation=new Map();
 for(const p of listOf(data,'fiscal_payments')){
  const t=get('transactions',p.transaction_id);
  if(t.kind!=='expense')fail('Versamento F24 non collegato a una spesa');
  paymentAllocation.set(t.id,(paymentAllocation.get(t.id)||0)+p.amount_cents);
 }
 for(const [id,sum] of paymentAllocation)if(sum>Math.abs(get('transactions',id).amount_cents))fail('Versamenti F24 superiori al movimento: '+id);
 for(const o of listOf(data,'fiscal_obligations'))if(o.confirmed_cents!==null&&o.confirmed_cents!==undefined){
  const paid=listOf(data,'fiscal_payments').filter(p=>p.obligation_id===o.id).reduce((s,p)=>s+p.amount_cents,0);
  if(paid>o.confirmed_cents)fail('Versamenti superiori alla scadenza: '+o.id);
 }
 const transfers=new Map();
 for(const t of listOf(data,'transactions'))if(t.transfer_group){
  if(!transfers.has(t.transfer_group))transfers.set(t.transfer_group,[]);transfers.get(t.transfer_group).push(t);
 }
 for(const [g,ts] of transfers)if(ts.length!==2||ts[0].amount_cents+ts[1].amount_cents!==0||ts[0].account_id===ts[1].account_id||ts[0].occurred_on!==ts[1].occurred_on||ts.some(t=>t.kind!=='transfer'||t.invoice_id))fail('Giroconto non bilanciato: '+g);
}
// Current balances, signed cents, with archival and explicit exclusion preserved.
export function accountStats(accounts,transactions){
 const counts=new Map(),balances=new Map();
 for(const a of accounts){balances.set(a.id,a.opening_cents);counts.set(a.id,0);}
 for(const t of transactions){if(!balances.has(t.account_id))continue;balances.set(t.account_id,balances.get(t.account_id)+t.amount_cents);counts.set(t.account_id,counts.get(t.account_id)+1);}
 return accounts.map(a=>({...a,archived:!!a.archived,track_balance:a.track_balance===undefined?1:Number(a.track_balance),balance_cents:balances.get(a.id),movements_count:counts.get(a.id)}));
}
