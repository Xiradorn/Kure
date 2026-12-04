import {existsSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const data=path.join(root,'Kure','Data');
if(existsSync(data)){
 const entries=readdirSync(data).filter(name=>!['.keep','README.txt','README-VAULT.txt'].includes(name));
 if(entries.length){console.error('ERRORE: Kure/Data contiene file che non devono essere distribuiti:',entries);process.exit(1);}
}
console.log('OK: nessun dato finanziario reale nel progetto.');
