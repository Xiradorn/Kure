import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const file=fileURLToPath(new URL('../electron/main.cjs',import.meta.url));
test('Development and packaged Electron use Kure/Data sibling of App, never source parent Data',()=>{
 const s=readFileSync(file,'utf8');
 assert.match(s,/return path\.resolve\(__dirname, '\.\.'\); \/\/ App\//);
 const appFolder=path.dirname(path.dirname(file));
 assert.equal(path.resolve(appFolder,'..','Data'),path.resolve(appFolder,'../Data'));
 assert.match(s,/PORTABLE_EXECUTABLE_DIR/);
 assert.match(s,/const dataDir = process\.env\.PFM_DATA_DIR/);
});
