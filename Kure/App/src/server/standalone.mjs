import path from 'node:path';
import { startApplication } from './app.mjs';
const dir=process.env.PFM_DATA_DIR||path.resolve(process.cwd(),'data');
const app=await startApplication({dataDir:dir,port:Number(process.env.PFM_PORT||0)});
console.log('Personal Finance Manager');
console.log('Apri nel browser:',app.url);
console.log('Dati locali:',app.dataDir);
console.log('LAN: spenta (attivabile nelle impostazioni).');
async function shutdown(){await app.stop();process.exit(0);}
process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);
