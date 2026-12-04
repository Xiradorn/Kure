import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {startApplication} from '../src/server/app.mjs';
import {openVault} from '../src/core/vault.mjs';
import {createBackup,decryptBackup,restoreBackup} from '../src/core/backup.mjs';
const {fixture}=createRequire(import.meta.url)('./legacy-fixture.cjs');
const fresh=()=>fs.mkdtempSync(path.join(os.tmpdir(),'kure-vault-'));
const password='PasswordPersonaleDiProva#2026';
async function apiClient(service){
 let cookie='';
 return async function call(route,method='GET',value){
  const response=await fetch(service.url+route,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(value!==undefined?{'Content-Type':'application/json'}:{})},body:value===undefined?undefined:JSON.stringify(value)});
  const data=await response.json();if(route==='/api/login'&&response.ok)cookie=response.headers.get('set-cookie')?.split(';')[0]||'';
  return {status:response.status,data};
 };
}
test('Vault unico archivio: riavvio, saldo, API CRUD e frontmatter Codex',async()=>{
 const root=fresh();let service;
 try{
  service=await startApplication({dataDir:root});let call=await apiClient(service);
  assert.equal((await call('/api/setup','POST',{username:'kure',password})).status,201);
  assert.equal((await call('/api/login','POST',{username:'kure',password})).status,200);
  let r=await call('/api/accounts','POST',{name:'Conto principale',type:'bank',opening:'200,00'});
  assert.equal(r.status,201);const id=r.data.id;
  r=await call('/api/transactions','POST',{account_id:id,kind:'expense',amount:'14,32',description:'Spesa di oggi',occurred_on:'2026-11-14',category:'Alimentari'});
  assert.equal(r.status,201);const tx=r.data.id;
  assert.equal((await call('/api/dashboard')).data.total_cents,18568);
  const dir=path.join(root,'Vault');assert.ok(!fs.existsSync(path.join(root,'finance.db')));
  assert.ok(fs.existsSync(path.join(dir,'AGENTS.md')));
  assert.ok(fs.existsSync(path.join(dir,'conti',id+'.md')));
  assert.match(fs.readFileSync(path.join(dir,'movimenti','2026','11',tx+'.md'),'utf8'),/amount_cents: -1432/);
  assert.equal((await call('/api/vault/status')).data.engine,'javascript-only');
  await service.stop();service=null;
  service=await startApplication({dataDir:root});call=await apiClient(service);
  assert.equal((await call('/api/login','POST',{username:'kure',password})).status,200);
  assert.equal((await call('/api/dashboard')).data.total_cents,18568);
  assert.equal((await call('/api/transactions')).data.length,1);
  await service.stop();service=null;
  const mdFile=path.join(dir,'conti',id+'.md');
  fs.writeFileSync(mdFile,fs.readFileSync(mdFile,'utf8').replace('opening_cents: 20000','opening_cents: 21000'));
  service=await startApplication({dataDir:root});call=await apiClient(service);
  assert.equal((await call('/api/login','POST',{username:'kure',password})).status,200);
  assert.equal((await call('/api/dashboard')).data.total_cents,19568);
 }finally{if(service)await service.stop();fs.rmSync(root,{recursive:true,force:true});}
});
test('Migrazione legacy SQLite isolata: vecchio finance.db originale resta identico',()=>{
 const root=fresh();try{
  const db=fixture(root);
  db.prepare("INSERT INTO accounts(id,name,opening_cents) VALUES(?,?,?)").run('bank-one','Conto storico',123000);
  db.prepare("INSERT INTO transactions(id,account_id,occurred_on,amount_cents,kind,description) VALUES(?,?,?,?,?,?)").run('tx-legacy','bank-one','2026-11-01',-4300,'expense','Spesa storica');
  db.prepare("INSERT INTO invoices(id,direction,counterpart,number,issue_date,total_cents) VALUES(?,?,?,?,?,?)").run('invoice1','issued','Cliente test','FT-01','2026-11-02',42000);
  db.close();const original=fs.readFileSync(path.join(root,'finance.db'));
  let v=openVault(root);assert.equal(v.status().migration_performed,true);
  assert.equal(v.repo.count('transactions'),1);
  assert.equal(v.repo.get('accounts','bank-one').name,'Conto storico');
  assert.equal(v.repo.get('invoices','invoice1').number,'FT-01');
  v.repo.update('accounts','bank-one',{opening_cents:130000});v.flush();v.close();
  assert.deepEqual(fs.readFileSync(path.join(root,'finance.db')),original);
  v=openVault(root);assert.equal(v.repo.get('accounts','bank-one').opening_cents,130000);
  assert.equal(v.status().migration_performed,false,'il convertitore non viene caricato nuovamente');v.close();
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('Conflitti Markdown: modifiche esterne rilevate e ricaricamento senza perdere la memoria valida',()=>{
 const root=fresh();try{
  const v=openVault(root),id=randomUUID();
  v.repo.insert('accounts',{id,name:'Bank',opening_cents:10000,track_balance:1,archived:0});v.flush();
  const md=path.join(root,'Vault','conti',id+'.md');
  fs.writeFileSync(md,fs.readFileSync(md,'utf8').replace('opening_cents: 10000','opening_cents: 19000'));
  assert.equal(v.status().external_changes,true);
  v.repo.update('accounts',id,{name:'Changed in UI'});
  assert.throws(()=>v.flush(),/modificati da un altro programma/);
  assert.equal(v.reload().documents>0,true);assert.equal(v.repo.get('accounts',id).opening_cents,19000);
  v.repo.update('accounts',id,{name:'Updated'});v.flush();
  const saved=fs.readFileSync(md,'utf8');
  fs.writeFileSync(md,'---\nschema: "kure.accounts/v1"\nname: "Invalid"\n---\n');
  assert.throws(()=>v.reload(),/ID mancante/);
  assert.equal(v.repo.get('accounts',id).name,'Updated');
  fs.writeFileSync(md,saved);v.reload();v.close();
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('Backup cifrato include solo Markdown, hero e credenziali; esclude originali importati',()=>{
 const root=fresh(),dest=fresh();let v;
 try{
  v=openVault(root);v.repo.insert('accounts',{id:'a1',name:'Principale',opening_cents:25000,track_balance:1,archived:0});v.flush();
  fs.writeFileSync(path.join(root,'documents','12345678-1234-1234-1234-123456789abc.xml'),'<xml />');
  const blob=createBackup({root,password});assert.equal(blob.subarray(0,6).toString(),'KUREV2');
  assert.equal(decryptBackup(blob,password).docs.length,0);
  assert.throws(()=>decryptBackup(blob,'wrongPasswordWithoutAccents#2026'));
  fs.rmSync(dest,{recursive:true,force:true});
  const result=restoreBackup(blob,password,dest);assert.equal(result.format,'markdown-vault');
  assert.ok(!fs.existsSync(path.join(dest,'finance.db')));
  v.close();v=openVault(dest);assert.equal(v.repo.get('accounts','a1').opening_cents,25000);
 }finally{if(v)v.close();fs.rmSync(root,{recursive:true,force:true});fs.rmSync(dest,{recursive:true,force:true});}
});
test('Giroconti e F24: integrità contabile senza engine SQL',()=>{
 const root=fresh();let v;
 try{
  v=openVault(root);const a=randomUUID(),b=randomUUID(),g=randomUUID(),p=randomUUID(),o=randomUUID(),pay=randomUUID();
  v.repo.insert('accounts',{id:a,name:'Banca',opening_cents:100000,track_balance:1,archived:0});
  v.repo.insert('accounts',{id:b,name:'Contanti',opening_cents:1000,track_balance:1,archived:0});
  const tx1=randomUUID(),tx2=randomUUID();
  v.repo.insert('transactions',{id:tx1,account_id:a,occurred_on:'2026-11-14',amount_cents:-5000,kind:'transfer',category:'Giroconto',description:'Banca → contanti',transfer_group:g});
  v.repo.insert('transactions',{id:tx2,account_id:b,occurred_on:'2026-11-14',amount_cents:5000,kind:'transfer',category:'Giroconto',description:'Banca → contanti',transfer_group:g});
  v.repo.insert('fiscal_obligations',{id:o,tax_year:2026,category:'balance',title:'Imposta personale',due_date:'2026-12-02',estimated_cents:10000,confirmed_cents:null});
  v.repo.insert('transactions',{id:p,account_id:a,occurred_on:'2026-11-14',amount_cents:-10000,kind:'expense',category:'F24',description:'Pagamento imposta'});
  v.repo.insert('fiscal_payments',{id:pay,obligation_id:o,transaction_id:p,paid_on:'2026-11-14',amount_cents:10000,source:'existing'});
  v.flush();v.close();v=openVault(root);
  assert.equal(v.repo.sum('transactions',t=>t.amount_cents,t=>t.transfer_group===g),0);
  assert.equal(v.repo.count('fiscal_payments'),1);
  assert.ok(fs.existsSync(path.join(root,'Vault','fisco','versamenti',pay+'.md')));
  assert.equal(v.status().engine,'javascript-only');v.close();v=null;
 }finally{if(v)v.close();fs.rmSync(root,{recursive:true,force:true});}
});
test('Journal di recupero: replay atomico prima del caricamento MD',()=>{
 const root=fresh();try{
  let v=openVault(root);v.close();
  const file='Vault/conti/recovered.md';const content='---\nschema: "kure.accounts/v1"\nid: "recovered"\nname: "Ripristinato"\nopening_cents: 6500\n---\n\n# Ripristinato\n';
  fs.writeFileSync(path.join(root,'security','.vault-pending.json'),JSON.stringify({operations:[{path:file,content}]}));
  v=openVault(root);assert.equal(v.status().recovered,true);assert.equal(v.repo.get('accounts','recovered').opening_cents,6500);
  assert.ok(!fs.existsSync(path.join(root,'security','.vault-pending.json')));v.close();
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
