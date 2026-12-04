import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {openVault,validateVaultDirectory} from '../src/core/vault.mjs';
import {createBackup,decryptBackup,restoreBackup} from '../src/core/backup.mjs';
import {startApplication} from '../src/server/app.mjs';
const password='Release-Test-Password-2026!';
const temp=t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kure-rc-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;};
function account(v,id='a'){v.repo.insert('accounts',{id,name:id,opening_cents:0,track_balance:1,archived:0});}
const tx=(id,extra={})=>({id,account_id:'a',invoice_id:null,occurred_on:'2026-11-10',amount_cents:-100,kind:'expense',category:'Test',description:'Test',transfer_group:null,...extra});
async function server(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'kure-rc-server-'));const svc=await startApplication({dataDir:root});t.after(async()=>{try{await svc.stop();}finally{fs.rmSync(root,{recursive:true,force:true});}});let cookie='';const call=async(route,method='GET',body)=>{const r=await fetch(svc.url+route,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});if(route==='/api/login'&&r.ok)cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()};};assert.equal((await call('/api/setup','POST',{username:'owner',password})).status,201);assert.equal((await call('/api/login','POST',{username:'owner',password})).status,200);return {svc,call};}
test('Audit P1: API and Vault reject changing a paid invoice direction',async t=>{
 const {svc,call}=await server(t);account(svc);svc.repo.insert('invoices',{id:'i',direction:'issued',counterpart:'Cliente',number:'1',issue_date:'2026-11-10',total_cents:100});svc.repo.insert('transactions',tx('p',{amount_cents:100,kind:'income',invoice_id:'i'}));svc.store.flush();
 assert.equal((await call('/api/invoices/i','PATCH',{direction:'received'})).status,409);assert.equal(svc.repo.get('invoices','i').direction,'issued');
 svc.repo.update('invoices','i',{direction:'received'});assert.throws(()=>svc.store.flush(),/Pagamento incoerente/);svc.store.reload();
});
test('Audit P2/P12: 10,000 movements, no truncation and no future months in selected chart',async t=>{
 const {svc,call}=await server(t);account(svc);for(let n=0;n<10000;n++)svc.repo.insert('transactions',tx('tx-'+n));svc.repo.insert('transactions',tx('future',{occurred_on:'2026-12-01'}));svc.store.flush();
 const dash=await call('/api/dashboard?period=2026-11');assert.equal(dash.data.expenses_cents,1000000);assert.equal(dash.data.categories[0].value,1000000);assert.ok(dash.data.monthly.every(m=>m.month<='2026-11'));
 const report=await call('/api/reports/summary?year=2026');assert.equal(report.data.expense,1000100);assert.equal(report.data.categories[0].value,1000100);
 assert.equal((await call('/api/transactions')).data.length,1000);assert.equal((await call('/api/transactions?offset=10000')).data.length,1);
});
test('Audit P5/P10: Windows CRLF+BOM and custom body survive edits',t=>{
 const dir=temp(t);let v=openVault(dir);account(v);v.close();const file=path.join(dir,'Vault','conti','a.md');fs.writeFileSync(file,'\uFEFF'+(fs.readFileSync(file,'utf8')+'\n## Note personali\nTesto libero.\n').replaceAll('\n','\r\n'));
 v=openVault(dir);v.repo.update('accounts','a',{name:'Rinominato'});v.close();assert.match(fs.readFileSync(file,'utf8'),/## Note personali\nTesto libero\./);assert.equal(validateVaultDirectory(dir).accounts[0].name,'Rinominato');
});
test('Audit P6: unpaired transfer, mismatch of dates, and invalid signs rejected',t=>{
 const v=openVault(temp(t));try{account(v);account(v,'b');v.flush();v.repo.insert('transactions',tx('one',{kind:'transfer'}));assert.throws(()=>v.flush(),/Giroconto/);v.reload();v.repo.insert('transactions',tx('one',{kind:'transfer',transfer_group:'g'}));v.repo.insert('transactions',tx('two',{kind:'transfer',transfer_group:'g',account_id:'b',amount_cents:100,occurred_on:'2026-11-11'}));assert.throws(()=>v.flush(),/Giroconto/);v.reload();}finally{v.close();}
});
test('Audit P3/P11: backup includes close preferences; rejects corrupt Vault before publication',t=>{
 const dir=temp(t);const v=openVault(dir);account(v);v.close();fs.writeFileSync(path.join(dir,'desktop-preferences.json'),' {"closeBehavior":"tray"} ');const backup=createBackup({root:dir,password});assert.ok(decryptBackup(backup,password).files.some(f=>f.path==='desktop-preferences.json'));const dest=path.join(temp(t),'restored');restoreBackup(backup,password,dest);assert.match(fs.readFileSync(path.join(dest,'desktop-preferences.json'),'utf8'),/tray/);assert.equal(validateVaultDirectory(dest).accounts.length,1);
 const file=path.join(dir,'Vault','conti','a.md');fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('opening_cents: 0','opening_cents: "invalid"'));assert.throws(()=>createBackup({root:dir,password}),/Conto non valido/);
});
test('Audit P9: multi-body XML preview+commit imports two separate Markdown invoices and rejects duplicate',async t=>{
 const {svc,call}=await server(t);const body=(n,amount)=>`<FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento><Numero>${n}</Numero><Data>2026-11-10</Data><ImportoTotaleDocumento>${amount}</ImportoTotaleDocumento></DatiGeneraliDocumento></DatiGenerali></FatturaElettronicaBody>`;
 const xml=`<FatturaElettronica><FatturaElettronicaHeader><CedentePrestatore><Anagrafica><Denominazione>Fornitore</Denominazione></Anagrafica></CedentePrestatore><CessionarioCommittente><Anagrafica><Denominazione>Cliente</Denominazione></Anagrafica></CessionarioCommittente></FatturaElettronicaHeader>${body('A','100.00')}${body('B','200.00')}</FatturaElettronica>`;
 const upload={filename:'multi.xml',base64:Buffer.from(xml).toString('base64')};const preview=await call('/api/import/preview','POST',upload);assert.equal(preview.data.items.length,2);assert.deepEqual(preview.data.items.map(x=>x.number),['A','B']);
 const result=await call('/api/import/commit','POST',{...upload,items:preview.data.items});assert.ok(result.data.results.every(x=>x.ok),JSON.stringify(result));assert.equal(svc.repo.count('invoices'),2);assert.equal(svc.repo.sum('invoices',x=>x.total_cents),30000);assert.deepEqual(fs.readdirSync(path.join(svc.dataDir,'documents')),[]);
 assert.ok((await call('/api/import/preview','POST',upload)).data.items.every(x=>x.duplicate));
});
test('Single writer lock across simultaneous openVault calls; reusable after close',t=>{const dir=temp(t);const v=openVault(dir);assert.throws(()=>openVault(dir),/già in uso/);v.close();const second=openVault(dir);second.close();assert.equal(fs.existsSync(path.join(dir,'.kure-writer.lock')),false);});
test('Restore rejects logically invalid authenticated legacy KUREV2 payload, leaves target untouched',async t=>{
 const crypto=await import('node:crypto'),zlib=await import('node:zlib');const dir=temp(t);const v=openVault(dir);account(v);v.close();const data=decryptBackup(createBackup({root:dir,password}),password);const bad=data.files.find(f=>f.path==='Vault/conti/a.md');bad.data=Buffer.from(Buffer.from(bad.data,'base64').toString('utf8').replace('opening_cents: 0','opening_cents: "bad"')).toString('base64');
 const salt=crypto.randomBytes(16),nonce=crypto.randomBytes(12),key=crypto.scryptSync(password,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024});const cipher=crypto.createCipheriv('aes-256-gcm',key,nonce);const encrypted=Buffer.concat([cipher.update(zlib.gzipSync(Buffer.from(JSON.stringify(data)))),cipher.final()]);const invalid=Buffer.concat([Buffer.from('KUREV2'),salt,nonce,cipher.getAuthTag(),encrypted]);const dest=path.join(temp(t),'bad-restore');assert.throws(()=>restoreBackup(invalid,password,dest),/Conto non valido/);assert.equal(fs.existsSync(dest),false);
});
test('DNS rebinding protection: non-local Host rejected',async t=>{const {svc}=await server(t);const http=await import('node:http');const code=await new Promise((resolve,reject)=>{http.get(svc.url+'/api/bootstrap',{headers:{Host:'untrusted.example'}},r=>{r.resume();resolve(r.statusCode);}).on('error',reject);});assert.equal(code,403);});
