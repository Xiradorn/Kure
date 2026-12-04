import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../fixtures/demo-Vault/',import.meta.url));
const server=fileURLToPath(new URL('../src/server.mjs',import.meta.url));
test('stdio MCP drains all concurrent JSON RPC requests before exit',async()=>{
 const p=spawn(process.execPath,[server],{env:{...process.env,KURE_VAULT_PATH:root},stdio:['pipe','pipe','pipe']});
 let data=''; p.stdout.setEncoding('utf8');p.stdout.on('data',x=>{data+=x;});
 p.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25'}})+'\n');
 p.stdin.write(JSON.stringify({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'kure_inventory',arguments:{}}})+'\n');
 p.stdin.end();
 const code=await Promise.race([new Promise(res=>p.on('close',res)),new Promise((_,rej)=>setTimeout(()=>{p.kill();rej(Error('timeout'));},4000))]);
 assert.equal(code,0);
 const lines=data.trim().split('\n').map(x=>JSON.parse(x));
 assert.deepEqual(lines.map(x=>x.id).sort(),[1,2]);
 assert.equal(lines.find(x=>x.id===2).result.isError,false);
});
