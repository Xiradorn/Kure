import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {startApplication} from '../src/server/app.mjs';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qakAAAAASUVORK5CYII=','base64');

test('Kure 1.2: sfondo personale, selettore periodo e utenti amministrati in sicurezza',async t=>{
  const dir=mkdtempSync(path.join(os.tmpdir(),'kure-12-'));
  const svc=await startApplication({dataDir:dir});
  t.after(async()=>{await svc.stop();rmSync(dir,{recursive:true,force:true});});
  let cookie='';
  const call=async(pathname,method='GET',body,otherCookie=cookie)=>{
    const r=await fetch(svc.url+pathname,{method,headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(otherCookie?{Cookie:otherCookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:r.status,data:await r.json().catch(()=>null),cookie:r.headers.get('set-cookie')};
  };
  assert.equal((await call('/api/setup','POST',{username:'owner',password:'Testing12Password#owner'})).status,201);
  const login=await call('/api/login','POST',{username:'owner',password:'Testing12Password#owner'});
  assert.equal(login.status,200);cookie=login.cookie.split(';')[0];
  assert.deepEqual((await call('/api/hero')).data,{mode:'reference',dim:18,x:68,y:46,zoom:100,custom_available:false,revision:'none'});
  assert.equal((await call('/api/hero','PUT',{mode:'custom',dim:20})).status,400);
  assert.equal((await call('/api/hero/upload','POST',{base64:png.toString('base64')})).status,200);
  assert.equal((await call('/api/hero')).data.custom_available,true);
  assert.equal((await call('/api/hero','PUT',{mode:'vector',dim:31})).status,200);
  assert.equal((await call('/api/hero')).data.dim,31);
  assert.ok(existsSync(path.join(dir,'Vault','assets','hero','user-hero.png')));
  const img=await fetch(svc.url+'/api/hero/custom',{headers:{Cookie:cookie}});
  assert.equal(img.status,200);assert.equal(img.headers.get('content-type'),'image/png');
  assert.deepEqual(Buffer.from(await img.arrayBuffer()),png);
  assert.equal((await call('/api/hero/upload','POST',{base64:Buffer.from('<svg/>').toString('base64')})).status,400);
  const a=(await call('/api/accounts','POST',{name:'Conto mese test',type:'bank',opening:'0'})).data.id;
  assert.equal((await call('/api/transactions','POST',{account_id:a,occurred_on:'2026-09-12',kind:'income',amount:'500',description:'Entrata settembre',category:'Lavoro'})).status,201);
  assert.equal((await call('/api/transactions','POST',{account_id:a,occurred_on:'2026-10-12',kind:'income',amount:'1000',description:'Entrata ottobre',category:'Lavoro'})).status,201);
  assert.equal((await call('/api/dashboard?period=2026-09')).data.income_cents,50000);
  assert.equal((await call('/api/dashboard?period=2026-10')).data.income_cents,100000);
  assert.equal((await call('/api/dashboard?period=2026-99')).status,400);
  const user=(await call('/api/users','POST',{username:'assistant',password:'Test12Password#user',role:'editor'}));assert.equal(user.status,201);
  assert.equal((await call('/api/users/'+user.data.id,'PATCH',{role:'viewer',disabled:true})).status,200);
  assert.equal((await call('/api/login','POST',{username:'assistant',password:'Test12Password#user'})).status,401);
  assert.equal((await call('/api/users/'+user.data.id,'PATCH',{disabled:false,password:'NewTest12Password!'})).status,200);
  assert.equal((await call('/api/login','POST',{username:'assistant',password:'NewTest12Password!'})).status,200);
  const viewer=(await call('/api/login','POST',{username:'assistant',password:'NewTest12Password!'}));const viewerCookie=viewer.cookie.split(';')[0];
  assert.equal((await call('/api/users/'+user.data.id,'PATCH',{role:'editor'},viewerCookie)).status,403);
  assert.equal((await call('/api/hero','PUT',{mode:'reference'},viewerCookie)).status,403);
  assert.equal((await call('/api/users/'+(await call('/api/me')).data.user.id,'PATCH',{disabled:true})).status,403);
  assert.equal((await call('/api/hero')).data.mode,'vector');
});

test('Kure 1.2: simulazione usa un Vault temporaneo e sessioni distinte',async t=>{
  const dir=mkdtempSync(path.join(os.tmpdir(),'kure-demo-main-'));
  const svc=await startApplication({dataDir:dir});
  t.after(async()=>{await svc.stop();rmSync(dir,{recursive:true,force:true});});
  const call=async(pathname,method='GET',body,cookie='')=>{
    const r=await fetch(svc.url+pathname,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:r.status,data:await r.json().catch(()=>({})),cookie:r.headers.get('set-cookie')};
  };
  await call('/api/setup','POST',{username:'owner',password:'DemoTest12Password!'});
  const login=await call('/api/login','POST',{username:'owner',password:'DemoTest12Password!'}),cookie=login.cookie.split(';')[0];
  const demo=await call('/api/demo/start','POST',{},cookie);
  assert.equal(demo.status,201,JSON.stringify(demo.data));assert.equal(demo.data.isolated,true);
  assert.ok(demo.data.url.startsWith('http://127.0.0.1:'));
  const r=await fetch(demo.data.url+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:demo.data.username,password:demo.data.password})});
  assert.equal(r.status,200);const demoCookie=r.headers.get('set-cookie').split(';')[0];assert.match(demoCookie,/^kure_demo_sid=/);
  const records=await fetch(demo.data.url+'/api/accounts',{headers:{Cookie:demoCookie}});
  assert.equal(records.status,200);assert.equal((await records.json()).length,3);
  assert.equal((await call('/api/accounts','GET',undefined,cookie)).data.length,0);
  assert.equal((await call('/api/demo/stop','POST',{},cookie)).status,200);
  assert.equal((await call('/api/demo/status','GET',undefined,cookie)).data.active,false);
});

test('Kure 1.2 UI: popover mesi, quick LAN, tema Nuxt-like e hero editor',()=>{
 const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../public/app.css',import.meta.url),'utf8');
 assert.match(js,/id="period-trigger"/);assert.match(js,/role="listbox"/);
 assert.doesNotMatch(js,/id="dashboard-period"/);
 assert.match(js,/id="quick-lan-toggle"/);assert.match(js,/id="quick-theme-toggle"/);
 assert.match(js,/function heroSettings\(\)/);assert.match(js,/id="hero-file"/);
 assert.match(js,/function usersPage\(\)/);assert.match(js,/start-demo/);
 assert.doesNotMatch(js,/class="theme-panel"/);
 assert.match(css,/\.month-option\.selected/);assert.match(css,/\.hero-reference::after/);
});
