import { fileURLToPath } from 'node:url';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {promisify} from 'node:util';
import {vaultPathFromEnv} from './vault.mjs';
const scrypt=promisify(crypto.scrypt);
const MAGIC=Buffer.from('KUREBK01','ascii');
const MAX_TOTAL=128*1024*1024;
const MAX_ITEM=16*1024*1024;
async function collect(root){
 const files=[];let total=0;
 async function walk(base){
  for(const entry of await fs.readdir(base,{withFileTypes:true})){
   if(entry.name==='.git'||entry.name.startsWith('.sync-'))continue;
   const p=path.join(base,entry.name);
   if(entry.isSymbolicLink())throw Error('Symlinks not allowed in backup');
   if(entry.isDirectory())await walk(p);
   else if(entry.isFile()){
    const s=await fs.stat(p);if(s.size>MAX_ITEM)throw Error('File too large for bounded backup');
    total+=s.size;if(total>MAX_TOTAL)throw Error('Vault exceeds safe backup size; use specialized streaming archiver');
    files.push({path:path.relative(root,p).split(path.sep).join('/'),content:(await fs.readFile(p)).toString('base64')});
   }
  }
 }
 await walk(root);return files;
}
async function derive(password,salt){return await scrypt(password,salt,32,{N:16384,r:8,p:1,maxmem:32*1024*1024});}
export async function backup(root,target,password){
 if(!password ||password.length<12)throw Error('Backup passphrase must be at least 12 characters');
 const files=await collect(root), salt=crypto.randomBytes(16),iv=crypto.randomBytes(12);
 const key=await derive(password,salt);
 const cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
 const source=Buffer.from(JSON.stringify({version:1,files}),'utf8');
 const body=Buffer.concat([cipher.update(source),cipher.final()]);
 const bytes=Buffer.concat([MAGIC,salt,iv,cipher.getAuthTag(),body]);
 await fs.mkdir(path.dirname(target),{recursive:true});
 const tmp=target+'.'+crypto.randomUUID()+'.tmp';
 try{await fs.writeFile(tmp,bytes,{flag:'wx',mode:0o600});await fs.rename(tmp,target);}catch(e){await fs.rm(tmp,{force:true});throw e;}
 return {path:target,files:files.length,bytes:bytes.length};
}
export async function restore(source,target,password){
 const bytes=await fs.readFile(source);
 if(!bytes.subarray(0,8).equals(MAGIC)||bytes.length<52)throw Error('Not a valid Kure backup');
 const key=await derive(password,bytes.subarray(8,24));
 const decipher=crypto.createDecipheriv('aes-256-gcm',key,bytes.subarray(24,36));
 decipher.setAuthTag(bytes.subarray(36,52));
 const decoded=JSON.parse(Buffer.concat([decipher.update(bytes.subarray(52)),decipher.final()]).toString('utf8'));
 if(decoded.version!==1||!Array.isArray(decoded.files))throw Error('Invalid backup content');
 // Restore only into a NEW empty directory: never overwrite existing real Vault.
 await fs.mkdir(target,{recursive:false});
 try{
  for(const f of decoded.files){
   if(typeof f.path!=='string'||f.path.startsWith('/')||f.path.includes('\\')||f.path.split('/').some(s=>s==='..'||s==='.'||!s))throw Error('Unsafe backup path');
   const dest=path.resolve(target,...f.path.split('/'));
   if(!dest.startsWith(path.resolve(target)+path.sep))throw Error('Escaping restore path');
   await fs.mkdir(path.dirname(dest),{recursive:true});
   await fs.writeFile(dest,Buffer.from(f.content,'base64'),{flag:'wx',mode:0o600});
  }
 }catch(e){await fs.rm(target,{recursive:true,force:true});throw e;}
 return {files:decoded.files.length,target};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const [action,file,target]=process.argv.slice(2);
 const password=process.env.KURE_BACKUP_PASSWORD;
 try{
  if(action==='create'){console.log(await backup(vaultPathFromEnv(),file,password));}
  else if(action==='restore'){if(!target)throw Error('Supply a new empty target directory');console.log(await restore(file,target,password));}
  else {console.error('Usage: KURE_BACKUP_PASSWORD=... node src/backup.mjs create /backup/path.kurebk | restore /backup/path.kurebk /new/target');process.exitCode=2;}
 }catch(e){console.error(e.message);process.exitCode=1;}
}
