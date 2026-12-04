import {validateVaultDirectory} from './vault.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,scryptSync,createCipheriv,createDecipheriv,randomUUID} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';

const LEGACY_MAGIC=Buffer.from('PFMBK1');
const VAULT_MAGIC=Buffer.from('KUREV2');
function derive(password,salt){
  if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Password di backup: tra 12 e 256 caratteri');
  return scryptSync(password,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024});
}
const safeDoc=s=>/^[a-f0-9-]{36}\.(xml|pdf)$/i.test(s);
const isSafeRel=s=>{
  if(typeof s!=='string'||s.length>300||s.includes('\\')||s.includes('\0')||path.isAbsolute(s)||s.split('/').some(p=>!p||p==='.'||p==='..'))return false;
  return s.startsWith('Vault/') || s.startsWith('documents/') || s==='security/users.json' || s==='desktop-preferences.json';
};
function safeWalk(root,dir){
  const base=path.join(root,dir);if(!fs.existsSync(base))return [];
  const files=[];
  function walk(abs){
    for(const entry of fs.readdirSync(abs,{withFileTypes:true})){
      const dest=path.join(abs,entry.name);
      if(entry.isSymbolicLink())throw Error('Link simbolici non supportati nel backup');
      if(entry.isDirectory())walk(dest);
      else if(entry.isFile()){
        const rel=path.relative(root,dest).replaceAll(path.sep,'/');
        if(!isSafeRel(rel))throw Error('Percorso backup non consentito');
        files.push(rel);
      }
    }
  }
  walk(base);return files.sort();
}
export function createBackup({root,password}){
  validateVaultDirectory(root);
  let data;
  {
    const files=safeWalk(root,'Vault'); // Markdown records and optional hero imagery; original invoices are not part of new backups.
    const users=path.join(root,'security','users.json');if(fs.existsSync(users))files.push('security/users.json');
    if(fs.existsSync(path.join(root,'desktop-preferences.json')))files.push('desktop-preferences.json');
    let total=0;
    data={format:2,created_at:new Date().toISOString(),files:files.map(rel=>{
      const raw=fs.readFileSync(path.join(root,rel));total+=raw.length;
      if(total>120*1024*1024)throw Error('Backup oltre 120 MB: utilizzare un archivio esterno');
      return {path:rel,data:raw.toString('base64')};
    })};
  }
  validateStaged(data,root);
  const zipped=gzipSync(Buffer.from(JSON.stringify(data)),{level:6});
  const salt=randomBytes(16),nonce=randomBytes(12),key=derive(password,salt);
  const cipher=createCipheriv('aes-256-gcm',key,nonce);
  const encrypted=Buffer.concat([cipher.update(zipped),cipher.final()]);
  return Buffer.concat([VAULT_MAGIC,salt,nonce,cipher.getAuthTag(),encrypted]);
}
export function decryptBackup(blob,password){
  if(!Buffer.isBuffer(blob)||blob.length<50||(!blob.subarray(0,6).equals(VAULT_MAGIC)&&!blob.subarray(0,6).equals(LEGACY_MAGIC)))throw Error('Formato backup sconosciuto');
  const salt=blob.subarray(6,22),nonce=blob.subarray(22,34),tag=blob.subarray(34,50);
  const decipher=createDecipheriv('aes-256-gcm',derive(password,salt),nonce);decipher.setAuthTag(tag);
  let unpacked;
  try{unpacked=gunzipSync(Buffer.concat([decipher.update(blob.subarray(50)),decipher.final()]),{maxOutputLength:260*1024*1024});}
  catch{throw Error('Password errata o backup danneggiato');}
  const data=JSON.parse(unpacked.toString('utf8'));
  if(blob.subarray(0,6).equals(VAULT_MAGIC)){
    if(data.format!==2||!Array.isArray(data.files))throw Error('Struttura Vault non valida');
    const known=new Set();
    for(const file of data.files){
      if(!isSafeRel(file.path)||known.has(file.path)||!/^[A-Za-z0-9+/]*={0,2}$/.test(file.data))throw Error('Percorso o contenuto non valido nel backup');
      known.add(file.path);
    }
    data.docs=data.files.filter(f=>f.path.startsWith('documents/')).map(f=>({file:path.basename(f.path),data:f.data}));
  }else{
    if(data.format!==1||!Array.isArray(data.docs)||typeof data.database!=='string')throw Error('Struttura backup legacy non valida');
    for(const doc of data.docs)if(!safeDoc(doc.file)||!/^[A-Za-z0-9+/]*={0,2}$/.test(doc.data))throw Error('Nome documento non sicuro');
  }
  return data;
}
function writeSnapshot(data,dir){
 for(const file of data.files){const dest=path.join(dir,file.path);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,Buffer.from(file.data,'base64'),{flag:'wx',mode:0o600});}
 validateVaultDirectory(dir);
}
function validateStaged(data,root){
 const temp=fs.mkdtempSync(path.join(path.dirname(path.resolve(root)),'.kure-verify-'));
 try{writeSnapshot(data,temp);}finally{fs.rmSync(temp,{recursive:true,force:true});}
}
export function restoreBackup(blob,password,targetDir){
  if(fs.existsSync(targetDir)&&fs.readdirSync(targetDir).length)throw Error('La cartella di destinazione non è vuota');
  const data=decryptBackup(blob,password);
  if(data.format===2){
    const target=path.resolve(targetDir);fs.mkdirSync(path.dirname(target),{recursive:true});
    const stage=fs.mkdtempSync(path.join(path.dirname(target),'.kure-restore-'));
    try{writeSnapshot(data,stage);fs.mkdirSync(path.join(stage,'backups'),{recursive:true});
      if(fs.existsSync(target))fs.rmdirSync(target); // only an empty directory may be replaced
      fs.renameSync(stage,target);
    }finally{fs.rmSync(stage,{recursive:true,force:true});}
    return {created_at:data.created_at,documents:data.docs.length,format:'markdown-vault'};
  }
  fs.mkdirSync(targetDir,{recursive:true});fs.mkdirSync(path.join(targetDir,'backups'),{recursive:true});
  // Old backups remain importable: on next Kure start finance.db is migrated to Markdown.
  fs.mkdirSync(path.join(targetDir,'documents'),{recursive:true});
  fs.writeFileSync(path.join(targetDir,'finance.db'),Buffer.from(data.database,'base64'),{flag:'wx'});
  for(const doc of data.docs)fs.writeFileSync(path.join(targetDir,'documents',doc.file),Buffer.from(doc.data,'base64'),{flag:'wx'});
  // Le sessioni del vecchio archivio non vengono mai importate nel Vault.
  return {created_at:data.created_at,documents:data.docs.length,format:'legacy-sqlite'};
}
