import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {startApplication} from '../src/server/app.mjs';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qakAAAAASUVORK5CYII=','base64');
const otherPng=Buffer.from(png);otherPng[otherPng.length-2]^=0x13;
const jpeg=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x10]),Buffer.alloc(67,0x2a),Buffer.from([0xff,0xd9])]);

async function setup(t){
 const root=mkdtempSync(path.join(tmpdir(),'kure-v131-'));
 const server=await startApplication({dataDir:root});
 t.after(async()=>{await server.stop();rmSync(root,{recursive:true,force:true});});
 let cookie='';
 const call=async(url,method='GET',data,origin)=>{
  const r=await fetch(server.url+url,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(data?{'Content-Type':'application/json'}:{}),...(origin?{'X-Kure-Client':origin}:{})},body:data?JSON.stringify(data):undefined});
  return {status:r.status,data:await r.json().catch(()=>null),r};
 };
 assert.equal((await call('/api/setup','POST',{username:'owner',password:'TestingSavePassword#2026'})).status,201);
 const auth=await call('/api/login','POST',{username:'owner',password:'TestingSavePassword#2026'});
 cookie=auth.r.headers.get('set-cookie').split(';')[0];
 return {server,root,call,cookie,get:async()=>{const r=await fetch(server.url+'/api/hero/custom',{headers:{Cookie:cookie}});return {status:r.status,buffer:Buffer.from(await r.arrayBuffer())};}};
}

test('1.3.1: two successive custom hero uploads replace bytes, rotate revisions and reset previous crop',async t=>{
 const {root,call,get}=await setup(t);
 assert.equal((await call('/api/hero','PUT',{mode:'reference',x:8,y:91,zoom:240})).status,200);
 const upload=async bytes=>call('/api/hero/upload','POST',{base64:bytes.toString('base64')});
 const a=await upload(png);
 assert.equal(a.status,200);
 assert.equal(a.data.mode,'custom');
 assert.equal(a.data.x,50);assert.equal(a.data.y,50);assert.equal(a.data.zoom,100);
 const rev1=a.data.revision;
 assert.ok(rev1 && rev1!=='none');
 assert.equal((await get()).buffer.equals(png),true);
 assert.equal((await call('/api/hero','PUT',{mode:'custom',x:13,y:87,zoom:175})).status,200);
 const b=await upload(otherPng);
 assert.equal(b.status,200);
 assert.notEqual(b.data.revision,rev1);
 assert.equal(b.data.x,50);assert.equal(b.data.y,50);assert.equal(b.data.zoom,100);
 assert.equal((await get()).buffer.equals(otherPng),true);
 const persisted=(await call('/api/hero')).data;
 assert.equal(persisted.revision,b.data.revision);
 assert.equal(persisted.zoom,100);
 assert.equal(readFileSync(path.join(root,'Vault','impostazioni','kure_hero_x.md'),'utf8').includes('50'),true);
 const c=await upload(jpeg);
 assert.equal(c.status,200);
 assert.notEqual(c.data.revision,b.data.revision);
 assert.equal((await get()).buffer.equals(jpeg),true);
 assert.equal(existsSync(path.join(root,'Vault','assets','hero','user-hero.png')),false);
 assert.equal(existsSync(path.join(root,'Vault','assets','hero','user-hero.jpg')),true);
});

test('1.3.1: SSE origins mark own writes and allow clients to suppress their own redraws',async t=>{
 const {server,call,cookie}=await setup(t);
 const origin='kure-unit-client-123';
 const sse=await fetch(server.url+'/api/events',{headers:{Cookie:cookie,'X-Kure-Client':origin}});
 assert.equal(sse.status,200);
 const reader=sse.body.getReader();
 t.after(async()=>{try{await reader.cancel();}catch{}});
 const response=await call('/api/hero','PUT',{mode:'reference',x:11},origin);
 assert.equal(response.status,200);
 let data='';for(let i=0;i<5&&!data.includes('\"type\":\"hero\"');i++){const {value}=await reader.read();data+=Buffer.from(value).toString('utf8');}
 assert.match(data, /"type":"hero"/);
 assert.match(data, /"origin":"kure-unit-client-123"/);
});

test('1.3.1: UI does not full reload after hero saves and only animates page navigation',async()=>{
 const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../public/app.css',import.meta.url),'utf8');
 assert.match(js,/const clientId=/);
 assert.match(js,/data.origin===clientId/);
 assert.match(js,/previousScroll=samePage\?window.scrollY/);
 assert.match(js,/state.renderedPage=page/);
 assert.match(js,/function updateHeroDisplay/);
 assert.match(js,/customHeroSrc\(\)/);
 assert.match(js,/input.value='';/);
 assert.match(css,/#page\.page-enter\s*\{animation:kure-page-in/);
 assert.doesNotMatch(css, /#page\s*\{animation:kure-page-in/);
});
