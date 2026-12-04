import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {openVault} from '../../../Kure/App/src/core/vault.mjs';
import {listFiles, readRecord, validateVault, monthlyTotals, accountBalances} from '../src/vault.mjs';
import {callTool} from '../src/server.mjs';

test('MCP legge schema reale Kure 1.3.1 e calcola entrate, uscite negative e saldi',async()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'kure-real-mcp-'));
 try {
  const store=openVault(dir);
  store.repo.insert('accounts',{id:'acc-real',name:'Conto principale',type:'bank',opening_cents:10000,archived:0,track_balance:1});
  store.repo.insert('transactions',{id:'tx-income',account_id:'acc-real',invoice_id:null,occurred_on:'2026-11-18',amount_cents:150000,kind:'income',category:'Lavoro',description:'Compenso',tax_relevant:1,transfer_group:null});
  store.repo.insert('transactions',{id:'tx-expense',account_id:'acc-real',invoice_id:null,occurred_on:'2026-11-19',amount_cents:-4599,kind:'expense',category:'Spesa',description:'Supermercato',tax_relevant:0,transfer_group:null});
  store.flush();store.close();
  const root=path.join(dir,'Vault');
  const validation=await validateVault(root);assert.equal(validation.ok,true,JSON.stringify(validation.warnings));
  const tx=await Promise.all((await listFiles(root,'movimenti')).map(f=>readRecord(root,f)));
  const report=monthlyTotals(tx,'2026-11');
  assert.equal(report.income_cents,150000);assert.equal(report.expense_cents,4599);assert.equal(report.net_cents,145401);
  const accounts=await Promise.all((await listFiles(root,'conti')).map(f=>readRecord(root,f)));
  assert.equal(accountBalances(accounts,tx)[0].balance_cents,155401);
  const tool=await callTool(root,'kure_accounts');assert.equal(tool.accounts[0].balance_cents,155401);
 } finally {rmSync(dir,{recursive:true,force:true});}
});

test('Audit P4: real malformed archive is refused by both desktop and MCP calculations',async()=>{
 const fs=await import('node:fs');const dir=mkdtempSync(path.join(os.tmpdir(),'kure-mcp-invalid-'));
 try{const store=openVault(dir);store.repo.insert('accounts',{id:'a',name:'A',opening_cents:0});store.repo.insert('transactions',{id:'t',account_id:'a',occurred_on:'2026-11-01',amount_cents:100,kind:'income'});store.close();const file=path.join(dir,'Vault','movimenti','2026','11','t.md');fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('account_id: "a"','account_id: "missing"'));const root=path.join(dir,'Vault');assert.equal((await validateVault(root)).ok,false);await assert.rejects(callTool(root,'kure_accounts'),/Movimento senza conto/);assert.throws(()=>openVault(dir),/Movimento senza conto/);}finally{rmSync(dir,{recursive:true,force:true});}
});
