import {coreModule} from '../../core-path.mjs';
const {validateVaultDirectory}=await coreModule('vault.mjs');
const {parseFrontmatter,accountStats}=await coreModule('model.mjs');
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Only business data and knowledge. No users, tokens, credentials or passwords.
export const CATEGORIES = Object.freeze(['conti','movimenti','fatture','budget','scadenze','fisco','accantonamenti','risparmi','report','reports','knowledge']);
const RECORD_KEYS = Object.freeze({conti:'id',movimenti:'id',fatture:'id',scadenze:'id',accantonamenti:'id','fisco/profili':'year','fisco/obblighi':'id','fisco/versamenti':'id'});
function recordKey(file){return RECORD_KEYS[Object.keys(RECORD_KEYS).sort((a,b)=>b.length-a.length).find(k=>file.startsWith(k+'/'))] || 'id';}
const MAX_FILE = 1_000_000;
export async function realVaultRecords(root){try{await fs.access(path.join(root,'.kure-vault.json'));}catch(e){if(e.code==='ENOENT')return null;throw e;}return validateVaultDirectory(path.dirname(root),{publicOnly:true});}

function parseScalar(s) {
  const t = s.trim();
  if (t === '' || t === 'null' || t === '~') return null;
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (/^[+-]?\d+(?:\.\d+)?$/.test(t)) return Number(t);
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    if (t[0] === '"') { try { return JSON.parse(t); } catch { return t.slice(1,-1); } }
    return t.slice(1,-1).replace(/''/g,"'");
  }
  if (t.startsWith('[') && t.endsWith(']')) {
    try { return JSON.parse(t); } catch { return t.slice(1,-1).split(',').map(parseScalar); }
  }
  return t;
}

// Conservative YAML frontmatter reader: scalars and inline arrays only.
// Nested properties are left uninterpreted rather than silently misparsed.
export function parseMarkdown(text) {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) return { fields:{}, body:normalized, warnings:['missing frontmatter'] };
  const end = normalized.indexOf('\n---\n', 4);
  if (end < 0) return { fields:{}, body:normalized, warnings:['unterminated frontmatter'] };
  const fields = {}, warnings = [];
  const yaml = normalized.slice(4, end);
  for (const [i, line] of yaml.split('\n').entries()) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    if (/^\s/.test(line)) { warnings.push(`nested YAML line ${i+1} not interpreted`); continue; }
    const m = line.match(/^([\w.-]+):\s*(.*?)\s*$/);
    if (!m) { warnings.push(`invalid YAML line ${i+1}`); continue; }
    if (Object.hasOwn(fields, m[1])) warnings.push(`duplicate key ${m[1]}`);
    fields[m[1]] = parseScalar(m[2]);
  }
  return { fields, body:normalized.slice(end+5), warnings };
}

export function vaultPathFromEnv() {
  const root = process.env.KURE_VAULT_PATH;
  if (!root || !path.isAbsolute(root)) throw new Error('Set KURE_VAULT_PATH to an absolute path of Data/Vault.');
  return path.resolve(root);
}

export function validateRelativeFile(rel) {
  if (typeof rel !== 'string' || rel.length > 512 || rel.includes('\\') || rel.includes('\0') || path.posix.isAbsolute(rel)) throw new Error('Invalid relative path');
  const p = path.posix.normalize(rel);
  if (p === '.' || p.startsWith('../') || p.includes('/../') || !p.endsWith('.md')) throw new Error('Only Markdown files inside the Vault are allowed');
  if (!CATEGORIES.includes(p.split('/')[0]) || p.split('/').some(s=>s.startsWith('.'))) throw new Error('Directory is not allowed');
  return p;
}

