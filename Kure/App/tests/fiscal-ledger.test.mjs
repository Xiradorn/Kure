import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {startApplication} from '../src/server/app.mjs';

const owner={username:'owner',password:'PasswordDaTestMoltoForte2026!'};
test('Scadenze F24: stime, conferme, pagamento nuovo, spese esistenti e cancellazioni atomiche',async t=>{
  const root=mkdtempSync(path.join(os.tmpdir(),'pfm-f24-'));
  const service=await startApplication({dataDir:root});
  t.after(async()=>{await service.stop();rmSync(root,{recursive:true,force:true});});
  let cookie='';
  const call=async(route,method='GET',body,credential=cookie)=>{
    const response=await fetch(service.url+route,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(credential?{Cookie:credential}:{})},body:body?JSON.stringify(body):undefined});
    return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')};
  };
  assert.equal((await call('/api/setup','POST',owner)).status,201);
  cookie=(await call('/api/login','POST',owner)).cookie.split(';')[0];
  const account=(await call('/api/accounts','POST',{name:'Conto',type:'bank',opening:'5000'})).data.id;
  const obligation=await call('/api/fiscal/obligations','POST',{
    title:'Secondo acconto',tax_year:2026,category:'advance2',due_date:'2026-11-30',estimated:'900',f24_code:'1791'});
  assert.equal(obligation.status,201);
  const id=obligation.data.id;
  let ledger=(await call('/api/fiscal/obligations?year=2026')).data;
  assert.equal(ledger.estimated_cents,90000);
  assert.equal(ledger.unconfirmed_count,1);
  assert.equal(ledger.balance_cents,90000);
  const confirming=await call('/api/fiscal/obligations/'+id,'PATCH',{confirmed:'1000',note:'Prospetto ufficiale'});
  assert.equal(confirming.status,200);
  const created=await call('/api/fiscal/obligations/'+id+'/payments','POST',{
    account_id:account,amount:'300',paid_on:'2026-11-10'});
  assert.equal(created.status,201);
  assert.equal(created.data.source,'new');
  let accounts=(await call('/api/accounts')).data;
  assert.equal(accounts[0].balance_cents,470000);
  const tx=(await call('/api/transactions')).data.find(t=>t.id===created.data.transaction_id);
  assert.equal(tx.amount_cents,-30000);
  assert.equal(tx.category,'F24');
  ledger=(await call('/api/fiscal/obligations?year=2026')).data;
  assert.equal(ledger.paid_cents,30000);
  assert.equal(ledger.balance_cents,70000);
  assert.equal(ledger.obligations[0].difference_cents,10000);
  assert.equal((await call('/api/transactions/'+tx.id,'DELETE')).status,409);
  const already=(await call('/api/transactions','POST',{
    account_id:account,occurred_on:'2026-11-11',kind:'expense',amount:'500',category:'Uscite',description:'Pagamento F24 pregresso'})).data.id;
  assert.equal((await call('/api/fiscal/obligations/'+id+'/payments','POST',{
    amount:'500',paid_on:'2026-11-11',transaction_id:already})).status,201);
  assert.equal((await call('/api/fiscal/obligations/'+id+'/payments','POST',{
    amount:'1',paid_on:'2026-11-11',transaction_id:already})).status,400);
  assert.equal((await call('/api/fiscal/obligations/'+id,'PATCH',{confirmed:'700'})).status,400);
  const viewer=await call('/api/users','POST',{
    username:'lettore',password:'ViewerPasswordGrande2026!',role:'viewer'});
  assert.equal(viewer.status,201);
  const viewerCookie=(await call('/api/login','POST',{
    username:'lettore',password:'ViewerPasswordGrande2026!'})).cookie.split(';')[0];
  assert.equal((await call('/api/fiscal/obligations?year=2026','GET',undefined,viewerCookie)).status,200);
  assert.equal((await call('/api/fiscal/obligations','POST',{
    title:'Prova',tax_year:2026,category:'balance',due_date:'2026-11-30',estimated:'100'},viewerCookie)).status,403);
  let paymentList=(await call('/api/fiscal/obligations/'+id+'/payments')).data;
  assert.equal(paymentList.length,2);
  assert.equal((await call('/api/fiscal/payments/'+created.data.id,'DELETE')).status,200);
  assert.equal((await call('/api/transactions')).data.some(t=>t.id===tx.id),false);
  assert.equal((await call('/api/transactions')).data.some(t=>t.id===already),true);
  paymentList=(await call('/api/fiscal/obligations/'+id+'/payments')).data;
  assert.equal((await call('/api/fiscal/payments/'+paymentList[0].id,'DELETE')).status,200);
  assert.equal((await call('/api/fiscal/obligations/'+id,'DELETE')).status,200);
  assert.equal((await call('/api/fiscal/obligations?year=2026')).data.obligations.length,0);
  accounts=(await call('/api/accounts')).data;
  assert.equal(accounts[0].balance_cents,450000);
});
