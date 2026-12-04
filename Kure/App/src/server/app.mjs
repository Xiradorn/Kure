import {categoryTotals,periodTotals,accountStats} from '../core/model.mjs';
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes} from 'node:crypto';
import os from 'node:os';
import {seedDemoVault} from '../core/demo.mjs';
import {openVault} from '../core/vault.mjs';
import {hashPassword,verifyPassword,newToken,digest,getCookie} from '../core/auth.mjs';
import {cents,dateOrThrow,percent,text} from '../core/money.mjs';
import {inspectFile,extractZip,sha256,fileExtension,splitInvoiceXml} from '../core/importers.mjs';
import {loadOrGenerateCertificate,localNetworkAddresses} from '../core/cert.mjs';
import {createBackup} from '../core/backup.mjs';

const publicDir=fileURLToPath(new URL('../../public/',import.meta.url));
const json=(res,code,data)=>{
  if(res.writableEnded)return;
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
};
const problem=(code,message)=>Object.assign(new Error(message),{status:code});
const roles={owner:3,editor:2,viewer:1};
const asInteger=(n,min,max)=>{const v=Number(n);if(!Number.isSafeInteger(v)||v<min||v>max)throw problem(400,'Numero non valido');return v;};
const allow=(user,min=2)=>{if(!user||(roles[user.role]??0)<min)throw problem(403,'Permessi insufficienti');};
const nowISO=()=>new Date().toLocaleDateString('sv-SE');
const parseBase64=s=>{if(typeof s!=='string'||s.length>35e6||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))throw problem(400,'Contenuto non valido');return Buffer.from(s,'base64');};
const getSettings=repo=>Object.fromEntries(repo.list("settings").filter(s=>s.key!=="kure_primary").map(v=>[v.key,Number(v.value)]));
const byDate=(key)=>((a,b)=>String(a[key]).localeCompare(String(b[key])));
const descending=(key)=>((a,b)=>String(b[key]).localeCompare(String(a[key])));

