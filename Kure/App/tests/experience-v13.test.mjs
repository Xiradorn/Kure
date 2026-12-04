import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,existsSync,readdirSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID} from 'node:crypto';
import {startApplication} from '../src/server/app.mjs';
import {createBackup,decryptBackup} from '../src/core/backup.mjs';
const xml=`<?xml version="1.0" encoding="UTF-8"?><FatturaElettronica><FatturaElettronicaHeader><CedentePrestatore><Anagrafica><Denominazione>Studio Demo</Denominazione></Anagrafica></CedentePrestatore><CessionarioCommittente><Anagrafica><Denominazione>Cliente prova</Denominazione></Anagrafica></CessionarioCommittente></FatturaElettronicaHeader><FatturaElettronicaBody><DatiGeneraliDocumento><Data>2026-11-15</Data><Numero>VF-013</Numero><ImportoTotaleDocumento>199.00</ImportoTotaleDocumento></DatiGeneraliDocumento></FatturaElettronicaBody></FatturaElettronica>`;

test('Kure 1.3: hero personalizzato: coordinate e zoom persistono nei Markdown',async t=>{
 const root=mkdtempSync(path.join(os.tmpdir(),'kure-v13-hero-'));const server=await startApplication({dataDir:root});t.after(async()=>{await server.stop();rmSync(root,{recursive:true,force:true});});
 let cookie='';const call=async(url,method='GET',payload)=>{const r=await fetch(server.url+url,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(payload?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined});return {status:r.status,data:await r.json().catch(()=>null),cookie:r.headers.get('set-cookie')};};
 await call('/api/setup','POST',{username:'owner',password:'MySecurePassword!2026'});
 cookie=(await call('/api/login','POST',{username:'owner',password:'MySecurePassword!2026'})).cookie.split(';')[0];
 assert.equal((await call('/api/hero','PUT',{mode:'reference',dim:23,x:13,y:78,zoom:170})).status,200);
 assert.equal((await call('/api/hero')).data.x,13);assert.equal((await call('/api/hero')).data.y,78);assert.equal((await call('/api/hero')).data.zoom,170);
 assert.equal((await call('/api/hero','PUT',{mode:'reference',zoom:251})).status,400);
 assert.equal((await call('/api/hero')).data.zoom,170);
 assert.match(readFileSync(path.join(root,'Vault','impostazioni','kure_hero_zoom.md'),'utf8'),/170/);
 assert.equal((await call('/api/hero','PUT',{mode:'vector',dim:15})).status,200);
 assert.equal((await call('/api/hero')).data.x,13);assert.equal((await call('/api/hero')).data.zoom,170);
});

test('Kure 1.3: importazione XML conserva solo MD, non copia l\'originale, SHA anti-duplicato',async t=>{
 const root=mkdtempSync(path.join(os.tmpdir(),'kure-v13-import-'));const server=await startApplication({dataDir:root});t.after(async()=>{await server.stop();rmSync(root,{recursive:true,force:true});});
 let cookie='';const call=async(url,method='GET',payload)=>{const r=await fetch(server.url+url,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(payload?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined});return {status:r.status,data:await r.json().catch(()=>null),cookie:r.headers.get('set-cookie')};};
 await call('/api/setup','POST',{username:'owner',password:'MySecurePassword!2026'});
 cookie=(await call('/api/login','POST',{username:'owner',password:'MySecurePassword!2026'})).cookie.split(';')[0];
 const encoded=Buffer.from(xml).toString('base64');
 const preview=await call('/api/import/preview','POST',{filename:'esempio.xml',base64:encoded});assert.equal(preview.status,200);assert.equal(preview.data.items.length,1);
 const parsed=preview.data.items[0];
 const payload={filename:'esempio.xml',base64:encoded,items:[{index:0,direction:'issued',number:'VF-013',counterpart:'Cliente prova',issue_date:'2026-11-15',due_date:null,amount:'199.00'}]};
 const saved=await call('/api/import/commit','POST',payload);assert.equal(saved.status,200);assert.equal(saved.data.results[0].ok,true,JSON.stringify(saved.data));
 const record=(await call('/api/invoices')).data.find(x=>x.id===saved.data.results[0].id);assert.ok(record);assert.equal(record.file_path,null);assert.match(record.file_sha256,/^[a-f0-9]{64}$/);
 const md=path.join(root,'Vault','fatture',record.id+'.md');assert.ok(existsSync(md));assert.match(readFileSync(md,'utf8'),/VF-013/);
 assert.deepEqual(readdirSync(path.join(root,'documents')),[]);
 const again=await call('/api/import/preview','POST',{filename:'esempio.xml',base64:encoded});assert.equal(again.data.items[0].duplicate,true);
 const backup=decryptBackup(createBackup({root,password:'VerySecureBackupPassword#2026'}),'VerySecureBackupPassword#2026');assert.ok(backup.files.some(f=>f.path==='Vault/fatture/'+record.id+'.md'));assert.deepEqual(backup.docs,[]);
});

test('Kure 1.3: pulizia originali legacy richiede conferma e lascia intatte le schede MD',async t=>{
 const root=mkdtempSync(path.join(os.tmpdir(),'kure-v13-clean-'));const server=await startApplication({dataDir:root});t.after(async()=>{await server.stop();rmSync(root,{recursive:true,force:true});});
 let cookie='';const call=async(url,method='GET',payload)=>{const r=await fetch(server.url+url,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(payload?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined});return {status:r.status,data:await r.json().catch(()=>null),cookie:r.headers.get('set-cookie')};};
 await call('/api/setup','POST',{username:'owner',password:'MySecurePassword!2026'});cookie=(await call('/api/login','POST',{username:'owner',password:'MySecurePassword!2026'})).cookie.split(';')[0];
 const id=randomUUID(),name=id+'.xml';const original=path.join(root,'documents',name);writeFileSync(original,xml);
 server.repo.insert('invoices',{id,direction:'issued',counterpart:'Cliente',vat_number:'',number:'L-123',issue_date:'2026-11-15',due_date:null,total_cents:15000,source:'FatturaPA XML',review_required:0,file_name:'vecchio.xml',file_sha256:null,file_path:name});server.store.flush();
 assert.equal((await call('/api/documents/cleanup','POST',{confirm:'no'})).status,400);assert.ok(existsSync(original));
 const cleaned=await call('/api/documents/cleanup','POST',{confirm:'ELIMINA ORIGINALI'});assert.equal(cleaned.status,200);assert.equal(cleaned.data.deleted,1);assert.equal(existsSync(original),false);
 assert.equal((await call('/api/invoices')).data[0].file_path,null);assert.ok(existsSync(path.join(root,'Vault','fatture',id+'.md')));
});

test('Kure 1.3 UI: swatch coerenti, hero drag e zoom, pulsanti ordinati',()=>{
 const css=readFileSync(new URL('../public/app.css',import.meta.url),'utf8');const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(js,/id="hero-crop-preview"/);assert.match(js,/id="hero-save-crop"/);assert.match(js,/setPointerCapture/);
 assert.match(js,/class="account-commandbar-buttons"/);assert.match(js,/data-theme-custom/);assert.match(css,/\.quick-colors\s*\{display:grid/);
 assert.match(css,/\.account-commandbar-buttons/);assert.match(css,/--hero-x/);
});
