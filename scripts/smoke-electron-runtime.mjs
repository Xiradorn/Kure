// Runs in the bundled Node (ELECTRON_RUN_AS_NODE), on a throwaway Vault only.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {coreModule} from '../services/core-path.mjs';
const dir=process.env.KURE_SMOKE_DIR;
if(!dir || !path.isAbsolute(dir) || !fs.existsSync(dir))throw Error('Temporary smoke directory required');
const dataDir=path.join(dir,'Data');
if(fs.existsSync(dataDir)&&fs.readdirSync(dataDir).length)throw Error('Smoke Data must be empty');
const base=fileURLToPath(new URL('../',import.meta.url));
const packaged=path.join(base,'Kure','App','resources','app','src','server','app.mjs');
const source=path.join(base,'Kure','App','src','server','app.mjs');
const {startApplication}=await import(pathToFileURL(fs.existsSync(packaged)?packaged:source).href);
const {createBackup,decryptBackup}=await coreModule('backup.mjs');
const {loadOrGenerateCertificate}=await coreModule('cert.mjs');
const {validateVault}=await import('../services/mcp/src/vault.mjs');
let instance;try{
 instance=await startApplication({dataDir,port:0});
 const result=await fetch(instance.url,{signal:AbortSignal.timeout(10000)});
 if(!result.ok||!(await result.text()).includes('Kure'))throw Error('Backend smoke failed');
 const password='kure-test-only-passphrase';
 const bytes=createBackup({root:dataDir,password});
 if(decryptBackup(bytes,password).format!==2)throw Error('Backup crypto failed');
 if(!loadOrGenerateCertificate(dataDir).fingerprint)throw Error('TLS crypto failed');
 const check=await validateVault(path.join(dataDir,'Vault'));
 if(!check.ok)throw Error('MCP validation failed');
 await instance.stop();instance=null;
 if(fs.existsSync(path.join(dataDir,'.kure-writer.lock')))throw Error('Writer lock remains');
 fs.writeFileSync(path.join(dir,'success.json'),JSON.stringify({ok:true,node:process.versions.node,electron:process.versions.electron||null,backend:true,backupCrypto:true,tlsCrypto:true,mcp:true,writerReleased:true},null,2));
}finally{if(instance)await instance.stop();}
