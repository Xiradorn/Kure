import {coreModule} from '../../core-path.mjs';
const {periodTotals}=await coreModule('model.mjs');
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { vaultPathFromEnv, listFiles, readRecord, inventory, validateVault, monthlyTotals, accountBalances, realVaultRecords, CATEGORIES } from './vault.mjs';

// LOCAL stdio server, never binds a network port. No write-capable tools.
const roots = { version:'0.1.0',name:'kure-vault-private' };
const property=(type,description)=>({type,description});
const schema=(properties={},required=[])=>({type:'object',properties,required,additionalProperties:false});
export const TOOLS=[
 {name:'kure_inventory',description:'Count readable Markdown business records in the Kure Vault (no secrets).',inputSchema:schema()},
 {name:'kure_list',description:'List business Markdown files in one section, without revealing file content.',inputSchema:schema({category:{type:'string',enum:CATEGORIES},limit:property('integer','1–100 results'),offset:property('integer','Skip rows')},['category'])},
 {name:'kure_read',description:'Read a specific business Markdown record by its relative path. No access to security/ or users/.',inputSchema:schema({path:property('string','e.g. movimenti/2026/11/tx-001.md')},['path'])},
 {name:'kure_search',description:'Search known Kure business Markdown records for a text fragment.',inputSchema:schema({query:property('string','Search phrase'),category:{type:'string',enum:CATEGORIES},limit:property('integer','Max results 1–50')},['query'])},
 {name:'kure_validate',description:'Validate Markdown frontmatter, missing IDs and duplicate IDs.',inputSchema:schema()},
 {name:'kure_accounts',description:'Balances per account from Kure opening balances and signed movements; read-only, no credentials.',inputSchema:schema()},
 {name:'kure_monthly_totals',description:'Compute indicative income/expense totals from recognized simple transaction fields; transfers excluded.',inputSchema:schema({month:property('string','YYYY-MM')},['month'])}
];

const cap=(n,lo,hi,def)=>Number.isInteger(n)?Math.min(hi,Math.max(lo,n)):def;
export async function callTool(root,name,args={}){
 const tool=TOOLS.find(t=>t.name===name);
 if(!tool)throw new Error('Unknown tool');
 if(!args||typeof args!=='object'||Array.isArray(args))throw new Error('Invalid arguments');
 if(name==='kure_inventory')return await inventory(root);
 if(name==='kure_list'){
  const files=await listFiles(root,args.category);
  return {total:files.length,files:files.slice(cap(args.offset,0,100000,0),cap(args.offset,0,100000,0)+cap(args.limit,1,100,30))};
 }
 if(name==='kure_read'){
  const row=await readRecord(root,args.path);
  return {path:row.path,fields:row.fields,body:row.body.slice(0,16000),warnings:row.warnings};
 }
 if(name==='kure_search'){
  const q=String(args.query||'').trim().toLowerCase();if(!q || q.length>100)throw new Error('Search must be 1–100 characters');
  const files=await listFiles(root,args.category||null);
  const matches=[];for(const p of files){
   const rec=await readRecord(root,p);
   if(JSON.stringify(rec.fields).toLowerCase().includes(q)||rec.body.toLowerCase().includes(q)){
    matches.push({path:p,fields:rec.fields,excerpt:rec.body.slice(0,230)});
    if(matches.length>=cap(args.limit,1,50,20))break;
   }
  }return {count:matches.length,matches};
 }
 if(name==='kure_validate'){
  const o=await validateVault(root);return {total:o.total,checked:o.checked,ok:o.ok,warnings:o.warnings};
 }
 if(name==='kure_accounts'){
  const model=await realVaultRecords(root);if(model)return {accounts:accountBalances(model.accounts.map(fields=>({fields})),model.transactions.map(fields=>({fields})))};
  const [accounts,tx]=await Promise.all(['conti','movimenti'].map(async category=>Promise.all((await listFiles(root,category)).map(p=>readRecord(root,p)))));
  return {accounts:accountBalances(accounts,tx)};
 }
 if(name==='kure_monthly_totals'){
  const model=await realVaultRecords(root);if(model){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(args.month))throw Error('Month must be YYYY-MM');const t=periodTotals(model.transactions,args.month);return {month:args.month,income_cents:t.income,expense_cents:t.expense,net_cents:t.net,matched:model.transactions.filter(x=>x.kind!=='transfer'&&x.occurred_on.startsWith(args.month)).length,excluded:0};}
  const paths=await listFiles(root,'movimenti');
  const records=await Promise.all(paths.map(p=>readRecord(root,p)));
  return monthlyTotals(records,args.month);
 }
 throw new Error('Unknown tool');
}
const MAX_MSG=2_000_000;
export async function handleRpc(message,root){
 if(!message||message.jsonrpc!=='2.0'||typeof message.method!=='string')return {jsonrpc:'2.0',id:message?.id??null,error:{code:-32600,message:'Invalid Request'}};
 if(!Object.hasOwn(message,'id'))return null; // notifications
 const id=message.id;
 const result=x=>({jsonrpc:'2.0',id,result:x});
 const err=(code,txt,data)=>({jsonrpc:'2.0',id,error:{code,message:txt,...(data?{data}:{})}});
 try{
  const modern=message._meta?.['io.modelcontextprotocol/protocolVersion'];
  if(modern&&modern!=='2026-07-28')return err(-32022,'Unsupported protocol version',{supported:['2026-07-28','2025-11-25'],requested:modern});
  switch(message.method){
   case 'server/discover':return result({supportedVersions:['2026-07-28','2025-11-25'],serverInfo:roots,capabilities:{tools:{}}});
   case 'initialize':return result({protocolVersion:['2025-11-25','2025-03-26'].includes(message.params?.protocolVersion)?message.params.protocolVersion:'2025-11-25',serverInfo:roots,capabilities:{tools:{}}});
   case 'ping':return result({});
   case 'tools/list':return result({...modern?{resultType:'complete'}:{},tools:TOOLS});
   case 'tools/call':{
    const v=await callTool(root,message.params?.name,message.params?.arguments);
    let t=JSON.stringify(v);
    if(t.length>100000)t=t.slice(0,100000)+' [TRUNCATED]';
    return result({...modern?{resultType:'complete'}:{},content:[{type:'text',text:t}],isError:false});
   }
   default:return err(-32601,'Method not found');
  }
 }catch(e){
  if(message.method==='tools/call')return result({content:[{type:'text',text:e.message}],isError:true});
  return err(-32603,String(e.message));
 }
}

if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
 try{
  const root=vaultPathFromEnv();
  const readline=createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false});
  let pending=0,ended=false;
  const finish=()=>{if(ended&&pending===0)process.exit(0);};
  readline.on('line',async line=>{
   if(line.length>MAX_MSG)return;
   pending++;
   try{
    const reply=await handleRpc(JSON.parse(line),root);
    if(reply!==null)process.stdout.write(JSON.stringify(reply)+'\n');
   }catch(e){console.error('MCP request rejected:',e.message);}finally{pending--;finish();}
  });
  readline.on('close',()=>{ended=true;finish();});
 }catch(e){console.error('Kure MCP startup failed:',e.message);process.exit(2);}
}
