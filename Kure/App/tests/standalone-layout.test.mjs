import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../../../',import.meta.url));
test('Distribution resources/app uses a single core with functioning MCP and Drive, no legacy launcher',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kure-standalone-test-'));
 try {
  const app=path.join(dir,'Kure','App','resources','app');fs.mkdirSync(app,{recursive:true});
  for(const name of ['src','public','electron','package.json','VERSIONE.txt'])fs.cpSync(path.join(root,'Kure','App',name),path.join(app,name),{recursive:true});
  fs.mkdirSync(path.join(dir,'services'),{recursive:true});
  fs.copyFileSync(path.join(root,'services','core-path.mjs'),path.join(dir,'services','core-path.mjs'));
  for(const name of ['mcp','drive'])fs.cpSync(path.join(root,'services',name,'src'),path.join(dir,'services',name,'src'),{recursive:true});
  fs.mkdirSync(path.join(dir,'scripts'));fs.copyFileSync(path.join(root,'scripts','smoke-electron-runtime.mjs'),path.join(dir,'scripts','smoke-electron-runtime.mjs'));
  const smoke=path.join(dir,'smoke');fs.mkdirSync(smoke);
  const r=spawnSync(process.execPath,[path.join(dir,'scripts','smoke-electron-runtime.mjs')],{env:{...process.env,KURE_SMOKE_DIR:smoke},encoding:'utf8',timeout:30000});
  assert.equal(r.status,0,r.stderr||r.stdout||String(r.error));
  const proof=JSON.parse(fs.readFileSync(path.join(smoke,'success.json'),'utf8'));assert.equal(proof.ok,true);assert.equal(proof.mcp,true);assert.equal(proof.writerReleased,true);
  assert.equal(fs.existsSync(path.join(dir,'Kure','App','src')),false,'No duplicated core in packaged distribution');
  const code=`import {publish} from './services/drive/src/snapshots.mjs';import {mergeSnapshots} from './services/drive/src/merge.mjs';import {callTool} from './services/mcp/src/server.mjs';if(typeof publish!=='function'||typeof mergeSnapshots!=='function'||typeof callTool!=='function')process.exit(1);const r=await callTool(${JSON.stringify(path.join(smoke,'Data','Vault'))},'kure_validate');if(!r.ok)process.exit(1);`;
  const tools=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:dir,encoding:'utf8',timeout:15000});assert.equal(tools.status,0,tools.stderr);
  for(const name of ['Kure.exe','Kure-Precedente.exe','PersonalFinanceManager.exe','start.mjs'])assert.equal(fs.existsSync(path.join(root,'Kure','App',name)),false);
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