export async function startApplication({dataDir,port=0,demo=false,demoPassword=null}={}){
  if(!dataDir)throw new Error('dataDir richiesto');
  const store=openVault(dataDir),{repo,root,audit,transaction}=store;
  if(demo && !repo.count('users')){seedDemoVault(repo,demoPassword);store.flush();}
  const cookieName=demo?'kure_demo_sid':'pfm_sid';
  let demoInstance=null,demoDirectory=null;
  let lan=null, tls=null;const connections=new Set(),loginAttempts=new Map();
  const emit=(type,req)=>{
    // Identify the requesting UI instance so it never redraws for its own mutation.
    const id=req?.headers?.['x-kure-client'];
    const origin=typeof id==='string'&&/^[\w-]{8,128}$/.test(id)?id:null;
    if(req){(req.kureEvents??=new Map()).set(type,{type,origin,at:Date.now()});return;}
    for(const res of connections){try{res.write(`data: ${JSON.stringify({type,origin,at:Date.now()})}\n\n`);}catch{connections.delete(res);}}
  };
  const ownerExists=()=>repo.count('users',u=>u.role==='owner')>0;
  const getUser=req=>{
    const token=getCookie(req,cookieName);if(!token)return null;
    const sess=repo.get('sessions',digest(token));
    const u=sess&&repo.get('users',sess.user_id);
    return u&&!u.disabled&&sess.expires_at>Date.now()?{id:u.id,username:u.username,role:u.role}:null;
  };
  const body=async req=>{
    let b=[],n=0;
    for await (const chunk of req){n+=chunk.length;if(n>35*1024*1024)throw problem(413,'Richiesta troppo grande');b.push(chunk);}
    try {return JSON.parse(Buffer.concat(b).toString('utf8')||'{}');}catch{throw problem(400,'JSON non valido');}
  };
  function cookies(res,token,req,clear=false){const secure=req.socket.encrypted?'; Secure':'';res.setHeader('Set-Cookie',`${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${clear?0:12*3600}${secure}`);}
  const invoices=()=>repo.list('invoices').sort(descending('issue_date')).map(i=>{
    const paid_cents=repo.sum('transactions',t=>Math.abs(t.amount_cents),t=>t.invoice_id===i.id);
    return {...i,paid_cents,status:paid_cents<=0?'unpaid':paid_cents>=i.total_cents?'paid':'partial'};
  });
  const accounts=()=>accountStats(repo.list('accounts'),repo.list('transactions')).sort((a,b)=>a.archived-b.archived||a.name.localeCompare(b.name));
  const dashboard=(selectedMonth=null)=>{
    const month=selectedMonth||nowISO().slice(0,7),year=month.slice(0,4);
    const balances=accounts(),total=balances.reduce((s,a)=>s+(a.archived||!a.track_balance?0:a.balance_cents),0);
    const reserves=repo.sum('reserves',r=>r.amount_cents);
    const {income,expense:expenses}=periodTotals(repo.list('transactions'),month);
    const start=nowISO(),end=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
    const bills=repo.sum('bills',b=>b.amount_cents,b=>!b.paid&&b.due_date>=start&&b.due_date<=end);
    const fiscalDue=repo.sum('fiscal_obligations',o=>Math.max(0,(o.confirmed_cents??o.estimated_cents)-repo.sum('fiscal_payments',p=>p.amount_cents,p=>p.obligation_id===o.id)),o=>o.due_date>=start&&o.due_date<=end);
    const yearlyInvoiced=repo.sum('invoices',i=>i.total_cents,i=>i.direction==='issued'&&i.issue_date.slice(0,4)===year);
    const upcoming=repo.filter('bills',b=>!b.paid).sort(byDate('due_date')).slice(0,8);
    const twelve=new Date(month+'-01T12:00:00');twelve.setMonth(twelve.getMonth()-11);const since=twelve.toISOString().slice(0,7);
    const monthlyMap=new Map();
    for(const t of repo.list('transactions')){
      const key=t.occurred_on.slice(0,7);if(key<since||key>month)continue;
      if(!monthlyMap.has(key))monthlyMap.set(key,{month:key,income:0,expense:0});
      const m=monthlyMap.get(key);if(t.kind==='income')m.income+=t.amount_cents;else if(t.kind==='expense')m.expense-=t.amount_cents;
    }
    const monthly=[...monthlyMap.values()].sort(byDate('month'));
    return {accounts:balances,total_cents:total,reserved_cents:reserves,available_cents:total-reserves,
      income_cents:income,expenses_cents:expenses,bills30_cents:bills,fiscal_due30_cents:fiscalDue,yearly_invoiced_cents:yearlyInvoiced,
      upcoming,monthly,categories:categoryTotals(repo.filter('transactions',t=>t.occurred_on.startsWith(month))),settings:getSettings(repo)};
  };
  // Il registro fiscale non è una seconda contabilità: ogni versamento si collega
  // a un movimento di uscita reale, creato qui o già registrato sul conto.
  const fiscalObligations=year=>repo.filter('fiscal_obligations',o=>o.tax_year===year)
    .sort((a,b)=>a.due_date.localeCompare(b.due_date)||a.title.localeCompare(b.title)).map(o=>{
      const paid_cents=repo.sum('fiscal_payments',p=>p.amount_cents,p=>p.obligation_id===o.id);
      return {...o,paid_cents,effective_cents:o.confirmed_cents??o.estimated_cents,
        balance_cents:Math.max(0,(o.confirmed_cents??o.estimated_cents)-paid_cents),
        difference_cents:o.confirmed_cents===null?null:o.confirmed_cents-o.estimated_cents,
        state:paid_cents===0?'pending':o.confirmed_cents!==null&&paid_cents>=o.confirmed_cents?'settled':'partial'};
    });
  const fiscalSummary=year=>{
    const obligations=fiscalObligations(year);
    return {year,obligations,estimated_cents:obligations.reduce((s,o)=>s+o.estimated_cents,0),
      confirmed_cents:obligations.reduce((s,o)=>s+(o.confirmed_cents??0),0),
      unconfirmed_count:obligations.filter(o=>o.confirmed_cents===null).length,
      paid_cents:obligations.reduce((s,o)=>s+o.paid_cents,0),balance_cents:obligations.reduce((s,o)=>s+o.balance_cents,0)};
  };
  const getObligation=id=>repo.get('fiscal_obligations',id);
  const getPayment=id=>repo.get('fiscal_payments',id);
  function saveInvoice(input,{filename=null,buffer=null,method='manual',forcedReview=false}={}){
    const direction=['issued','received'].includes(input.direction)?input.direction: (()=>{throw problem(400,'Direzione fattura non valida');})();
    const number=text(input.number,100),counterpart=text(input.counterpart,180);
    const issueDate=dateOrThrow(input.issue_date),dueDate=dateOrThrow(input.due_date,true);
    const total=cents(input.amount);
    if(total<0)throw problem(400,'Totale fattura negativo');
    const checksum=buffer?sha256(buffer):null;
    if(checksum&&repo.find('invoices',i=>i.file_sha256===checksum))throw problem(409,'Documento già importato');
    const same=repo.find('invoices',i=>i.direction===direction&&i.counterpart===counterpart&&i.number===number&&i.issue_date===issueDate);
    if(same)throw problem(409,'Possibile fattura duplicata (controparte, numero e data)');
    const id=randomUUID();
    // Import only structured, verified metadata. Never persist source XML/PDF bytes.
    // A SHA-256 fingerprint is kept to reject accidental duplicate imports.
    repo.insert('invoices',{id,direction,counterpart,vat_number:text(input.vat_number||'',40,false),number,issue_date:issueDate,due_date:dueDate,total_cents:total,source:method,review_required:forcedReview?1:0,file_name:filename,file_sha256:checksum,file_path:null});
    return id;
  }
  function readUpload(filename,base64){
    const data=parseBase64(base64),e=fileExtension(filename);
    if(data.length===0||data.length>25*1024*1024)throw problem(400,'File vuoto o maggiore di 25 MB');
    const files=e==='zip'?extractZip(data):[{name:filename,buffer:data}];
    const expanded=[];
    for(const file of files){
      if(fileExtension(file.name)!=='xml'){expanded.push(file);continue;}
      try{const bodies=splitInvoiceXml(file.buffer);for(const [i,buffer] of bodies.entries())expanded.push({name:bodies.length===1?file.name:file.name.replace(/\.xml$/i,`-fattura-${i+1}.xml`),buffer});}
      catch{expanded.push(file);} // preview displays per-file errors, not a truncated import
      if(expanded.length>100)throw problem(400,'Massimo 100 fatture per importazione');
    }
    return expanded;
  }
  function previewUpload(filename,base64){
    return readUpload(filename,base64).map(({name,buffer},index)=>{
      try {
        const info=inspectFile(name,buffer);
        return {index,filename:name,sha256:sha256(buffer),...info,
          duplicate:!!repo.find('invoices',i=>i.file_sha256===sha256(buffer)),
          size:buffer.length};
      } catch(e){return {index,filename:name,error:e.message,size:buffer.length};}
    });
  }
  async function handle(req,res){
    const url=new URL(req.url,'http://localhost');const p=url.pathname;
    const host=String(req.headers.host||'').toLowerCase(),port=req.socket.localPort;
    const allowedHosts=req.socket.encrypted?[`${lan?.host}:${port}`]:[`127.0.0.1:${port}`,`localhost:${port}`];
    if(!allowedHosts.includes(host))throw problem(403,'Host non autorizzato');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if(req.method!=='GET'&&req.method!=='HEAD'&&req.method!=='OPTIONS'){
      const origin=req.headers.origin;
      if(origin){const originURL=new URL(origin);if(originURL.host!==req.headers.host||originURL.protocol!==(req.socket.encrypted?'https:':'http:'))throw problem(403,'Richiesta cross-origin bloccata');}
      if(!p.startsWith('/api/'))throw problem(405,'Metodo non consentito');
      if(req.method!=='DELETE'&&req.headers['content-type']?.split(';')[0]!=='application/json')throw problem(415,'Content-Type application/json richiesto');
    }
    if(p.startsWith('/api/')){
      if(p==='/api/bootstrap'&&req.method==='GET')return json(res,200,{configured:ownerExists(),lan_active:!!lan});
      if(p==='/api/setup'&&req.method==='POST'){
        if(!req.socket.remoteAddress?.includes('127.0.0.1')&&!req.socket.remoteAddress?.includes('::1'))throw problem(403,'Inizializzazione consentita solo dall’host');
        const b=await body(req);
        const id=transaction(()=>{
          if(ownerExists())throw problem(409,'Configurazione già effettuata');
          const id=randomUUID();repo.insert('users',{id,username:text(b.username,64),password_hash:hashPassword(b.password),role:'owner'});return id;
        });return json(res,201,{created:true});
      }
      if(p==='/api/login'&&req.method==='POST'){
        const addr=req.socket.remoteAddress||'unknown';const stamp=Date.now();
        const previous=loginAttempts.get(addr);const attempt=(previous && previous.until>stamp)?previous:{fail:0,until:0};
        if(attempt.fail>=8&&attempt.until>stamp)throw problem(429,'Troppi tentativi: riprova più tardi');
        const b=await body(req), user=repo.find('users',u=>u.username.toLowerCase()===text(b.username,64).toLowerCase());
        if(!user||user.disabled||!verifyPassword(b.password,user.password_hash)){
          loginAttempts.set(addr,{fail:attempt.fail+1,until:stamp+5*60_000});
          throw problem(401,'Credenziali non valide');
        }
        loginAttempts.delete(addr);
        repo.deleteWhere('sessions',s=>s.expires_at<=stamp);
        const token=newToken();repo.insert('sessions',{token_hash:digest(token),user_id:user.id,expires_at:stamp+12*3600_000,created_at:stamp});
        cookies(res,token,req);return json(res,200,{user:{id:user.id,username:user.username,role:user.role}});
      }
      const user=getUser(req);
      if(!user)throw problem(401,'Accesso richiesto');
      if(p==='/api/logout'&&req.method==='POST'){
        repo.remove('sessions',digest(getCookie(req,cookieName)||''));
        cookies(res,'',req,true);return json(res,200,{ok:true});
      }
      if(p==='/api/me'&&req.method==='GET')return json(res,200,{user});
      if(p==='/api/events'&&req.method==='GET'){
        res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});
        res.kureRequest=req;connections.add(res);res.write(': ready\n\n');req.on('close',()=>connections.delete(res));return;
      }
      if(p==='/api/vault/status'&&req.method==='GET'){
        allow(user,3);return json(res,200,store.status());
      }
      if(p==='/api/vault/reload'&&req.method==='POST'){
        allow(user,3);const result=store.reload();emit('vault',req);emit('transactions',req);emit('accounts',req);emit('invoices',req);return json(res,200,{ok:true,...result});
      }
      if(p==='/api/hero'&&req.method==='GET'){
        const mode=repo.get('settings','kure_hero_mode')?.value||'reference';
        const dim=Number(repo.get('settings','kure_hero_dim')?.value??18);
        const x=Number(repo.get('settings','kure_hero_x')?.value??68),y=Number(repo.get('settings','kure_hero_y')?.value??46),zoom=Number(repo.get('settings','kure_hero_zoom')?.value??100);
        const directory=path.join(root,'Vault','assets','hero');
        const filename=fs.existsSync(directory)?fs.readdirSync(directory).find(n=>/^user-hero\.(png|jpg|webp)$/.test(n)):null;
        const revision=repo.get('settings','kure_hero_revision')?.value||
          (filename?String(fs.statSync(path.join(directory,filename)).mtimeMs):'none');
        return json(res,200,{mode,dim,x,y,zoom,custom_available:!!filename,revision});
      }
      if(p==='/api/hero/custom'&&req.method==='GET'){
        const dir=path.join(root,'Vault','assets','hero');
        const filename=fs.existsSync(dir)?fs.readdirSync(dir).find(n=>/^user-hero\.(png|jpg|webp)$/.test(n)):null;
        if(!filename)throw problem(404,'Nessuna immagine caricata');
        const ext=path.extname(filename);res.writeHead(200,{'Content-Type':ext==='.png'?'image/png':ext==='.jpg'?'image/jpeg':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
        return res.end(fs.readFileSync(path.join(dir,filename)));
      }
      if(p==='/api/hero'&&req.method==='PUT'){
        allow(user,3);const b=await body(req),mode=String(b.mode||'');
        if(!['reference','vector','custom'].includes(mode))throw problem(400,'Modalità hero non valida');
        const dim=asInteger(b.dim===undefined?Number(repo.get('settings','kure_hero_dim')?.value??18):b.dim,0,65);
        const x=asInteger(b.x===undefined?Number(repo.get('settings','kure_hero_x')?.value??68):b.x,0,100);
        const y=asInteger(b.y===undefined?Number(repo.get('settings','kure_hero_y')?.value??46):b.y,0,100);
        const zoom=asInteger(b.zoom===undefined?Number(repo.get('settings','kure_hero_zoom')?.value??100):b.zoom,100,250);
        if(mode==='custom'){
          const dir=path.join(root,'Vault','assets','hero');
          if(!fs.existsSync(dir)||!fs.readdirSync(dir).some(n=>/^user-hero\.(png|jpg|webp)$/.test(n)))throw problem(400,'Prima carica una immagine');
        }
        transaction(()=>{repo.upsert('settings',{key:'kure_hero_mode',value:mode});repo.upsert('settings',{key:'kure_hero_dim',value:String(dim)});repo.upsert('settings',{key:'kure_hero_x',value:String(x)});repo.upsert('settings',{key:'kure_hero_y',value:String(y)});repo.upsert('settings',{key:'kure_hero_zoom',value:String(zoom)});});
        audit(user,'hero.update',mode);emit('hero',req);return json(res,200,{mode,dim,x,y,zoom});
      }
      if(p==='/api/hero/upload'&&req.method==='POST'){
        allow(user,3);const b=await body(req),input=parseBase64(b.base64||''),max=8*1024*1024;
        if(input.length<64||input.length>max)throw problem(400,'Immagine vuota o oltre 8 MB');
        const ext=input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'png':
          (input[0]===0xff&&input[1]===0xd8&&input[2]===0xff)?'jpg':
          (input.toString('ascii',0,4)==='RIFF'&&input.toString('ascii',8,12)==='WEBP')?'webp':null;
        if(!ext)throw problem(400,'Sono supportati soltanto PNG, JPEG e WebP');
        const dir=path.join(root,'Vault','assets','hero');fs.mkdirSync(dir,{recursive:true});
        const dest=path.join(dir,'user-hero.'+ext),tmp=dest+'.'+randomUUID()+'.tmp';
        try{fs.writeFileSync(tmp,input,{flag:'wx',mode:0o600});fs.renameSync(tmp,dest);}finally{fs.rmSync(tmp,{force:true});}
        for(const f of fs.readdirSync(dir))if(/^user-hero\.(png|jpg|webp)$/.test(f)&&f!==path.basename(dest))fs.rmSync(path.join(dir,f),{force:true});
        const revision=randomUUID();
        transaction(()=>{
          repo.upsert('settings',{key:'kure_hero_mode',value:'custom'});
          repo.upsert('settings',{key:'kure_hero_revision',value:revision});
          // A replacement image must not inherit the old image's crop.
          repo.upsert('settings',{key:'kure_hero_x',value:'50'});
          repo.upsert('settings',{key:'kure_hero_y',value:'50'});
          repo.upsert('settings',{key:'kure_hero_zoom',value:'100'});
        });
        audit(user,'hero.upload',ext);emit('hero',req);
        return json(res,200,{ok:true,mode:'custom',custom_available:true,size:input.length,revision,x:50,y:50,zoom:100,dim:Number(repo.get('settings','kure_hero_dim')?.value??18)});
      }
      if(p==='/api/appearance'&&req.method==='GET'){
        const row=repo.get('settings','kure_primary');
        return json(res,200,{primary:row?.value||'#F18C94'});
      }
      if(p==='/api/appearance'&&req.method==='POST'){
        allow(user,3);const input=await body(req);
        const primary=String(input.primary||'').trim().toUpperCase();
        if(!/^#[0-9A-F]{6}$/.test(primary))throw problem(400,'Colore HEX non valido');
        repo.upsert('settings',{key:'kure_primary',value:primary});
        audit(user,'appearance.update','kure_primary');emit('appearance',req);
        return json(res,200,{primary});
      }
      if(p==='/api/export'&&req.method==='GET'){
        const dataset=url.searchParams.get('dataset')||'all';
        const format=url.searchParams.get('format')||'json';
        if(!['json','csv'].includes(format))throw problem(400,'Formato export non supportato');
        const columns={
          accounts:['id','name','type','opening_cents','track_balance','archived','created_at'],
          transactions:['id','account_id','invoice_id','occurred_on','amount_cents','kind','category','description','tax_relevant','transfer_group','created_at'],
          invoices:['id','direction','counterpart','vat_number','number','issue_date','due_date','total_cents','source','review_required','file_name','file_sha256','created_at'],
          bills:['id','title','amount_cents','due_date','category','paid','paid_on','note','created_at'],
          reserves:['id','label','amount_cents','kind','created_at'],
          fiscal:['id','tax_year','category','title','due_date','estimated_cents','confirmed_cents','f24_code','note','created_at'],
          fiscal_payments:['id','obligation_id','transaction_id','paid_on','amount_cents','source','note','created_at'],
          fiscal_profiles:['year','coefficient','income_tax_rate','inps_rate','deductible_inps_cents','note'],
          budget:['key','value'],categories:['category','movements_count','total_expenses_cents'],
          reports:['month','income_cents','expenses_cents'],
          audit:['id','user_id','username','action','target','at']
        };
        if(dataset!=='all'&&!Object.hasOwn(columns,dataset))throw problem(400,'Sezione export non valida');
        if(dataset==='all'||dataset==='audit'||dataset.startsWith('fiscal'))allow(user,3);
        if(dataset==='all'&&format!=='json')throw problem(400,'Esportazione completa disponibile in JSON');
        const exportedAt=new Date().toISOString();
        const fetchRows=name=>{
          const project=(source)=>source.map(row=>Object.fromEntries(columns[name].map(k=>[k,row[k]??null])));
          const sorted=(table,key,desc=false)=>repo.list(table).sort(desc?descending(key):byDate(key));
          if(name==='accounts')return project(repo.list('accounts').sort((a,b)=>a.name.localeCompare(b.name)));
          if(name==='transactions')return project(sorted('transactions','occurred_on',true));
          if(name==='invoices')return project(sorted('invoices','issue_date',true));
          if(name==='bills')return project(sorted('bills','due_date'));
          if(name==='reserves')return project(sorted('reserves','label'));
          if(name==='fiscal')return project(sorted('fiscal_obligations','due_date'));
          if(name==='fiscal_payments')return project(sorted('fiscal_payments','paid_on'));
          if(name==='fiscal_profiles')return project(sorted('fiscal_profiles','year'));
          if(name==='budget')return project(repo.filter('settings',s=>s.key.startsWith('plan_')||s.key.startsWith('emergency_')).sort(byDate('key')));
          if(name==='audit')return project(sorted('audit_log','at',true).map(a=>({...a,username:repo.get('users',a.user_id)?.username||null})));
          if(name==='categories'){
            const groups=new Map();for(const t of repo.filter('transactions',t=>t.kind==='expense')){
              const p=groups.get(t.category)||{category:t.category,movements_count:0,total_expenses_cents:0};
              p.movements_count++;p.total_expenses_cents-=t.amount_cents;groups.set(t.category,p);
            }return project([...groups.values()].sort((a,b)=>b.total_expenses_cents-a.total_expenses_cents));
          }
          if(name==='reports'){
            const months=new Map();for(const t of repo.list('transactions')){
              const m=t.occurred_on.slice(0,7),p=months.get(m)||{month:m,income_cents:0,expenses_cents:0};
              if(t.kind==='income')p.income_cents+=t.amount_cents;else if(t.kind==='expense')p.expenses_cents-=t.amount_cents;months.set(m,p);
            }return project([...months.values()].sort(byDate('month')));
          }
        };
        const name=dataset.replace(/[^a-z_]/g,'');
        const filename=`Kure-${name}-${nowISO()}.${format}`;
        res.setHeader('Content-Disposition',`attachment; filename="${filename}"`);
        if(dataset==='all'){
          const all=Object.fromEntries(Object.keys(columns).map(key=>[key,fetchRows(key)]));
          return json(res,200,{application:'Kure',exported_at:exportedAt,currency:'EUR',unit:'cents',note:'Allegati non inclusi: usa il backup cifrato per Vault e documenti.',datasets:all});
        }
        const rows=fetchRows(dataset);
        if(format==='json')return json(res,200,{application:'Kure',exported_at:exportedAt,currency:'EUR',unit:'cents',dataset,rows});
        const headers=columns[dataset];
        const escapeCsv=value=>{
          if(value===null||value===undefined)return '';
          let text=String(value);
          // Neutralizza formule CSV/Excel inserite in descrizioni o campi testuali.
          if(typeof value==='string' && /^[\s\x00-\x1f]*[=+@-]/.test(text))text="'"+text;
          return '"'+text.replace(/"/g,'""')+'"';
        };
        const csv='\ufeff'+[headers.map(escapeCsv).join(';'),...rows.map(row=>headers.map(h=>escapeCsv(row[h])).join(';'))].join('\r\n');
        res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
        return res.end(csv);
      }
      if(p==='/api/desktop-preferences'&&req.method==='GET'){
        const file=path.join(root,'desktop-preferences.json');let mode='quit';
        try{const b=JSON.parse(fs.readFileSync(file,'utf8'));if(['quit','tray'].includes(b.closeBehavior))mode=b.closeBehavior;}catch{}
        return json(res,200,{closeBehavior:mode});
      }
      if(p==='/api/desktop-preferences'&&req.method==='PUT'){
        allow(user,3);const b=await body(req);if(!['quit','tray'].includes(b.closeBehavior))throw problem(400,'Modalità di chiusura non valida');
        const dest=path.join(root,'desktop-preferences.json'),tmp=dest+'.tmp';
        fs.writeFileSync(tmp,JSON.stringify({closeBehavior:b.closeBehavior})+'\n',{mode:0o600});fs.renameSync(tmp,dest);
        audit(user,'desktop.close.behavior',b.closeBehavior);emit('desktop-preferences',req);return json(res,200,{closeBehavior:b.closeBehavior});
      }
      if(p==='/api/dashboard'&&req.method==='GET'){const period=url.searchParams.get('period');if(period&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw problem(400,'Periodo non valido');return json(res,200,dashboard(period));}
      if(p==='/api/accounts'&&req.method==='GET')return json(res,200,accounts());
      if(p==='/api/accounts'&&req.method==='POST'){
        allow(user);const b=await body(req),id=randomUUID();const track=b.track_balance===false||b.track_balance==='0'?0:1;
        const opening=track?cents(b.opening||'0'):0;
        repo.insert('accounts',{id,name:text(b.name),type:text(b.type||'bank',30),opening_cents:opening,archived:0,track_balance:track});
        audit(user,'account.create',id);emit('accounts',req);emit('transactions',req);return json(res,201,{id});
      }
      if(/^\/api\/accounts\/[\w-]+$/.test(p)&&req.method==='PATCH'){
        allow(user);const id=p.split('/').pop(),old=repo.get('accounts',id);
        if(!old)throw problem(404,'Conto non trovato');const b=await body(req);
        const track=b.track_balance===undefined?old.track_balance:(b.track_balance===false||b.track_balance==='0'?0:1);
        const opening=b.opening===undefined?old.opening_cents:(track?cents(b.opening):0);
        const name=b.name===undefined?old.name:text(b.name),type=b.type===undefined?old.type:text(b.type,30);
        const archived=b.archived===undefined?old.archived:(b.archived?1:0);
        repo.update('accounts',id,{name,type,opening_cents:opening,track_balance:track,archived});
        audit(user,'account.update',id);emit('accounts',req);emit('transactions',req);return json(res,200,{ok:true});
      }
      if(/^\/api\/accounts\/[\w-]+$/.test(p)&&req.method==='DELETE'){
        allow(user);const id=p.split('/').pop(),a=repo.get('accounts',id);
        if(!a)throw problem(404,'Conto non trovato');const b=await body(req);
        if(b.confirm_name!==a.name)throw problem(400,'Conferma il nome esatto del conto');
        const count=repo.count('transactions',t=>t.account_id===id);
        if(count&&!b.delete_movements)throw problem(409,'Il conto contiene movimenti: archiviarlo oppure confermare la cancellazione dei movimenti');
        const linked=repo.count('fiscal_payments',p=>repo.get('transactions',p.transaction_id)?.account_id===id);
        if(linked)throw problem(409,'Conto con versamenti F24 collegati: impossibile cancellarlo prima di scollegarli');
        const transfers=[...new Set(repo.filter('transactions',t=>t.account_id===id&&t.transfer_group).map(t=>t.transfer_group))];
        for(const group of transfers){
          if(repo.find('fiscal_payments',p=>repo.get('transactions',p.transaction_id)?.transfer_group===group))
            throw problem(409,'Giroconto collegato a un versamento F24: cancellazione non consentita');
        }
        transaction(()=>{
          for(const group of transfers)repo.deleteWhere('transactions',t=>t.transfer_group===group);
          repo.deleteWhere('transactions',t=>t.account_id===id);
          repo.remove('accounts',id);
        });
        audit(user,'account.delete',id);emit('accounts',req);emit('transactions',req);return json(res,200,{ok:true});
      }
      if(p==='/api/reports/summary'&&req.method==='GET'){
        const year=String(url.searchParams.get('year')||nowISO().slice(0,4));if(!/^\d{4}$/.test(year))throw problem(400,'Anno non valido');
        const rows=repo.list('transactions'),yearRows=rows.filter(t=>t.occurred_on.startsWith(year));
        return json(res,200,{year,...periodTotals(yearRows,year),categories:categoryTotals(rows),year_categories:categoryTotals(yearRows)});
      }
      if(p==='/api/transactions'&&req.method==='GET'){
        const from=url.searchParams.has('from')?dateOrThrow(url.searchParams.get('from')):null;
        const to=url.searchParams.has('to')?dateOrThrow(url.searchParams.get('to')):null;
        const account=url.searchParams.has('account_id')?text(url.searchParams.get('account_id'),80):null;
        const kind=url.searchParams.get('kind');if(kind&&!['income','expense','transfer'].includes(kind))throw problem(400,'Tipo non valido');
        const category=url.searchParams.has('category')?text(url.searchParams.get('category'),100):null;
        const search=url.searchParams.has('q')?text(url.searchParams.get('q'),100).toLowerCase():null;
        const limit=asInteger(url.searchParams.get('limit')||1000,1,1000),offset=asInteger(url.searchParams.get('offset')||0,0,1e7);
        const filtered=repo.list('transactions').filter(t=>(!from||t.occurred_on>=from)&&(!to||t.occurred_on<=to)
          &&(!account||t.account_id===account)&&(!kind||t.kind===kind)&&(!category||t.category===category)
          &&(!search||[t.description,t.category,repo.get('accounts',t.account_id)?.name].some(v=>String(v||'').toLowerCase().includes(search))));
        return json(res,200,filtered.sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on)||b.created_at.localeCompare(a.created_at))
          .slice(offset,offset+limit).map(t=>({...t,account_name:repo.get('accounts',t.account_id)?.name||null,invoice_number:t.invoice_id?repo.get('invoices',t.invoice_id)?.number:null})));
      }
      if(p==='/api/transactions'&&req.method==='POST'){
        allow(user);const b=await body(req),kind=text(b.kind,20);
        if(!['income','expense'].includes(kind))throw problem(400,'Tipo movimento non valido');
        if(!repo.find('accounts',a=>a.id===b.account_id&&!a.archived))throw problem(404,'Conto non trovato');
        const amt=cents(b.amount);if(amt<=0)throw problem(400,'Importo positivo richiesto');
        if(b.invoice_id){const invoice=repo.get('invoices',b.invoice_id);
          if(!invoice)throw problem(404,'Fattura non trovata');
          if((invoice.direction==='issued')!==(kind==='income'))throw problem(400,'Tipo pagamento non coerente con fattura');
          const paid=repo.sum('transactions',t=>Math.abs(t.amount_cents),t=>t.invoice_id===b.invoice_id);
          if(paid+amt>invoice.total_cents)throw problem(400,'Pagamento superiore al saldo residuo della fattura');
        }
        const id=randomUUID();repo.insert('transactions',{id,account_id:b.account_id,invoice_id:b.invoice_id||null,occurred_on:dateOrThrow(b.occurred_on),amount_cents:kind==='income'?amt:-amt,kind,category:text(b.category||'Altro'),description:text(b.description),tax_relevant:kind==='income'&&b.tax_relevant?1:0,transfer_group:null});
        audit(user,'transaction.create',id);emit('transactions',req);return json(res,201,{id});
      }
      if(p==='/api/transfers'&&req.method==='POST'){
        allow(user);const b=await body(req),amount=cents(b.amount),date=dateOrThrow(b.occurred_on);
        if(amount<=0||b.from===b.to)throw problem(400,'Trasferimento non valido');
        for(const id of [b.from,b.to])if(!repo.find('accounts',a=>a.id===id&&!a.archived))throw problem(404,'Conto non trovato');
        const group=randomUUID(),desc=text(b.description||'Trasferimento tra conti');
        transaction(()=>{
          for(const [acct,amt] of [[b.from,-amount],[b.to,amount]])
            repo.insert('transactions',{id:randomUUID(),account_id:acct,invoice_id:null,occurred_on:date,amount_cents:amt,kind:'transfer',category:'Giroconto',description:desc,transfer_group:group,tax_relevant:0});
        });audit(user,'transfer.create',group);emit('transactions',req);return json(res,201,{group});
      }
      if(/^\/api\/transactions\/[\w-]+$/.test(p)&&req.method==='PATCH'){
        allow(user);const id=p.split('/').pop();const old=repo.get('transactions',id);
        if(!old)throw problem(404,'Movimento non trovato');
        if(old.transfer_group)throw problem(409,'Per correggere un giroconto, eliminalo e ricrealo');
        if(repo.find('fiscal_payments',p=>p.transaction_id===id))throw problem(409,'Movimento F24 collegato: modificarlo dal registro fiscale');
        const b=await body(req);const kind=b.kind||old.kind;
        if(!['income','expense'].includes(kind))throw problem(400,'Tipo movimento non valido');
        const account=b.account_id||old.account_id;
        if(!repo.find('accounts',a=>a.id===account&&!a.archived))throw problem(404,'Conto non disponibile');
        const amount=b.amount===undefined?Math.abs(old.amount_cents):cents(b.amount);
        if(amount<=0)throw problem(400,'Importo positivo richiesto');
        const invoice=b.invoice_id===undefined?old.invoice_id:(b.invoice_id||null);
        if(invoice){const inv=repo.get('invoices',invoice);
          if(!inv)throw problem(404,'Fattura non trovata');
          if((inv.direction==='issued')!==(kind==='income'))throw problem(400,'Pagamento incoerente con fattura');
          const paid=repo.sum('transactions',t=>Math.abs(t.amount_cents),t=>t.invoice_id===invoice&&t.id!==id);
          if(paid+amount>inv.total_cents)throw problem(409,'Pagamento superiore alla fattura');
        }
        repo.update('transactions',id,{account_id:account,invoice_id:invoice,occurred_on:b.occurred_on?dateOrThrow(b.occurred_on):old.occurred_on,amount_cents:kind==='income'?amount:-amount,kind,category:b.category===undefined?old.category:text(b.category),description:b.description===undefined?old.description:text(b.description),tax_relevant:kind==='income'?(b.tax_relevant===undefined?old.tax_relevant:(b.tax_relevant?1:0)):0});
        audit(user,'transaction.update',id);emit('transactions',req);return json(res,200,{ok:true});
      }
      if(/^\/api\/transactions\/[\w-]+$/.test(p)&&req.method==='DELETE'){
        allow(user);const id=p.split('/').pop(),found=repo.get('transactions',id);
        if(!found)throw problem(404,'Movimento non trovato');
        if(repo.find('fiscal_payments',p=>p.transaction_id===id)||
          (found.transfer_group&&repo.find('fiscal_payments',p=>repo.get('transactions',p.transaction_id)?.transfer_group===found.transfer_group)))
          throw problem(409,'Movimento collegato a un F24: rimuovere prima il versamento fiscale');
        transaction(()=>{if(found.transfer_group)repo.deleteWhere('transactions',t=>t.transfer_group===found.transfer_group);
          else repo.remove('transactions',id);});
        audit(user,'transaction.delete',id);emit('transactions',req);return json(res,200,{ok:true});
      }
      if(p==='/api/invoices'&&req.method==='GET')return json(res,200,invoices());
      if(p==='/api/invoices'&&req.method==='POST'){
        allow(user);const b=await body(req),id=saveInvoice(b);audit(user,'invoice.create',id);emit('invoices',req);return json(res,201,{id});
      }
      if(/^\/api\/invoices\/[\w-]+$/.test(p)&&req.method==='PATCH'){
        allow(user);const id=p.split('/').pop(),old=repo.get('invoices',id);
        if(!old)throw problem(404,'Fattura non trovata');const b=await body(req);
        const direction=b.direction||old.direction,amount=b.amount===undefined?old.total_cents:cents(b.amount);
        if(!['issued','received'].includes(direction)||amount<0)throw problem(400,'Fattura non valida');
        const linked=repo.sum('transactions',t=>Math.abs(t.amount_cents),t=>t.invoice_id===id);
        if(linked&&direction!==old.direction)throw problem(409,'Scollega i pagamenti prima di cambiare direzione');
        if(amount<linked)throw problem(409,'Totale inferiore ai pagamenti già registrati');
        repo.update('invoices',id,{direction,number:b.number===undefined?old.number:text(b.number),counterpart:b.counterpart===undefined?old.counterpart:text(b.counterpart),issue_date:b.issue_date?dateOrThrow(b.issue_date):old.issue_date,due_date:b.due_date===undefined?old.due_date:dateOrThrow(b.due_date,true),total_cents:amount});
        audit(user,'invoice.update',id);emit('invoices',req);return json(res,200,{ok:true});
      }
      if(/^\/api\/invoices\/[\w-]+$/.test(p)&&req.method==='DELETE'){
        allow(user);const id=p.split('/').pop(),old=repo.get('invoices',id);
        if(!old)throw problem(404,'Fattura non trovata');
        if(repo.find('transactions',t=>t.invoice_id===id))throw problem(409,'Fattura con movimenti: scollega prima i pagamenti');
        repo.remove('invoices',id);
        audit(user,'invoice.delete',id);
        store.flush(); // Persist Markdown deletion BEFORE deleting the original PDF/XML.
        if(old.file_path)fs.rmSync(path.join(root,'documents',path.basename(old.file_path)),{force:true});
        emit('invoices',req);return json(res,200,{ok:true});
      }
      if(p==='/api/import/preview'&&req.method==='POST'){
        allow(user);const b=await body(req);
        return json(res,200,{items:previewUpload(text(b.filename,250),b.base64)});
      }
      if(p==='/api/import/commit'&&req.method==='POST'){
        allow(user);const b=await body(req),files=readUpload(text(b.filename,250),b.base64);
        if(!Array.isArray(b.items)||b.items.length>files.length)throw problem(400,'Selezione non valida');
        const results=[];
        for(const item of b.items){
          try{
            const i=asInteger(item.index,0,files.length-1),file=files[i],parsed=inspectFile(file.name,file.buffer);
            if(item.skip)continue;
            const id=saveInvoice(item,{filename:file.name,buffer:file.buffer,method:parsed.method,forcedReview:parsed.review_required});
            results.push({index:i,id,ok:true});audit(user,'invoice.import',id);
          }catch(e){results.push({index:item.index,ok:false,error:e.message});}
        }
        emit('invoices',req);return json(res,200,{results});
      }
      if(p==='/api/documents/cleanup'&&req.method==='POST'){
        allow(user,3);
        const request=await body(req);
        if(request.confirm!=='ELIMINA ORIGINALI')throw problem(400,'Conferma esplicita richiesta');
        // Update Markdown records first. Old files are only removed after a successful flush.
        const old=repo.filter('invoices',i=>!!i.file_path);
        const files=[...new Set(old.map(i=>path.basename(i.file_path)).filter(v=>/^[a-f0-9-]{36}\.(?:xml|pdf)$/i.test(v)))];
        transaction(()=>{for(const i of old)repo.update('invoices',i.id,{file_path:null});});
        store.flush();
        let deleted=0;
        for(const file of files){const abs=path.join(root,'documents',file);if(fs.existsSync(abs)){fs.rmSync(abs,{force:true});deleted++;}}
        audit(user,'invoice.sources.cleanup',String(deleted));emit('invoices',req);
        return json(res,200,{ok:true,deleted,updated:old.length});
      }
      if(p.startsWith('/api/documents/')&&req.method==='GET'){
        const id=p.slice('/api/documents/'.length),doc=repo.get('invoices',id);
        if(!doc?.file_path)throw problem(404,'Documento non presente');
        const bytes=fs.readFileSync(path.join(root,'documents',path.basename(doc.file_path)));
        const type=fileExtension(doc.file_name)==='pdf'?'application/pdf':'application/xml';
        res.writeHead(200,{'Content-Type':type,'Content-Disposition':`attachment; filename="${doc.file_name.replace(/[^\w.\-]/g,'_')}"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
        return res.end(bytes);
      }
      if(p==='/api/bills'&&req.method==='GET')return json(res,200,repo.list('bills').sort((a,b)=>a.paid-b.paid||a.due_date.localeCompare(b.due_date)));
      if(p==='/api/bills'&&req.method==='POST'){
        allow(user);const b=await body(req),id=randomUUID(),amount=cents(b.amount);if(amount<0)throw problem(400,'Importo negativo');
        repo.insert('bills',{id,title:text(b.title),amount_cents:amount,due_date:dateOrThrow(b.due_date),category:text(b.category||'Altro'),note:text(b.note||'',500,false),paid:0,paid_on:null});
        audit(user,'bill.create',id);emit('bills',req);return json(res,201,{id});
      }
      if(/^\/api\/bills\/[\w-]+$/.test(p)&&req.method==='PATCH'){
        allow(user);const id=p.split('/').pop(),b=await body(req);
        const old=repo.get('bills',id);if(!old)throw problem(404,'Scadenza non trovata');
        const done=b.paid===undefined?old.paid:(b.paid?1:0);
        repo.update('bills',id,{title:b.title===undefined?old.title:text(b.title),amount_cents:b.amount===undefined?old.amount_cents:cents(b.amount),due_date:b.due_date?dateOrThrow(b.due_date):old.due_date,category:b.category===undefined?old.category:text(b.category),note:b.note===undefined?old.note:text(b.note,500,false),paid:done,paid_on:done?(old.paid_on||nowISO()):null});
        audit(user,'bill.update',id);emit('bills',req);return json(res,200,{ok:true});
      }
      if(/^\/api\/bills\/[\w-]+$/.test(p)&&req.method==='DELETE'){
        allow(user);const id=p.split('/').pop();if(!repo.remove('bills',id))throw problem(404,'Scadenza non trovata');audit(user,'bill.delete',id);emit('bills',req);return json(res,200,{ok:true});
      }
      if(p==='/api/reserves'&&req.method==='GET')return json(res,200,repo.list('reserves').sort(byDate('label')));
      if(p==='/api/reserves'&&req.method==='POST'){
        allow(user);const b=await body(req),id=randomUUID(),amount=cents(b.amount);if(amount<0)throw problem(400,'Importo negativo');
        repo.insert('reserves',{id,label:text(b.label),amount_cents:amount,kind:text(b.kind||'other',30)});audit(user,'reserve.create',id);emit('reserves',req);return json(res,201,{id});
      }
      if(/^\/api\/reserves\/[\w-]+$/.test(p)&&req.method==='PATCH'){
        allow(user);const id=p.split('/').pop(),old=repo.get('reserves',id);
        if(!old)throw problem(404,'Accantonamento non trovato');const b=await body(req);
        repo.update('reserves',id,{label:b.label===undefined?old.label:text(b.label),amount_cents:b.amount===undefined?old.amount_cents:cents(b.amount),kind:b.kind===undefined?old.kind:text(b.kind,30)});
        audit(user,'reserve.update',id);emit('reserves',req);return json(res,200,{ok:true});
      }
      if(/^\/api\/reserves\/[\w-]+$/.test(p)&&req.method==='DELETE'){
        allow(user);const id=p.split('/').pop();repo.remove('reserves',id);
        audit(user,'reserve.delete',id);emit('reserves',req);return json(res,200,{ok:true});
      }
      if(p==='/api/settings/budget'&&req.method==='GET')return json(res,200,getSettings(repo));
      if(p==='/api/settings/budget'&&req.method==='PUT'){
        allow(user);const b=await body(req),keys=['plan_income_cents','plan_fiscal_cents','plan_living_cents','plan_saving_cents','emergency_current_cents','emergency_goal_cents'];
        transaction(()=>{for(const key of keys)if(b[key]!==undefined){const n=asInteger(b[key],0,1e12);repo.upsert('settings',{key,value:String(n)});}});
        audit(user,'budget.update');emit('settings',req);return json(res,200,getSettings(repo));
      }
      if(p==='/api/fiscal/obligations'&&req.method==='GET'){
        const year=asInteger(url.searchParams.get('year')||new Date().getFullYear(),2000,2100);
        return json(res,200,fiscalSummary(year));
      }
      if(p==='/api/fiscal/obligations'&&req.method==='POST'){
        allow(user);const b=await body(req),id=randomUUID(),taxYear=asInteger(b.tax_year,2000,2100);
        if(!['balance','advance1','advance2','inps','other'].includes(b.category))throw problem(400,'Tipo scadenza fiscale non valido');
        const estimated=cents(b.estimated??'0');if(estimated<0)throw problem(400,'Stima negativa');
        const confirmed=b.confirmed===null||b.confirmed===undefined||String(b.confirmed).trim()===''?null:cents(b.confirmed);
        if(confirmed!==null&&confirmed<0)throw problem(400,'Importo confermato negativo');
        repo.insert('fiscal_obligations',{id,tax_year:taxYear,category:b.category,title:text(b.title,160),due_date:dateOrThrow(b.due_date),estimated_cents:estimated,confirmed_cents:confirmed,f24_code:text(b.f24_code||'',20,false),note:text(b.note||'',600,false)});
        audit(user,'fiscal.obligation.create',id);emit('fiscal',req);return json(res,201,{id});
      }
      if(/^\/api\/fiscal\/obligations\/[\w-]+$/.test(p)&&req.method==='PATCH'){
        allow(user);const id=p.split('/').pop(),old=getObligation(id);if(!old)throw problem(404,'Scadenza fiscale non trovata');
        const b=await body(req),confirmed=b.confirmed===null||b.confirmed===undefined||String(b.confirmed).trim()===''?null:cents(b.confirmed);
        if(confirmed!==null&&confirmed<0)throw problem(400,'Importo confermato negativo');
        const paid=repo.sum('fiscal_payments',p=>p.amount_cents,p=>p.obligation_id===id);
        if(confirmed!==null&&confirmed<paid)throw problem(400,'Importo confermato inferiore ai versamenti registrati');
        repo.update('fiscal_obligations',id,{confirmed_cents:confirmed,note:text(b.note===undefined?old.note:b.note,600,false)});
        audit(user,'fiscal.obligation.confirm',id);emit('fiscal',req);return json(res,200,{ok:true});
      }
      if(/^\/api\/fiscal\/obligations\/[\w-]+$/.test(p)&&req.method==='DELETE'){
        allow(user);const id=p.split('/').pop();if(!getObligation(id))throw problem(404,'Scadenza fiscale non trovata');
        if(repo.find('fiscal_payments',p=>p.obligation_id===id))throw problem(409,'Rimuovere prima i versamenti collegati');
        repo.remove('fiscal_obligations',id);
        audit(user,'fiscal.obligation.delete',id);emit('fiscal',req);return json(res,200,{ok:true});
      }
      if(/^\/api\/fiscal\/obligations\/[\w-]+\/payments$/.test(p)&&req.method==='GET'){
        const id=p.split('/')[4];if(!getObligation(id))throw problem(404,'Scadenza fiscale non trovata');
        return json(res,200,repo.filter('fiscal_payments',p=>p.obligation_id===id).sort((a,b)=>a.paid_on.localeCompare(b.paid_on)||a.created_at.localeCompare(b.created_at)).map(p=>{const t=repo.get('transactions',p.transaction_id);return {...p,account_id:t.account_id,account_name:repo.get('accounts',t.account_id)?.name,transaction_description:t.description};}));
      }
      if(/^\/api\/fiscal\/obligations\/[\w-]+\/payments$/.test(p)&&req.method==='POST'){
        allow(user);const obligationId=p.split('/')[4],ob=getObligation(obligationId);
        if(!ob)throw problem(404,'Scadenza fiscale non trovata');
        const b=await body(req),amount=cents(b.amount);if(amount<=0)throw problem(400,'Versamento deve essere positivo');
        const already=repo.sum('fiscal_payments',p=>p.amount_cents,p=>p.obligation_id===obligationId);
        if(ob.confirmed_cents!==null&&already+amount>ob.confirmed_cents)throw problem(400,'Il pagamento supera l’importo confermato');
        const id=randomUUID(),paidOn=dateOrThrow(b.paid_on),note=text(b.note||'',600,false);
        let transactionId=null,source='new';
        transaction(()=>{
          if(b.transaction_id){
            const tx=repo.find('transactions',t=>t.id===b.transaction_id&&t.kind==='expense');
            if(!tx)throw problem(404,'Movimento di uscita non trovato');
            if(tx.occurred_on!==paidOn)throw problem(400,'La data deve coincidere con quella del movimento esistente');
            const allocated=repo.sum('fiscal_payments',p=>p.amount_cents,p=>p.transaction_id===tx.id);
            if(allocated+amount>Math.abs(tx.amount_cents))throw problem(400,'Versamenti allocati superiori al movimento bancario');
            transactionId=tx.id;source='existing';
          }else{
            const acct=repo.find('accounts',a=>a.id===b.account_id&&!a.archived);
            if(!acct)throw problem(404,'Conto non disponibile');
            transactionId=randomUUID();
            repo.insert('transactions',{id:transactionId,account_id:acct.id,invoice_id:null,occurred_on:paidOn,amount_cents:-amount,kind:'expense',category:'F24',description:'F24 – '+ob.title,tax_relevant:0,transfer_group:null});
          }
          repo.insert('fiscal_payments',{id,obligation_id:obligationId,transaction_id:transactionId,paid_on:paidOn,amount_cents:amount,source,note});
        });
        audit(user,'fiscal.payment.create',id);emit('fiscal',req);emit('transactions',req);return json(res,201,{id,transaction_id:transactionId,source});
      }
      if(/^\/api\/fiscal\/payments\/[\w-]+$/.test(p)&&req.method==='DELETE'){
        allow(user);const id=p.split('/').pop(),payment=getPayment(id);
        if(!payment)throw problem(404,'Versamento fiscale non trovato');
        transaction(()=>{
          repo.remove('fiscal_payments',id);
          if(payment.source==='new'){
            const others=repo.count('fiscal_payments',p=>p.transaction_id===payment.transaction_id);
            if(others===0)repo.remove('transactions',payment.transaction_id);
          }
        });audit(user,'fiscal.payment.delete',id);emit('fiscal',req);emit('transactions',req);return json(res,200,{ok:true});
      }
      if(p==='/api/fiscal'&&req.method==='GET'){
        const year=asInteger(url.searchParams.get('year')||new Date().getFullYear(),2000,2100);
        const profile=repo.get('fiscal_profiles',year)||{year,coefficient:78,income_tax_rate:15,inps_rate:26.07,deductible_inps_cents:0,note:'Profilo di esempio non confermato'};
        const taxableIncome=repo.sum('transactions',t=>t.amount_cents,t=>t.kind==='income'&&t.tax_relevant===1&&t.occurred_on.slice(0,4)===String(year));
        const coeff=profile.coefficient/100,rate=profile.income_tax_rate/100,inpsRate=profile.inps_rate/100;
        const grossBase=Math.round(taxableIncome*coeff),inpsEst=Math.round(grossBase*inpsRate);
        const adjustedBase=Math.max(0,grossBase-profile.deductible_inps_cents),taxEst=Math.round(adjustedBase*rate);
        return json(res,200,{profile,revenue_cents:taxableIncome,gross_tax_base_cents:grossBase,
          inps_est_cents:inpsEst,substitute_tax_base_cents:adjustedBase,substitute_tax_cents:taxEst,
          total_est_cents:inpsEst+taxEst,
          warning:'SIMULAZIONE SEMPLIFICATA NON VALIDA PER F24. Non comprende minimali, massimali, agevolazioni, acconti, conguagli o casi particolari. Le entrate tassabili devono essere marcate manualmente.'});
      }
      if(/^\/api\/fiscal\/\d{4}$/.test(p)&&req.method==='PUT'){
        allow(user,3);const year=asInteger(p.split('/').pop(),2000,2100),b=await body(req);
        const coeff=percent(b.coefficient),rate=percent(b.income_tax_rate),inps=percent(b.inps_rate),deduc=asInteger(b.deductible_inps_cents,0,1e12);
        repo.upsert('fiscal_profiles',{year,coefficient:coeff,income_tax_rate:rate,inps_rate:inps,deductible_inps_cents:deduc,note:text(b.note||'',500,false)});
        audit(user,'fiscal.update',year);emit('fiscal',req);return json(res,200,{ok:true});
      }
      if(p==='/api/backup'&&req.method==='POST'){
        allow(user,3);const b=await body(req);
        store.flush();const backup=createBackup({root,password:b.password});
        audit(user,'backup.export');
        const filename=`Kure-Vault-Backup-${nowISO()}.kurebak`;
        res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename=\"${filename}\"`,'Cache-Control':'no-store'});
        return res.end(backup);
      }
      if(p==='/api/password'&&req.method==='POST'){
        const b=await body(req),record=repo.get('users',user.id);
        if(!verifyPassword(b.current,record.password_hash))throw problem(403,'Password attuale non valida');
        const hashed=hashPassword(b.new_password);
        transaction(()=>{
          repo.update('users',user.id,{password_hash:hashed});
          repo.deleteWhere('sessions',s=>s.user_id===user.id&&s.token_hash!==digest(getCookie(req,cookieName)||''));
        });
        audit(user,'user.password.change',user.id);
        return json(res,200,{ok:true});
      }
      if(p==='/api/users'&&req.method==='GET'){
        allow(user,3);return json(res,200,repo.list('users').sort(byDate('created_at')).map(u=>({id:u.id,username:u.username,role:u.role,disabled:!!u.disabled,created_at:u.created_at})));
      }
      if(p==='/api/users'&&req.method==='POST'){
        allow(user,3);const b=await body(req),id=randomUUID();
        if(!['editor','viewer'].includes(b.role))throw problem(400,'Ruolo non valido');
        repo.insert('users',{id,username:text(b.username,64),password_hash:hashPassword(b.password),role:b.role,disabled:false});
        audit(user,'user.create',id);emit('users',req);return json(res,201,{id});
      }
      if(/^\/api\/users\/[\w-]+$/.test(p)&&req.method==='PATCH'){
        allow(user,3);const id=p.split('/').pop(),old=repo.get('users',id);
        if(!old)throw problem(404,'Utente non trovato');
        if(old.role==='owner')throw problem(403,'Il proprietario si modifica soltanto dalla propria sezione sicurezza');
        const b=await body(req),patch={};
        if(b.username!==undefined){const username=text(b.username,64);if(repo.find('users',u=>u.id!==id&&u.username.toLowerCase()===username.toLowerCase()))throw problem(409,'Nome utente già in uso');patch.username=username;}
        if(b.role!==undefined){if(!['editor','viewer'].includes(b.role))throw problem(400,'Ruolo non valido');patch.role=b.role;}
        if(b.disabled!==undefined)patch.disabled=!!b.disabled;
        if(b.password!==undefined&&b.password!=='')patch.password_hash=hashPassword(b.password);
        if(!Object.keys(patch).length)throw problem(400,'Nessuna modifica');
        transaction(()=>{repo.update('users',id,patch);repo.deleteWhere('sessions',s=>s.user_id===id);});
        audit(user,'user.update',id);emit('users',req);return json(res,200,{ok:true});
      }
      if(/^\/api\/users\/[\w-]+$/.test(p)&&req.method==='DELETE'){
        allow(user,3);const id=p.split('/').pop();
        const found=repo.get('users',id);
        if(!found||found.role==='owner')throw problem(403,'Utente proprietario non eliminabile');
        repo.remove('users',id);repo.deleteWhere('sessions',s=>s.user_id===id);audit(user,'user.delete',id);emit('users',req);return json(res,200,{ok:true});
      }
      if(p==='/api/demo/status'&&req.method==='GET'){
        allow(user,3);return json(res,200,{active:!!demoInstance,url:demoInstance?.url||null});
      }
      if(p==='/api/demo/start'&&req.method==='POST'){
        allow(user,3);if(demo||req.socket.encrypted||!(req.socket.remoteAddress||'').includes('127.0.0.1'))throw problem(403,'Simulazione avviabile solo dal PC host');
        if(demoInstance){await demoInstance.stop();demoInstance=null;}
        if(demoDirectory){fs.rmSync(demoDirectory,{recursive:true,force:true});demoDirectory=null;}
        demoDirectory=fs.mkdtempSync(path.join(os.tmpdir(),'kure-demo-'));
        const password=randomBytes(18).toString('base64url');
        try{demoInstance=await startApplication({dataDir:demoDirectory,port:0,demo:true,demoPassword:password});}
        catch(e){fs.rmSync(demoDirectory,{recursive:true,force:true});demoDirectory=null;throw e;}
        audit(user,'demo.start');return json(res,201,{url:demoInstance.url,username:'demo',password,isolated:true,temporary:true});
      }
      if(p==='/api/demo/stop'&&req.method==='POST'){
        allow(user,3);if(demo||req.socket.encrypted)throw problem(403,'Non disponibile');
        if(demoInstance){await demoInstance.stop();demoInstance=null;}
        if(demoDirectory){fs.rmSync(demoDirectory,{recursive:true,force:true});demoDirectory=null;}
        audit(user,'demo.stop');return json(res,200,{active:false});
      }
      if(p==='/api/lan'&&req.method==='GET'){
        allow(user,3);return json(res,200,{active:!!lan,port:lan?.port||getSettings(repo).lan_port,
          host:lan?.host||null,ips:localNetworkAddresses(),fingerprint:tls?.fingerprint||null,
          urls:lan?[`https://${lan.host}:${lan.port}`]:[]});
      }
      if(p==='/api/lan/start'&&req.method==='POST'){
        allow(user,3);if(req.socket.encrypted)throw problem(403,'Attivazione LAN permessa solo dal PC host');
        const b=await body(req),listenPort=asInteger(b.port||8787,1024,65535);
        const ips=localNetworkAddresses();const selectedHost=String(b.host||ips[0]||'');
        if(!ips.includes(selectedHost))throw problem(400,'Seleziona un indirizzo IPv4 appartenente al PC host');
        if(lan)throw problem(409,'Server LAN già attivo');
        tls=loadOrGenerateCertificate(root);
        const srv=https.createServer({key:tls.key,cert:tls.cert},wrap);
        try{await new Promise((resolve,reject)=>{srv.once('error',reject);srv.listen(listenPort,selectedHost,resolve);});}
        catch(e){srv.close();throw problem(400,'Impossibile avviare LAN: '+e.message);}
        lan={server:srv,port:listenPort,host:selectedHost};
        repo.upsert('settings',{key:'lan_port',value:String(listenPort)});
        audit(user,'lan.start',listenPort);emit('lan',req);
        return json(res,200,{active:true,port:listenPort,host:selectedHost,ips,fingerprint:tls.fingerprint});
      }
      if(p==='/api/lan/stop'&&req.method==='POST'){
        allow(user,3);if(req.socket.encrypted)throw problem(403,'Disattivazione LAN permessa solo dal PC host');
        if(lan){lan.server.closeAllConnections();lan.server.close();lan=null;}
        audit(user,'lan.stop');emit('lan',req);return json(res,200,{active:false});
      }
      if(p==='/api/audit'&&req.method==='GET'){
        allow(user,3);return json(res,200,repo.list('audit_log').sort(descending('at')).slice(0,300).map(a=>({...a,username:repo.get('users',a.user_id)?.username||null})));
      }
      throw problem(404,'API non trovata');
    }
    if(req.method!=='GET'&&req.method!=='HEAD')throw problem(405,'Metodo non consentito');
    const files={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/app.css':'app.css','/assets/hero-japan.webp':'assets/hero-japan.webp','/assets/hero-kure.svg':'assets/hero-kure.svg','/assets/kure-wordmark.svg':'assets/kure-wordmark.svg','/assets/torii.svg':'assets/torii.svg','/assets/kure-icon.svg':'assets/kure-icon.svg','/assets/bamboo.svg':'assets/bamboo.svg'};
    if(!files[p])throw problem(404,'Risorsa non trovata');
    const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml'};
    res.writeHead(200,{'Content-Type':types[path.extname(files[p])],'Cache-Control':'no-store'});
    res.end(fs.readFileSync(path.join(publicDir,files[p])));
  }
  function wrap(req,res){
    // Committing Markdown before emitting any successful HTTP response makes
    // the Vault the actual persistent source, not an eventual export.
    const originalWriteHead=res.writeHead;
    res.writeHead=function(statusCode,...args){
      if(statusCode>=200&&statusCode<300&&req.method!=='GET'&&req.method!=='HEAD'&&req.method!=='OPTIONS')store.flush();
      const result=originalWriteHead.call(this,statusCode,...args);
      if(statusCode>=200&&statusCode<300&&req.method!=='GET'){
        for(const stream of connections)if(!getUser(stream.kureRequest)){stream.end();connections.delete(stream);}
        if(req.kureEvents){for(const event of req.kureEvents.values())for(const stream of connections){try{stream.write(`data: ${JSON.stringify(event)}\n\n`);}catch{connections.delete(stream);}}req.kureEvents.clear();}
      }
      return result;
    };
    handle(req,res).catch(e=>{

    const code=e.status||(/UNIQUE constraint failed|FOREIGN KEY constraint failed/.test(e.message)?409:400);
    if(code>=500||/Vault:/.test(e.message))console.error('Server error',e);
    try{store.rollbackPending();}catch(rollbackError){console.error('Vault rollback failed',rollbackError);}
    if(!res.headersSent)json(res,code,{error:e.message||'Errore interno'});
    else res.end();
  });}
  const local=http.createServer(wrap);
  try{await new Promise((resolve,reject)=>{local.once('error',reject);local.listen(port,'127.0.0.1',resolve);});}catch(e){store.close();throw e;}
  const addr=local.address();
  const stop=async()=>{
    for(const res of connections)res.end();connections.clear();
    if(lan){lan.server.closeAllConnections();await new Promise(r=>lan.server.close(r));lan=null;}
    if(demoInstance){await demoInstance.stop();demoInstance=null;}
    if(demoDirectory){fs.rmSync(demoDirectory,{recursive:true,force:true});demoDirectory=null;}
    local.closeAllConnections();await new Promise(r=>local.close(r));store.close();
  };
  return {url:`http://127.0.0.1:${addr.port}`,port:addr.port,dataDir:root,stop,repo,store,demoUrl:()=>demoInstance?.url||null};
}
