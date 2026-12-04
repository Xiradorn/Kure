import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseMarkdown,dateOf,kindOf,moneyCents,monthTotals,balances} from '../www/kure-model.js';
const docs=[
 '---\nschema: "kure.transactions/v1"\nid: "a"\naccount_id: "bank"\noccurred_on: "2026-11-10"\nkind: "income"\namount_cents: 50000\ndescription: "Fattura Cliente"\n---\n',
 '---\nschema: "kure.transactions/v1"\nid: "b"\naccount_id: "bank"\noccurred_on: "2026-11-11"\nkind: "expense"\namount_cents: -2085\n---\n',
 '---\nschema: "kure.transactions/v1"\nid: "c"\naccount_id: "bank"\noccurred_on: "2026-11-11"\nkind: "transfer"\namount_cents: -2000\n---\n',
].map(s=>parseMarkdown(s));
test('Android viewer reads real Kure schema',()=>{
 assert.equal(dateOf(docs[0]),'2026-11-10');assert.equal(kindOf(docs[1]),'expense');assert.equal(moneyCents(docs[1]),-2085);
 const t=monthTotals(docs,'2026-11');assert.deepEqual(t,{income:50000,expense:2085,net:47915,transfers:1});
});
test('Android viewer balance is opening + signed movements and no double-counted transfers',()=>{
 const acc=parseMarkdown('---\nschema: "kure.accounts/v1"\nid: "bank"\nname: "Banca"\nopening_cents: 10000\ntrack_balance: 1\n---\n');
 assert.equal(balances([acc],docs)[0].balance,55915);
});
test('Markdown strings and null are decoded',()=>{
 const r=parseMarkdown('---\nid: "x"\ninvoice_id: null\ndescription: "A \\"quoted\\" field"\n---\n');
 assert.equal(r.fields.id,'x');assert.equal(r.fields.invoice_id,null);
 assert.equal(parseMarkdown('no YAML'),null);
});
test('Audit P7/P8: identical imports deduplicated; conflicting IDs refused; archived accounts flagged',()=>{
 assert.equal(monthTotals([docs[0],docs[0]],'2026-11').income,50000);
 const conflict=structuredClone(docs[0]);conflict.fields.amount_cents=99;assert.throws(()=>monthTotals([docs[0],conflict],'2026-11'),/Conflitto/);
 const acc={fields:{schema:'kure.accounts/v1',id:'bank',name:'Archiviato',opening_cents:0,archived:1,track_balance:1}};
 const r=balances([acc],docs)[0];assert.equal(r.archived,true);assert.equal(r.trackBalance,false);assert.equal(r.balance,45915);
});
test('Mobile shared core is byte-identical to desktop shared core',async()=>{const {readFileSync}=await import('node:fs');assert.deepEqual(readFileSync(new URL('../www/shared-model.mjs',import.meta.url)),readFileSync(new URL('../../../Kure/App/src/core/model.mjs',import.meta.url)));});