export async function readRecord(root, rel) {
  const p = validateRelativeFile(rel);
  const base = await fs.realpath(root);
  const target = path.resolve(base, ...p.split('/'));
  if (!target.startsWith(base + path.sep)) throw new Error('Path outside Vault');
  const stat = await fs.lstat(target);
  if (stat.isSymbolicLink() || !stat.isFile() || stat.size > MAX_FILE) throw new Error('Invalid, symlinked or oversized Markdown file');
  const real = await fs.realpath(target);
  if (!real.startsWith(base+path.sep)) throw new Error('Symlink outside Vault');
  const data = await fs.readFile(real, 'utf8');
  const doc = /^\s*---[\s\S]*?\nschema:\s*["']?kure\./.test(data)?{...parseFrontmatter(data),warnings:[]}:parseMarkdown(data);
  return { path:p, ...doc };
}

export async function listFiles(root, category=null, max=20000) {
  if (category !== null && !CATEGORIES.includes(category)) throw new Error('Unknown category');
  const dirs = category ? [category] : CATEGORIES;
  const results=[];
  async function walk(rel,depth) {
    if(depth>32)throw Error('Vault nesting exceeds scan limit');if(results.length>=max)throw Error('Vault scan limit reached; no partial report is returned');
    const abs=path.join(root,...rel.split('/'));
    let ents;
    try { ents=await fs.readdir(abs,{withFileTypes:true}); } catch(e) { if(e.code==='ENOENT') return; throw e; }
    for (const e of ents.sort((a,b)=>a.name.localeCompare(b.name))) {
      if (e.name.startsWith('.')) continue;
      const p=rel+'/'+e.name;
      if (e.isDirectory()) await walk(p,depth+1);
      else if(e.isFile() && e.name.endsWith('.md')) results.push(p);
      if(results.length>=max)throw Error('Vault scan limit reached; no partial report is returned');
    }
  }
  for(const d of dirs) await walk(d,0);
  return results;
}

export async function inventory(root) {
  const paths=await listFiles(root);
  const counts=Object.fromEntries(CATEGORIES.map(c=>[c,0]));
  for(const p of paths) counts[p.split('/')[0]]++;
  return { total:paths.length, by_category:counts, root };
}

export async function validateVault(root, options={}) {
  const paths=await listFiles(root);
  const warnings=[],ids=new Map(), records=[];
  const limit=options.max_files ?? 20000;
  try{await realVaultRecords(root);}catch(e){warnings.push({path:'Vault',problem:e.message});}
  if(paths.length>limit)warnings.push({path:'Vault',problem:'Validation limit exceeded: partial scan'});
  for(const p of paths.slice(0,limit)){
    try{
      const row=await readRecord(root,p);
      const isKnowledge=p.startsWith('knowledge/');
      for(const warn of row.warnings) {if(!isKnowledge)warnings.push({path:p,problem:warn});}
      const key=recordKey(p),id=row.fields[key];
      if((id===null||id===undefined||id==='') && !isKnowledge) warnings.push({path:p,problem:`missing ${key}`});
      else if(id!==null&&id!==undefined){
        const unique=`${row.fields.schema||key}:${String(id)}`;
        if(ids.has(unique))warnings.push({path:p,problem:`duplicate ${key} with ${ids.get(unique)}`});
        else ids.set(unique,p);
      }
      records.push(row);
    } catch(e) { warnings.push({path:p,problem:e.message}); }
  }
  return {total:paths.length,checked:records.length,warnings:warnings.slice(0,1000),ok:warnings.length===0,records};
}

export function normalizeMoney(record){
  const f=record.fields;
  if(Number.isSafeInteger(f.amount_cents)) return f.amount_cents;
  if (typeof f.importo === 'number' && Number.isFinite(f.importo)) return Math.round(f.importo*100);
  if (typeof f.amount === 'number' && Number.isFinite(f.amount)) return Math.round(f.amount*100);
  return null;
}

export function monthlyTotals(records, month){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Month must be YYYY-MM');
  let income=0,expense=0,matched=0,excluded=0;
  for(const doc of records){
    const f=doc.fields;
    const date=String(f.occurred_on ?? f.date ?? f.data ?? f.occurred_at ?? '');
    if(!date.startsWith(month))continue;
    const type=String(f.kind ?? f.type ?? f.tipo ?? '').toLowerCase();
    if(['transfer','giroconto'].includes(type))continue;
    const value=normalizeMoney(doc);
    if(value===null || !Number.isSafeInteger(value) || value===0){excluded++;continue;}
    if(['income','entrata','credit'].includes(type))income+=Math.abs(value);
    else if(['expense','uscita','debit'].includes(type))expense+=Math.abs(value);
    else {excluded++;continue;}
    matched++;
  }
  return {month,income_cents:income,expense_cents:expense,net_cents:income-expense,matched,excluded,warning:'Report in sola lettura. Verificare sempre saldi e dati reali in Kure.'};
}

export function accountBalances(accounts, transactions){
 return accountStats(accounts.map(r=>r.fields).filter(a=>typeof a.id==='string'&&Number.isSafeInteger(a.opening_cents)),transactions.map(r=>r.fields).filter(t=>Number.isSafeInteger(t.amount_cents)))
 .map(a=>({id:a.id,name:String(a.name??a.id),type:String(a.type??''),archived:!!a.archived,track_balance:!!a.track_balance,opening_cents:a.opening_cents,balance_cents:a.balance_cents})).sort((a,b)=>a.name.localeCompare(b.name));
}

export function serviceRoot(){return path.dirname(fileURLToPath(import.meta.url));}
