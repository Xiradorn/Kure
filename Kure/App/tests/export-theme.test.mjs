import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {startApplication} from '../src/server/app.mjs';

test('Kure v0.8: export CSV/JSON, blocco dati sensibili e neutralizzazione formule',async t=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'kure-export-'));
 const service=await startApplication({dataDir:dir});
 t.after(async()=>{await service.stop();rmSync(dir,{recursive:true,force:true});});
 let cookie='';
 const req=async(url,method='GET',body)=>fetch(service.url+url,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 let r=await req('/api/export?dataset=accounts&format=csv');assert.equal(r.status,401);
 r=await req('/api/setup','POST',{username:'owner',password:'PasswordDiProvaRobusto#22'});assert.equal(r.status,201);
 r=await req('/api/login','POST',{username:'owner',password:'PasswordDiProvaRobusto#22'});assert.equal(r.status,200);cookie=r.headers.get('set-cookie')?.split(';')[0];
 r=await req('/api/accounts','POST',{name:'=HYPERLINK("https://invalid.test")',type:'bank',opening:'200,00'});assert.equal(r.status,201);
 const account=(await r.json()).id;
 r=await req('/api/transactions','POST',{account_id:account,kind:'income',amount:'50',description:'+iniezione',category:'Lavoro',occurred_on:'2026-11-12'});assert.equal(r.status,201);
 r=await req('/api/export?dataset=accounts&format=csv');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/csv/);
 const bytes=new Uint8Array(await r.arrayBuffer());assert.deepEqual([...bytes.slice(0,3)],[239,187,191]);const csv=new TextDecoder().decode(bytes);assert.ok(csv.includes("'=HYPERLINK"));
 r=await req('/api/export?dataset=all&format=json');assert.equal(r.status,200);
 const all=await r.json();assert.equal(all.datasets.accounts.length,1);assert.equal(all.datasets.transactions.length,1);
 assert.ok(!JSON.stringify(all).includes('password_hash'));assert.ok(!JSON.stringify(all).includes('token_hash'));
 r=await req('/api/export?dataset=all&format=csv');assert.equal(r.status,400);
 r=await req('/api/export?dataset=users&format=json');assert.equal(r.status,400);
 r=await req('/api/export?dataset=transactions&format=json');assert.equal(r.status,200);
 assert.equal((await r.json()).rows[0].description,'+iniezione');
});

test('Kure v0.8: logo Zen Kaku come vettore offline, temi e pulsante sidebar in basso',()=>{
 const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../public/app.css',import.meta.url),'utf8');
 assert.ok(existsSync(new URL('../public/assets/kure-wordmark.svg',import.meta.url)));
 const svg=readFileSync(new URL('../public/assets/kure-wordmark.svg',import.meta.url),'utf8');
 assert.match(svg,/<path d=/);
 assert.doesNotMatch(svg,/<text|@font-face|https:\/\//i);
 assert.match(css,/mask:url\('\/assets\/kure-wordmark\.svg'/);
 assert.match(css,/margin-top:0;line-height:1\.1/);
 assert.match(css,/\.sidebar-toggle,\.sidebar-collapsed \.sidebar-toggle/);
 assert.match(js,/data-ui-theme/);
 assert.match(js,/prefers-color-scheme: light/);
 assert.match(css,/data-kure-theme="light"/);
 assert.match(css,/prefers-reduced-motion: reduce/);
 assert.match(js,/data-export-all/);
});
