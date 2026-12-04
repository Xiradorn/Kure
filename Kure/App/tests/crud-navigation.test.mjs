import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {startApplication} from '../src/server/app.mjs';

test('Kure 0.7.0 CRUD conti/movimenti, filtri e desktop preferences persistenti',async t=>{
 const tmp=mkdtempSync(path.join(os.tmpdir(),'kure-07-'));
 const service=await startApplication({dataDir:tmp});let cookie='';
 t.after(async()=>{await service.stop();rmSync(tmp,{recursive:true,force:true});});
 const call=async(pathname,method='GET',b)=>{const r=await fetch(service.url+pathname,{method,headers:{...(cookie?{'Cookie':cookie}:{}),...(b!==undefined?{'Content-Type':'application/json'}:{})},body:b===undefined?undefined:JSON.stringify(b)});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')};};
 assert.equal((await call('/api/setup','POST',{username:'Owner',password:'PasswordQuestaMoltoForte2026!'})).status,201);
 let x=await call('/api/login','POST',{username:'Owner',password:'PasswordQuestaMoltoForte2026!'});cookie=x.cookie.split(';')[0];
 assert.equal((await call('/api/desktop-preferences')).data.closeBehavior,'quit');
 assert.equal((await call('/api/desktop-preferences','PUT',{closeBehavior:'tray'})).status,200);
 assert.equal(JSON.parse(readFileSync(path.join(tmp,'desktop-preferences.json'))).closeBehavior,'tray');
 assert.equal((await call('/api/desktop-preferences','PUT',{closeBehavior:'invalid'})).status,400);
 x=await call('/api/accounts','POST',{name:'Riserva descrittiva',type:'other',track_balance:false});assert.equal(x.status,201);const passive=x.data.id;
 x=await call('/api/accounts','POST',{name:'Banca',type:'bank',opening:'1000'});const bank=x.data.id;
 assert.equal((await call('/api/dashboard')).data.total_cents,100000);
 assert.equal((await call('/api/accounts/'+bank,'PATCH',{name:'Banca nuova',opening:'1200',type:'bank',track_balance:true})).status,200);
 x=await call('/api/transactions','POST',{account_id:bank,occurred_on:'2026-11-12',kind:'expense',amount:'20',category:'Casa',description:'Spesa bolletta'});
 const tx=x.data.id;assert.equal(x.status,201);
 x=await call('/api/transactions','POST',{account_id:bank,occurred_on:'2026-11-13',kind:'income',amount:'100',category:'Lavoro',description:'Compenso test'});
 assert.equal(x.status,201);
 x=await call('/api/transactions?kind=expense&from=2026-11-01&to=2026-11-30&account_id='+bank+'&q=bolletta');assert.equal(x.data.length,1);assert.equal(x.data[0].id,tx);
 x=await call('/api/transactions/'+tx,'PATCH',{amount:'30',category:'Utenze',description:'Bolletta aggiornata',tax_relevant:false});assert.equal(x.status,200);
 assert.equal((await call('/api/transactions?kind=expense&category=Utenze')).data[0].amount_cents,-3000);
 assert.equal((await call('/api/accounts/'+bank,'DELETE',{confirm_name:'Banca nuova'})).status,409);
 assert.equal((await call('/api/accounts/'+bank,'PATCH',{archived:true})).status,200);
 assert.equal((await call('/api/dashboard')).data.total_cents,0);
 assert.equal((await call('/api/accounts/'+bank,'PATCH',{archived:false})).status,200);
 assert.equal((await call('/api/accounts/'+bank,'DELETE',{confirm_name:'Banca nuova',delete_movements:true})).status,200);
 assert.equal((await call('/api/accounts')).data.some(a=>a.id===bank),false);
 assert.equal((await call('/api/transactions')).data.length,0);
 assert.equal((await call('/api/accounts/'+passive,'DELETE',{confirm_name:'Riserva descrittiva'})).status,200);
 assert.equal((await call('/api/desktop-preferences','PUT',{closeBehavior:'quit'})).status,200);
 assert.equal((await call('/api/desktop-preferences')).data.closeBehavior,'quit');
});

test('Kure UI ha sidebar comprimibile, filtri e comportamento X',()=>{
 const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../public/app.css',import.meta.url),'utf8');
 for(const key of ['sidebar-collapsed','transactions-filter','data-edit-account','data-edit-transaction','data-archive-account','data-delete-account','close-behavior'])assert.ok(js.includes(key),key);
 assert.match(css,/\.layout\.sidebar-collapsed/);
 const electron=readFileSync(new URL('../electron/main.cjs',import.meta.url),'utf8');
 for(const k of ['setupTray','closeBehavior','showMainWindow','win.hide()','Esci completamente'])assert.ok(electron.includes(k),k);
});
