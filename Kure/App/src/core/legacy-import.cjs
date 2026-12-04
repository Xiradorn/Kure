/* One-time, read-only converter of a pre-existing Kure v0.x SQLite file.
 * This module is NOT loaded after migration and is not part of normal runtime.
 */
const fs=require('node:fs');const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const tables=['users','accounts','invoices','transactions','bills','reserves','settings','fiscal_profiles','fiscal_obligations','fiscal_payments','audit_log'];
function readLegacy(root){
 const p=path.join(root,'finance.db');const db=new DatabaseSync(p,{readOnly:true});
 try{
  const version=db.prepare('PRAGMA user_version').get().user_version;
  if(version>2)throw Error('Archivio SQLite più recente: migrazione non possibile');
  const names=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r=>r.name));
  for(const t of ['users','accounts','invoices','transactions','settings','fiscal_profiles'])if(!names.has(t))throw Error('Archivio SQLite non compatibile: manca '+t);
  for(const t of names)if(!tables.includes(t)&&t!=='sessions'){
   if(!/^[a-z_]+$/.test(t))throw Error('Tabella legacy non riconosciuta');
   if(db.prepare('SELECT COUNT(*) n FROM '+t).get().n)throw Error('Dati legacy in tabella sconosciuta: '+t);
  }
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Database SQLite legacy non integro');
  const data=new Map(tables.map(t=>[t,new Map()]));
  for(const t of tables)if(names.has(t)){
   const key=t==='settings'?'key':t==='fiscal_profiles'?'year':'id';
   for(const row of db.prepare('SELECT * FROM '+t).all())data.get(t).set(String(row[key]),row);
  }
  return data;
 }finally{db.close();}
}
module.exports={readLegacy};
