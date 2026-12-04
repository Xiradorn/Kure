import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';
import {DatabaseSync} from 'node:sqlite'; // test fixture only
import {openVault} from '../src/core/vault.mjs';

test('Legacy SQLite sconosciuto rifiutato in sola lettura, senza modifiche',()=>{
 const root=mkdtempSync(path.join(os.tmpdir(),'kure-unknown-'));
 try{
  const file=path.join(root,'finance.db'),legacy=new DatabaseSync(file);
  legacy.exec("CREATE TABLE old_records(id INTEGER PRIMARY KEY, description TEXT NOT NULL); INSERT INTO old_records(description) VALUES ('Riservato');");
  legacy.close();
  assert.throws(()=>openVault(root),/non compatibile/);
  const check=new DatabaseSync(file,{readOnly:true});
  assert.deepEqual(check.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name),['old_records']);
  assert.equal(check.prepare('SELECT description FROM old_records').get().description,'Riservato');check.close();
  assert.equal(existsSync(path.join(root,'Vault','.kure-vault.json')),false);
 }finally{rmSync(root,{recursive:true,force:true});}
});
