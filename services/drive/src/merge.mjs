import {coreModule} from '../../core-path.mjs';
// Three-way merge of complete authenticated Kure snapshots. Never overwrites an active Vault.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {decryptBackup}=await coreModule('backup.mjs');
const {validateVaultDirectory}=await coreModule('vault.mjs');
const canonical=f=>f?f.data:undefined;
function asMap(blob,password){const snapshot=decryptBackup(blob,password);if(snapshot.format!==2)throw Error('Serve un backup Markdown KureV2');return new Map(snapshot.files.filter(f=>!f.path.startsWith('documents/')).map(f=>[f.path,f]));}
export function mergeSnapshots({base,local,remote,password,targetDir}){
 const b=asMap(base,password),l=asMap(local,password),r=asMap(remote,password),files=[],conflicts=[];
 for(const name of new Set([...b.keys(),...l.keys(),...r.keys()])){
  const bv=canonical(b.get(name)),lv=canonical(l.get(name)),rv=canonical(r.get(name));let chosen;
  if(lv===rv)chosen=l.get(name);else if(lv===bv)chosen=r.get(name);else if(rv===bv)chosen=l.get(name);else{conflicts.push({path:name,kind:lv===undefined||rv===undefined?'delete-edit':'edit-edit'});continue;}
  if(chosen)files.push(chosen);
 }
 if(conflicts.length)return {ok:false,conflicts};
 const dest=path.resolve(targetDir);if(fs.existsSync(dest))throw Error('Il risultato deve essere una cartella nuova, mai il Vault attivo');
 fs.mkdirSync(path.dirname(dest),{recursive:true});const stage=fs.mkdtempSync(path.join(path.dirname(dest),'.kure-merge-'));
 try{
  for(const file of files){const target=path.join(stage,file.path);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,Buffer.from(file.data,'base64'),{flag:'wx',mode:0o600});}
  let model;try{model=validateVaultDirectory(stage);}catch(e){return {ok:false,conflicts:[{path:'Vault',kind:'integrity',reason:e.message}]};}
  fs.mkdirSync(path.join(stage,'backups'),{recursive:true});fs.renameSync(stage,dest);
  return {ok:true,target:dest,accounts:model.accounts.length,transactions:model.transactions.length,invoices:model.invoices.length,files:files.length};
 }finally{fs.rmSync(stage,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [base,local,remote,targetDir]=process.argv.slice(2);const password=process.env.KURE_BACKUP_PASSWORD;
 try{if(!base||!local||!remote||!targetDir)throw Error('Uso: node merge.mjs BASE.kurebak LOCALE.kurebak REMOTO.kurebak NUOVA_DATA');const result=mergeSnapshots({base:fs.readFileSync(base),local:fs.readFileSync(local),remote:fs.readFileSync(remote),password,targetDir});console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=3;}catch(e){console.error(e.message);process.exitCode=1;}
}
