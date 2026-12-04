/**
 * Kure Vault v2: financial records live only in Markdown files. No SQL engine,
 * SQLite database, query parser, or persistent index is used by the app.
 * The isolated legacy importer is loaded only when a pre-existing finance.db
 * must be converted once. After that startup never touches the old file.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {parseFrontmatter,validate} from './model.mjs';
import {acquireWriter} from './lock.mjs';

export const VAULT_VERSION = 1; // Same on-disk Markdown schema as v1.0.0
const schemas = [
  {table:'users',key:'id',folder:'security',private:true,columns:['id','username','password_hash','role','created_at']},
  {table:'accounts',key:'id',folder:'conti',label:'name',columns:['id','name','type','opening_cents','archived','track_balance','created_at']},
  {table:'invoices',key:'id',folder:'fatture',label:'number',columns:['id','direction','counterpart','vat_number','number','issue_date','due_date','total_cents','source','review_required','file_name','file_sha256','file_path','created_at']},
  {table:'transactions',key:'id',folder:'movimenti',label:'description',columns:['id','account_id','invoice_id','occurred_on','amount_cents','kind','category','description','tax_relevant','transfer_group','created_at']},
  {table:'bills',key:'id',folder:'scadenze',label:'title',columns:['id','title','amount_cents','due_date','category','paid','paid_on','note','created_at']},
  {table:'reserves',key:'id',folder:'accantonamenti',label:'label',columns:['id','label','amount_cents','kind','created_at']},
  {table:'settings',key:'key',folder:'impostazioni',columns:['key','value']},
  {table:'fiscal_profiles',key:'year',folder:'fisco/profili',columns:['year','coefficient','income_tax_rate','inps_rate','deductible_inps_cents','note']},
  {table:'fiscal_obligations',key:'id',folder:'fisco/obblighi',label:'title',columns:['id','tax_year','category','title','due_date','estimated_cents','confirmed_cents','f24_code','note','created_at']},
  {table:'fiscal_payments',key:'id',folder:'fisco/versamenti',columns:['id','obligation_id','transaction_id','paid_on','amount_cents','source','note','created_at']},
  {table:'audit_log',key:'id',folder:'audit',label:'action',columns:['id','user_id','action','target','at']}
];
const byTable=new Map(schemas.map(s=>[s.table,s]));
const publicSchemas=schemas.filter(s=>!s.private);
const sha=b=>createHash('sha256').update(b).digest('hex');
const clone=o=>structuredClone(o);
const fail=s=>{throw new Error('Kure Vault: '+s);};
const invalid=s=>Object.assign(new Error(s),{status:409});
const strKey=k=>String(k);
const stamp=()=>new Date().toISOString().slice(0,19).replace('T',' ');
function safeId(k){if(!/^[A-Za-z0-9_-]{1,100}$/.test(strKey(k)))fail('ID non sicuro: '+k);}
function mkdir(p){fs.mkdirSync(p,{recursive:true});}
function inside(root,rel){
 if(!rel||path.isAbsolute(rel)||rel.includes('\\')||rel.split('/').some(s=>s==='..'||s==='.'||!s))fail('Percorso non sicuro: '+rel);
 const abs=path.resolve(root,rel);
 if(!abs.startsWith(path.resolve(root)+path.sep))fail('Percorso fuori dal Vault');
 return abs;
}
function atomicWrite(file,contents){
 mkdir(path.dirname(file));
 if(fs.existsSync(file)&&fs.lstatSync(file).isSymbolicLink())fail('Collegamento simbolico non consentito');
 const tmp=file+'.'+randomUUID()+'.tmp';
 try{fs.writeFileSync(tmp,contents,{flag:'wx',mode:0o600});fs.renameSync(tmp,file);}
 finally{fs.rmSync(tmp,{force:true});}
}
function enumerate(root,{publicOnly=false}={}){
 const contents=new Map();
 function walk(folder,rel=''){
  if(!fs.existsSync(folder))return;
  for(const item of fs.readdirSync(folder,{withFileTypes:true})){
   const r=rel?rel+'/'+item.name:item.name;
   if(item.isSymbolicLink())fail('Link simbolico non consentito: '+r);
   if(item.isDirectory())walk(path.join(folder,item.name),r);
   else if(item.isFile()&&r.endsWith('.md')&&publicSchemas.some(s=>r.startsWith(s.folder+'/'))){
    const key='Vault/'+r;contents.set(key,fs.readFileSync(inside(root,key)));
   }
  }
 }
 walk(path.join(root,'Vault'));
 const users=path.join(root,'security','users.json');
 if(!publicOnly&&fs.existsSync(users)){
  if(fs.lstatSync(users).isSymbolicLink())fail('Link simbolico utenti non consentito');
  contents.set('security/users.json',fs.readFileSync(users));
 }
 return contents;
}
function relFor(spec,row){
 const id=strKey(row[spec.key]);safeId(id);
 if(spec.private)return 'security/users.json';
 const folder=spec.table==='transactions'?`${spec.folder}/${String(row.occurred_on||'').slice(0,7).replace('-','/')}`:spec.folder;
 return `Vault/${folder}/${id}.md`;
}
function render(spec,row,body){
 return ['---',`schema: ${JSON.stringify('kure.'+spec.table+'/v1')}`,
  ...Object.entries(row).map(([key,value])=>`${key}: ${JSON.stringify(value===undefined?null:value)}`),
  '---',body??['','# '+String(row[spec.label]||row.name||spec.table).replace(/[\r\n#]/g,' ').slice(0,160),'','<!-- Modifica i campi tra le due righe --- per aggiornare Kure. -->',''].join('\n')].join('\n');
}
function parse(spec,contents,rel){
 const {fields:row,body}=parseFrontmatter(contents);
 if(row.schema!=='kure.'+spec.table+'/v1')fail('Schema non supportato: '+rel);
 delete row.schema;
 if(row[spec.key]===undefined)fail('ID mancante: '+rel);
 if(Object.keys(row).some(k=>!spec.columns.includes(k)))fail('Campo sconosciuto: '+rel);
 if(relFor(spec,row)!==rel)fail('Identificativo o cartella errati: '+rel);
 return {row,body};
}
function blank(){return new Map([...byTable].map(([table])=>[table,new Map()]));}
function listOf(data,name){const m=data.get(name);if(!m)fail('Collezione sconosciuta: '+name);return [...m.values()];}

function decode(root,{publicOnly=false}={}){
 const found=enumerate(root,{publicOnly}),data=blank(),bodies=new Map();
 for(const [rel,buf] of found){
  if(rel==='security/users.json'){
   const users=JSON.parse(buf.toString('utf8'));
   if(!Array.isArray(users))fail('Archivio utenti non valido');
   for(const row of users){safeId(row.id);if(data.get('users').has(strKey(row.id)))fail('ID utente duplicato');data.get('users').set(strKey(row.id),row);}
   continue;
  }
  const s=publicSchemas.find(s=>rel.startsWith('Vault/'+s.folder+'/'));
  if(!s)fail('Documento non riconosciuto: '+rel);
  const {row:record,body}=parse(s,buf.toString('utf8'),rel);const coll=data.get(s.table);
  bodies.set(s.table+':'+strKey(record[s.key]),body);
  if(coll.has(strKey(record[s.key])))fail('ID duplicato: '+record[s.key]);
  coll.set(strKey(record[s.key]),record);
 }
 validate(data);
 return {data,bodies,hashes:new Map([...found].map(([rel,buf])=>[rel,sha(buf)]))};
}
function serialize(data,bodies=new Map()){
 const desired=new Map();
 for(const s of schemas){
  if(s.private){desired.set('security/users.json',JSON.stringify(listOf(data,s.table),null,2)+'\n');continue;}
  for(const row of listOf(data,s.table)){if(Object.keys(row).some(k=>!s.columns.includes(k)))fail('Campo sconosciuto in '+s.table);desired.set(relFor(s,row),render(s,row,bodies.get(s.table+':'+strKey(row[s.key]))));}
 }
 return desired;
}
function hashMap(data){return new Map([...data].map(([key,value])=>[key,sha(value)]));}
function sameHashes(a,b){return a.size===b.size&&[...a].every(([k,v])=>b.get(k)===v);}
function journalFile(root){return path.join(root,'security','.vault-pending.json');}
function apply(root,ops){for(const op of ops){const dest=inside(root,op.path);if(op.content===null)fs.rmSync(dest,{force:true});else atomicWrite(dest,op.content);}}
function recover(root){
 const file=journalFile(root);if(!fs.existsSync(file))return false;
 const j=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!Array.isArray(j.operations))fail('Journal di recupero non valido');
 // Commit can be replayed after an interruption, including a partially written group.
 apply(root,j.operations);fs.rmSync(file,{force:true});return true;
}
function prepareDefaults(data){
 const set=data.get('settings');
 const defaults={plan_income_cents:270000,plan_fiscal_cents:95000,plan_living_cents:110000,plan_saving_cents:65000,emergency_current_cents:200000,emergency_goal_cents:750000,lan_port:8787};
 for(const [key,value] of Object.entries(defaults))if(!set.has(key))set.set(key,{key,value:strKey(value)});
 const year=new Date().getFullYear();
 if(!data.get('fiscal_profiles').has(strKey(year)))data.get('fiscal_profiles').set(strKey(year),{year,coefficient:78,income_tax_rate:15,inps_rate:26.07,deductible_inps_cents:0,note:''});
}
// Read-only logical validation: never initializes or recovers a Vault.
export function validateVaultDirectory(root,{publicOnly=false}={}){
 const manifest=path.join(root,'Vault','.kure-vault.json');
 if(!fs.existsSync(manifest)||JSON.parse(fs.readFileSync(manifest,'utf8')).version!==VAULT_VERSION)fail('Manifesto Vault mancante o non supportato');
 if(fs.existsSync(journalFile(root)))fail('Commit in corso o da recuperare: riprovare a Kure chiuso');
 const loaded=decode(root,{publicOnly});
 if(!sameHashes(loaded.hashes,hashMap(enumerate(root,{publicOnly})))||fs.existsSync(journalFile(root)))fail('Vault modificato durante la lettura');
 return Object.fromEntries([...loaded.data].filter(([key])=>!publicOnly||key!=='users').map(([key,rows])=>[key,[...rows.values()]]));
}
export function openVault(root){
 const release=acquireWriter(root);
 try{return openVaultOwned(root,release);}catch(e){release();throw e;}
}
function openVaultOwned(root,release){
 mkdir(root);for(const dir of ['Vault','security','documents','backups'])mkdir(path.join(root,dir));
 const recovered=recover(root),manifest=path.join(root,'Vault','.kure-vault.json');
 const initializing=!fs.existsSync(manifest);
 if(initializing && enumerate(root).size)fail('Vault esistente senza manifesto: recuperare il manifesto per evitare perdita di dati');
 let migrated=false;let data=blank();let hashes=new Map(),baseline=new Map(),bodies=new Map(),sessions=new Map(),closed=false;
 if(initializing){
  // Old SQLite is only touched when a legacy database exists AND no Vault has ever been initialized.
  if(fs.existsSync(path.join(root,'finance.db'))){
   // Migration is deliberately isolated from the normal runtime; this module
   // never imports SQLite or constructs an SQL engine.
   // The executable Node.js runtime includes the one-time legacy importer.
   const migration=awaitLegacy(root);
   data=migration;migrated=true;
  }else prepareDefaults(data);
  const readme=path.join(root,'Vault','README.md');
  if(!fs.existsSync(readme))atomicWrite(readme,'# Kure Vault\n\nConti, movimenti, fatture e impostazioni sono file Markdown.\nModifica i frontmatter YAML con Kure chiuso. Non cambiare gli ID.\n');
  const agent=path.join(root,'Vault','AGENTS.md');
  if(!fs.existsSync(agent))atomicWrite(agent,'# Kure — Regole per Codex\n\n- I Markdown nel Vault sono l’unica fonte dei dati finanziari.\n- Importi in centesimi interi. Gli ID non vanno modificati.\n- Non registrare o cancellare movimenti senza conferma.\n- Non leggere security/ o inviare informazioni a servizi esterni.\n- Con Kure aperto non modificare i file del Vault da altri editor.\n');
  const knowledge=path.join(root,'Vault','knowledge','README.md');
  if(!fs.existsSync(knowledge))atomicWrite(knowledge,'# Note personali\n\nLe note libere non modificano la contabilità.\n');
  validate(data);const initial=serialize(data);const operations=[...initial].map(([p,v])=>({path:p,content:v}));
  operations.push({path:'Vault/.kure-vault.json',content:JSON.stringify({version:VAULT_VERSION,created_at:new Date().toISOString(),legacy_sqlite_imported:migrated},null,2)+'\n'});
  atomicWrite(journalFile(root),JSON.stringify({operations}));apply(root,operations);fs.rmSync(journalFile(root),{force:true});
  hashes=hashMap(enumerate(root));baseline=initial;
 }else{
  const cfg=JSON.parse(fs.readFileSync(manifest,'utf8'));
  if(cfg.version!==VAULT_VERSION)fail('Versione Vault non riconosciuta');
  ({data,hashes,bodies}=decode(root));baseline=serialize(data,bodies);
 }
 function known(table){const s=byTable.get(table);if(!s&&table!=='sessions')fail('Collezione sconosciuta: '+table);return s;}
 function fetch(table){known(table);return table==='sessions'?[...sessions.values()]:listOf(data,table);}
 const repo={
  list(table){return clone(fetch(table));},
  get(table,key){known(table);const r=table==='sessions'?sessions.get(strKey(key)):data.get(table).get(strKey(key));return r?clone(r):null;},
  find(table,predicate){return repo.list(table).find(predicate)||null;},
  filter(table,predicate){return repo.list(table).filter(predicate);},
  count(table,predicate=()=>true){return fetch(table).filter(predicate).length;},
  sum(table,mapper,predicate=()=>true){return fetch(table).filter(predicate).reduce((s,row)=>s+mapper(row),0);},
  insert(table,row){
   const s=known(table);const key=table==='sessions'?'token_hash':s.key;
   const record=clone(row),id=strKey(record[key]);safeId(id);
   const target=table==='sessions'?sessions:data.get(table);
   if(target.has(id))throw invalid(`${table}: ID duplicato`);
   if(table==='users'&&repo.find('users',u=>u.username.toLowerCase()===String(record.username).toLowerCase()))throw invalid('Nome utente già esistente');
   if(table==='invoices'&&record.file_sha256&&repo.find('invoices',v=>v.file_sha256===record.file_sha256))throw invalid('Fattura duplicata');
   if(table==='fiscal_obligations'&&repo.find(table,r=>r.tax_year===record.tax_year&&r.category===record.category&&r.title===record.title&&r.due_date===record.due_date))throw invalid('Scadenza fiscale duplicata');
   if(!s?.columns.includes('created_at')&&record.created_at!==undefined)delete record.created_at;
   if(s?.columns.includes('created_at')&&!record.created_at)record.created_at=stamp();
   if(s?.columns.includes('at')&&!record.at)record.at=stamp();
   if(table==='sessions'&&!record.created_at)record.created_at=Date.now();
   target.set(id,record);return clone(record);
  },
  update(table,id,patch){
   known(table);const target=table==='sessions'?sessions:data.get(table);const prev=target.get(strKey(id));if(!prev)return false;
   const key=table==='sessions'?'token_hash':byTable.get(table).key;
   if(Object.hasOwn(patch,key)&&strKey(patch[key])!==strKey(id))fail('ID non modificabile');
   target.set(strKey(id),{...prev,...clone(patch)});return true;
  },
  remove(table,id){known(table);return (table==='sessions'?sessions:data.get(table)).delete(strKey(id));},
  deleteWhere(table,predicate){let count=0;for(const row of fetch(table)){if(predicate(row)){repo.remove(table,row[table==='sessions'?'token_hash':known(table).key]);count++;}}return count;},
  upsert(table,row){known(table);const id=row[byTable.get(table).key];return repo.get(table,id)?repo.update(table,id,row):repo.insert(table,row);}
 };
 let transactionDepth=0;
 function transaction(fn){
  if(transactionDepth)return fn();
  const snapshot=clone(data),sess=clone(sessions);transactionDepth++;
  try{const result=fn();validate(data);return result;}
  catch(e){data=snapshot;sessions=sess;throw e;}
  finally{transactionDepth--;}
 }
 function audit(user,action,target=''){repo.insert('audit_log',{id:randomUUID(),user_id:user?.id||null,action,target:String(target).slice(0,180)});}
 function flush(){
  if(closed)fail('Archivio chiuso');
  validate(data);const desired=serialize(data,bodies),ops=[];
  for(const [file,value] of desired)if(baseline.get(file)!==value)ops.push({path:file,content:value});
  for(const file of baseline.keys())if(!desired.has(file))ops.push({path:file,content:null});
  if(!ops.length)return 0;
  if(!sameHashes(hashMap(enumerate(root)),hashes))fail('File modificati da un altro programma: riavviare o ricaricare il Vault prima di continuare');
  atomicWrite(journalFile(root),JSON.stringify({operations:ops}));apply(root,ops);fs.rmSync(journalFile(root),{force:true});
  const expected=new Map(hashes);for(const op of ops){if(op.content===null)expected.delete(op.path);else expected.set(op.path,sha(op.content));}
  const committed=decode(root);if(!sameHashes(expected,committed.hashes))fail('Modifica esterna durante il commit: ricaricare il Vault');
  bodies=committed.bodies;baseline=serialize(data,bodies);hashes=committed.hashes;return ops.length;
 }
 function rollbackPending(){
  // Roll back only in-memory changes rejected by input validation or flush failure.
  const fromFiles=decode(root);data=fromFiles.data;hashes=fromFiles.hashes;bodies=fromFiles.bodies;baseline=serialize(data,bodies);
 }
 function reload(){if(closed)fail('Archivio chiuso');const loaded=decode(root);data=loaded.data;hashes=loaded.hashes;bodies=loaded.bodies;baseline=serialize(data,bodies);for(const [key,s] of sessions)if(!repo.get('users',s.user_id))sessions.delete(key);return {documents:hashes.size};}
 function status(){return {format:'markdown-vault',engine:'javascript-only',version:VAULT_VERSION,path:path.join(root,'Vault'),legacy_sqlite_present:fs.existsSync(path.join(root,'finance.db')),migration_performed:migrated,recovered,external_changes:!sameHashes(hashMap(enumerate(root)),hashes),documents:[...hashes.keys()].filter(p=>p.endsWith('.md')).length,entities:Object.fromEntries(publicSchemas.map(s=>[s.table,repo.count(s.table)]))};}
 function close(){if(!closed){try{flush();}finally{closed=true;sessions.clear();release();}}}
 return {repo,root,transaction,audit,flush,rollbackPending,reload,status,close};
}
// A dedicated migration tool is loaded synchronously only if necessary.
// Implemented using createRequire to keep daily application startup SQL-free.
import {createRequire} from 'node:module';
function awaitLegacy(root){return createRequire(import.meta.url)('./legacy-import.cjs').readLegacy(root);}
