import fs from 'node:fs';
import path from 'node:path';
const root=process.argv[2];
if(!root||process.argv[3]!=='--kure-closed'){console.error('Usage: node scripts/recover-lock.mjs /path/Data --kure-closed');process.exit(2);}
const file=path.join(path.resolve(root),'.kure-writer.lock');
if(!fs.existsSync(file)){console.log('Nessun lock da recuperare');process.exit(0);}
const owner=JSON.parse(fs.readFileSync(file,'utf8'));
if(!Number.isSafeInteger(owner.pid)||owner.pid<=0)throw Error('Lock non valido: controllare manualmente a Kure chiuso');
try{process.kill(owner.pid,0);throw Error('Processo ancora attivo: non rimuovere il lock');}catch(e){if(e.code!=='ESRCH')throw e;}
if(JSON.parse(fs.readFileSync(file,'utf8')).token!==owner.token)throw Error('Lock cambiato: interrompo il recupero');
fs.unlinkSync(file);console.log('Lock obsoleto rimosso; il journal verrà recuperato al prossimo avvio.');
