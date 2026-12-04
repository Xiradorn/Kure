// Kure Markdown Vault v1, shared interpretation for the offline viewer.
// This module never writes or stores private financial records.
import {parseFrontmatter,uniqueRows,accountStats} from './shared-model.mjs';
export {uniqueRows};
export function parseMarkdown(text){try{return parseFrontmatter(text);}catch{return null;}}
export function dateOf(r){return String(r.fields.occurred_on??r.fields.date??r.fields.data??'');}
export function kindOf(r){return String(r.fields.kind??r.fields.type??r.fields.tipo??'').toLowerCase();}
export function moneyCents(r){
 const f=r.fields;
 if(Number.isSafeInteger(f.amount_cents))return f.amount_cents;
 if(typeof f.importo==='number'&&Number.isFinite(f.importo))return Math.round(f.importo*100);
 if(typeof f.amount==='number'&&Number.isFinite(f.amount))return Math.round(f.amount*100);
 return null;
}
export function monthTotals(rows,month){
 let income=0,expense=0,transfers=0;
 for(const r of uniqueRows(rows)){
  if(!dateOf(r).startsWith(month))continue;
  const kind=kindOf(r),c=moneyCents(r);
  if(c===null || !Number.isSafeInteger(c))continue;
  if(['income','entrata','credit'].includes(kind))income+=Math.abs(c);
  else if(['expense','uscita','debit'].includes(kind))expense+=Math.abs(c);
  else if(kind==='transfer')transfers++;
 }
 return {income,expense,net:income-expense,transfers};
}
export function balances(accounts,transactions){
 const a=uniqueRows(accounts).map(r=>r.fields).filter(r=>typeof r.id==='string'&&Number.isSafeInteger(r.opening_cents));
 const t=uniqueRows(transactions).map(r=>({...r.fields,amount_cents:moneyCents(r)})).filter(r=>Number.isSafeInteger(r.amount_cents));
 return accountStats(a,t).map(row=>({name:String(row.name??row.id??'Conto'),balance:row.balance_cents,archived:row.archived,trackBalance:!row.archived&&!!row.track_balance}));
}
