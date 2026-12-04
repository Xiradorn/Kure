import {existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
export async function coreModule(file){
 if(!/^[a-z-]+\.mjs$/.test(file))throw Error('Nome modulo core non valido');
 const packaged=path.join(root,'Kure','App','resources','app','src','core',file);
 const source=path.join(root,'Kure','App','src','core',file);
 const target=existsSync(packaged)?packaged:source;
 return import(pathToFileURL(target).href);
}
