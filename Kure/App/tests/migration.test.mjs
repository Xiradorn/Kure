import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';
import {openVault} from '../src/core/vault.mjs';
test('Kure Vault: nessun database SQL creato o caricato nel funzionamento normale',()=>{
 const root=mkdtempSync(path.join(os.tmpdir(),'kure-mdonly-'));
 try{
  const vault=openVault(root);
  assert.equal(vault.status().engine,'javascript-only');
  vault.repo.insert('accounts',{id:'a1',name:'Casa',opening_cents:1000,type:'bank',track_balance:1,archived:0});
  vault.flush();vault.close();
  assert.equal(existsSync(path.join(root,'finance.db')),false);
  const again=openVault(root);assert.equal(again.repo.get('accounts','a1').opening_cents,1000);again.close();
 }finally{rmSync(root,{recursive:true,force:true});}
});
