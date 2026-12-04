import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openVault} from '../../../Kure/App/src/core/vault.mjs';
import {publish,inspect,compare,restoreIntoNew} from '../src/snapshots.mjs';
const password='Sakura-Password-For-Test-2026';

test('Encrypted Drive snapshot covers real vault and users, restores only to a new folder',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'kure-drive-'));
 const data=path.join(root,'Data'),drive=path.join(root,'Drive'),restore=path.join(root,'Restore');
 fs.mkdirSync(drive);const v=openVault(data);
 try{
  v.repo.insert('accounts',{id:'acc',name:'Banca',type:'bank',opening_cents:10000,track_balance:1,archived:0});
  v.repo.insert('users',{id:'owner',username:'master',password_hash:'mock-private-hash',role:'owner'});
  v.flush();v.close();
  const archive=await publish({dataDir:data,driveFolder:drive,password});
  assert.ok(archive.bytes>100);assert.equal((await inspect(drive)).length,1);
  assert.equal(fs.readFileSync(path.join(drive,archive.name)).includes(Buffer.from('mock-private-hash')),false,'backup must not reveal credentials');
  assert.equal((await compare({dataDir:data,snapshot:path.join(drive,archive.name),password})).changed.length,0);
  const restored=await restoreIntoNew({snapshot:path.join(drive,archive.name),target:restore,password});
  assert.equal(restored.format,'markdown-vault');
  const w=openVault(restore);assert.equal(w.repo.get('accounts','acc').opening_cents,10000);assert.equal(w.repo.get('users','owner').username,'master');w.close();
  await assert.rejects(restoreIntoNew({snapshot:path.join(drive,archive.name),target:restore,password}),/non è vuota/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('Drive snapshot refuses nesting and non-present folders',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'kure-drive-'));
 const v=openVault(root);v.close();
 try{await assert.rejects(publish({dataDir:root,driveFolder:path.join(root,'Vault'),password}),/non può/);}finally{fs.rmSync(root,{recursive:true,force:true});}
});
