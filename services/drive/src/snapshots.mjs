import {coreModule} from '../../core-path.mjs';
const {acquireWriter}=await coreModule('lock.mjs');
// Encrypted Kure snapshots to a local folder managed by FIRST-PARTY Google Drive for desktop.
// This is an explicitly triggered, offline-safe backup/restore tool, NOT an unattended multiwriter sync.
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const {createBackup,decryptBackup,restoreBackup}=await coreModule('backup.mjs');

export function fingerprint(buffer){return createHash('sha256').update(buffer).digest('hex');}
function pathCheck(dataDir,driveFolder){
 const d=path.resolve(dataDir),folder=path.resolve(driveFolder);
 if(d===folder||folder.startsWith(d+path.sep)||d.startsWith(folder+path.sep))throw Error('La cartella Drive non può trovarsi dentro Data/ né contenerla');
 if(!fss.existsSync(path.join(d,'Vault','.kure-vault.json')))throw Error('Vault Kure non trovato: controlla il percorso Data/');
 if(!fss.existsSync(folder)||!fss.statSync(folder).isDirectory())throw Error('La cartella Drive locale deve esistere ed essere disponibile offline');
 return {d,folder};
}
function savedFiles(backup,password){
 const parsed=decryptBackup(backup,password);
 if(parsed.format!==2)throw Error('Per questa procedura serve un backup Markdown Vault v2');
 return new Map(parsed.files.map(f=>[f.path,fingerprint(Buffer.from(f.data,'base64'))]));
}
function checkAppStopped(dir){
 for(const name of ['.pfm-node.lock','.kure-electron.lock']){
  const lock=path.join(dir,name);
  if(fss.existsSync(lock))throw Error(`Chiudi Kure prima del backup: trovato ${name}`);
 }
}
export async function publish({dataDir,driveFolder,password}){
 const {d,folder}=pathCheck(dataDir,driveFolder);checkAppStopped(d);
 if(typeof password!=='string'||password.length<12)throw Error('Passphrase: almeno 12 caratteri');
 const release=acquireWriter(d);let bytes;try{bytes=createBackup({root:d,password});}finally{release();}
 const digest=fingerprint(bytes);
 const date=new Date().toISOString().replaceAll(':','-');
 const filename=`Kure-${date}-${digest.slice(0,12)}.kurebak`;
 const dest=path.join(folder,filename),temp=path.join(folder,'.'+filename+'.'+randomUUID()+'.tmp');
 try{
  await fs.writeFile(temp,bytes,{flag:'wx',mode:0o600});await fs.rename(temp,dest);
 } finally {await fs.rm(temp,{force:true});}
 return {name:filename,bytes:bytes.length,sha256:digest,files:savedFiles(bytes,password).size};
}
export async function inspect(driveFolder){
 const rows=[];
 for(const entry of await fs.readdir(driveFolder,{withFileTypes:true})){
  if(!entry.isFile()||!/^Kure-\d{4}-.*\.kurebak$/.test(entry.name))continue;
  const name=path.join(driveFolder,entry.name),stat=await fs.stat(name);
  rows.push({name:entry.name,bytes:stat.size,modified_at:stat.mtime.toISOString()});
 }
 return rows.sort((a,b)=>b.name.localeCompare(a.name));
}
export async function compare({dataDir,snapshot,password}){
 if(!fss.existsSync(path.join(dataDir,'Vault','.kure-vault.json')))throw Error('Data/ non valido');
 const local=savedFiles(createBackup({root:dataDir,password}),password);
 const remote=savedFiles(await fs.readFile(snapshot),password);
 const changed=[];let same=0;
 for(const file of new Set([...local.keys(),...remote.keys()])){
  if(local.get(file)===remote.get(file))same++;
  else changed.push({path:file,status:local.has(file)?remote.has(file)?'different':'only-local':'only-snapshot'});
 }
 return {same,changed:changed.sort((a,b)=>a.path.localeCompare(b.path)),safe_to_automerge:false};
}
export async function restoreIntoNew({snapshot,target,password}){
 const data=await fs.readFile(snapshot);
 const result=restoreBackup(data,password,target);
 if(!fss.existsSync(path.join(target,'Vault','.kure-vault.json')))throw Error('Il backup non conteneva il manifesto del Vault');
 return result;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [action,a,b]=process.argv.slice(2);
 const password=process.env.KURE_BACKUP_PASSWORD;
 try {
  if(action==='publish')console.log(JSON.stringify(await publish({dataDir:a,driveFolder:b,password}),null,2));
  else if(action==='list')console.log(JSON.stringify(await inspect(a),null,2));
  else if(action==='compare')console.log(JSON.stringify(await compare({dataDir:a,snapshot:b,password}),null,2));
  else if(action==='restore')console.log(JSON.stringify(await restoreIntoNew({snapshot:a,target:b,password}),null,2));
  else {console.error('Usage: publish DATA_DIR DRIVE_FOLDER | list DRIVE_FOLDER | compare DATA_DIR SNAPSHOT | restore SNAPSHOT NEW_DATA_DIR');process.exitCode=2;}
 }catch(e){console.error('Kure Drive:',e.message);process.exitCode=1;}
}
