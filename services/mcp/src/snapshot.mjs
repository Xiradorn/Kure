import { fileURLToPath } from 'node:url';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { backup } from './backup.mjs';
import { vaultPathFromEnv } from './vault.mjs';

// Transport-agnostic encrypted immutable snapshots. Not a two-way sync engine.
export async function snapshotToFolder(vault,folder,password){
 const stamp=new Date().toISOString().replaceAll(':','-');
 const name=`Kure-Vault-${stamp}-${crypto.randomBytes(4).toString('hex')}.kurebk`;
 await fs.mkdir(folder,{recursive:true});
 return backup(vault,path.join(folder,name),password);
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const folder=process.argv[2];if(!folder)throw Error('Destination folder argument required (e.g. Google Drive Desktop synced folder)');
 const v=await snapshotToFolder(vaultPathFromEnv(),path.resolve(folder),process.env.KURE_BACKUP_PASSWORD);
 console.log(JSON.stringify(v,null,2));
}
