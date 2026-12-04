import { test } from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile, mkdir,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseMarkdown,readRecord,listFiles,inventory,validateVault,monthlyTotals,validateRelativeFile} from '../src/vault.mjs';
import {backup,restore} from '../src/backup.mjs';
import {handleRpc} from '../src/server.mjs';
const root=fileURLToPath(new URL('../../../fixtures/demo-Vault/',import.meta.url));
const run=async(method,params,id=1)=>handleRpc({jsonrpc:'2.0',id,method,params},root);

test('YAML frontmatter and body parsed',()=>{
 const o=parseMarkdown('---\nid: a\namount_cents: 200\nfoo: ["a", "b"]\n---\n\nBody');
 assert.equal(o.fields.id,'a'); assert.equal(o.fields.amount_cents,200);assert.deepEqual(o.fields.foo,['a','b']);assert.match(o.body,/Body/);
});
test('read simple record and inventory',async()=>{
 const x=await readRecord(root,'movimenti/2026/11/tx-001.md');
 assert.equal(x.fields.amount_cents,4580);
 const inv=await inventory(root);assert.equal(inv.total,5);
 const paths=await listFiles(root,'movimenti');assert.equal(paths.length,2);
});
test('unsafe directories and traversal are denied',async()=>{
 for(const p of ['../../security/secrets.md','users/passwords.md','/etc/passwd.md','conti/../../x.md','conti\\abc.md']){
  assert.throws(()=>validateRelativeFile(p));
 }
});
test('duplicate ids trigger validation',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'kure-dup-'));
 try {await mkdir(path.join(dir,'conti'));await writeFile(path.join(dir,'conti','a.md'),'---\nid: dup\n---\n');await writeFile(path.join(dir,'conti','b.md'),'---\nid: dup\n---\n');const o=await validateVault(dir);assert.equal(o.ok,false);assert.match(JSON.stringify(o.warnings),/duplicate/);}finally{await rm(dir,{recursive:true,force:true});}
});
test('symlinked files are not followed',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'kure-sym-'));
 try{await mkdir(path.join(dir,'conti'));await symlink(path.join(root,'conti','conto-principale.md'),path.join(dir,'conti','linked.md'));await assert.rejects(readRecord(dir,'conti/linked.md'),/symlink/);}
 catch(e){if(e.code==='EPERM')t.skip('symlink privileges missing');else throw e;}finally{await rm(dir,{recursive:true,force:true});}
});
test('income/expense monthly totals exclude transfers',async()=>{
 const paths=await listFiles(root,'movimenti');const docs=await Promise.all(paths.map(p=>readRecord(root,p)));
 const m=monthlyTotals(docs,'2026-11');assert.equal(m.income_cents,270000);assert.equal(m.expense_cents,4580);assert.equal(m.net_cents,265420);
});
test('MCP legacy initialize and list',async()=>{
 assert.equal((await run('initialize',{protocolVersion:'2025-11-25'})).result.protocolVersion,'2025-11-25');
 assert.equal((await run('tools/list',{})).result.tools.length,7);
});
test('MCP modern discovery and list',async()=>{
 const r=await handleRpc({jsonrpc:'2.0',id:10,method:'server/discover',_meta:{'io.modelcontextprotocol/protocolVersion':'2026-07-28'}},root);
 assert.ok(r.result.supportedVersions.includes('2026-07-28'));
 const list=await handleRpc({jsonrpc:'2.0',id:11,method:'tools/list',_meta:{'io.modelcontextprotocol/protocolVersion':'2026-07-28'}},root);
 assert.equal(list.result.resultType,'complete');
});
test('MCP read returns one safe record; rejects private path',async()=>{
 const r=await run('tools/call',{name:'kure_read',arguments:{path:'conti/conto-principale.md'}});
 assert.match(r.result.content[0].text,/Conto principale/);
 const denied=await run('tools/call',{name:'kure_read',arguments:{path:'security/password.md'}});
 assert.equal(denied.result.isError,true);
});
test('MCP search only business fields',async()=>{
 const r=await run('tools/call',{name:'kure_search',arguments:{query:'Spesa',category:'movimenti'}});
 assert.match(r.result.content[0].text,/tx-001/);
});
test('backup encrypts and restores into a new directory without overwriting',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'kure-bk-'));const password='a-long-demo-passphrase-for-test';
 const archive=path.join(dir,'backup.kurebk');const target=path.join(dir,'restore');
 try{
  const b=await backup(root,archive,password);assert.ok(b.files>=5);
  const bytes=await readFile(archive);assert.equal(bytes.includes(Buffer.from('Compenso')),false);
  await assert.rejects(restore(archive,target,'wrongpassword'),/authenticate/);
  await restore(archive,target,password);
  assert.equal((await readFile(path.join(target,'movimenti/2026/11/tx-001.md'),'utf8')).includes('4580'),true);
  await assert.rejects(restore(archive,target,password),/EEXIST/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
