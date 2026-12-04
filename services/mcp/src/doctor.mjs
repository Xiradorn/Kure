import { fileURLToPath } from 'node:url';
import { vaultPathFromEnv,validateVault } from './vault.mjs';
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const r=await validateVault(vaultPathFromEnv());
 console.log(JSON.stringify({ok:r.ok,total:r.total,checked:r.checked,warnings:r.warnings},null,2));
 process.exitCode=r.ok?0:1;
}
