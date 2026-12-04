import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
// Cooperative exclusive writer lock across all current Kure entry points.
// Stale locks fail closed; explicit offline recovery avoids races between reclaimers.
export function acquireWriter(root){
 fs.mkdirSync(root,{recursive:true});
 const file=path.join(fs.realpathSync(root),'.kure-writer.lock');
 const token=randomUUID();
 for(let attempt=0;attempt<3;attempt++){
  let fd;
  try{fd=fs.openSync(file,'wx',0o600);}
  catch(e){
   if(e.code!=='EEXIST')throw e;
   let owner;try{owner=JSON.parse(fs.readFileSync(file,'utf8'));}catch{throw Error('Lock Vault illeggibile o in acquisizione: non rimuoverlo mentre Kure è aperto');}
   if(!Number.isSafeInteger(owner.pid)||owner.pid<=0||typeof owner.token!=='string')throw Error('Lock Vault non valido: verifica a Kure chiuso');
   try{process.kill(owner.pid,0);throw Error('Vault già in uso da un altro writer (PID '+owner.pid+')');}
   catch(err){if(err.code!=='ESRCH')throw err;}
   throw Error('Lock Vault di un processo terminato: eseguire il recupero a Kure completamente chiuso (scripts/recover-lock.mjs)');
  }
  try{fs.writeFileSync(fd,JSON.stringify({pid:process.pid,token,started_at:new Date().toISOString()}));fs.fsyncSync(fd);}
  catch(e){fs.closeSync(fd);fs.rmSync(file,{force:true});throw e;}
  fs.closeSync(fd);
  let released=false;return ()=>{if(released)return;released=true;try{const owner=JSON.parse(fs.readFileSync(file,'utf8'));if(owner.token===token)fs.unlinkSync(file);}catch(e){if(e.code!=='ENOENT')throw e;}};
 }
 throw Error('Impossibile acquisire il lock Vault');
}
