// Certificato self-signed locale generato esclusivamente tramite Node Crypto.
// Il client deve verificare il fingerprint e fidarsi esplicitamente del certificato.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { generateKeyPairSync, createPublicKey, sign, createHash, randomBytes } from 'node:crypto';
const derLen=n=>n<128?Buffer.from([n]):(()=>{let a=[];while(n){a.unshift(n&255);n>>=8;}return Buffer.from([128+a.length,...a]);})();
const raw=(tag,...chunks)=>{const b=Buffer.concat(chunks);return Buffer.concat([Buffer.from([tag]),derLen(b.length),b]);};
const seq=(...v)=>raw(0x30,...v),set=(...v)=>raw(0x31,...v);
const int=n=>raw(0x02,Buffer.from([n]));
const oid=nums=>{const a=nums.split('.').map(Number); const out=[a[0]*40+a[1]];for(const n0 of a.slice(2)){let n=n0,b=[n&127];while((n=Math.floor(n/128))>0)b.unshift(0x80|(n&127));out.push(...b);}return raw(0x06,Buffer.from(out));};
const utf8=s=>raw(0x0c,Buffer.from(s));
const bit=b=>raw(0x03,Buffer.from([0]),b);
const oct=b=>raw(0x04,b);
const ctxt=(n,...v)=>raw(0xa0+n,...v);
const utc=d=>raw(0x17,Buffer.from(d.toISOString().slice(2,19).replace(/[-:T]/g,'')+'Z'));
const dns=s=>raw(0x82,Buffer.from(s));
const ip=s=>raw(0x87,Buffer.from(s.split('.').map(Number)));
const ext=(o,b,critical=false)=>seq(oid(o),...(critical?[raw(0x01,Buffer.from([255]))]:[]),oct(b));
const pem=(kind,buf)=>`-----BEGIN ${kind}-----\n${buf.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END ${kind}-----\n`;
function addresses(){
  const found=new Set(['127.0.0.1']);
  for(const entries of Object.values(os.networkInterfaces()))for(const i of entries||[])if(i.family==='IPv4'&&!i.internal)found.add(i.address);
  return [...found];
}
export function localNetworkAddresses(){return addresses().filter(i=>i!=='127.0.0.1');}
export function loadOrGenerateCertificate(root){
  const folder=path.join(root,'security');fs.mkdirSync(folder,{recursive:true});
  const metaPath=path.join(folder,'tls-meta.json'), keyPath=path.join(folder,'local-key.pem'),certPath=path.join(folder,'local-cert.pem');
  const ips=addresses();let regenerate=true;
  if(fs.existsSync(metaPath)&&fs.existsSync(keyPath)&&fs.existsSync(certPath)){
    try {const meta=JSON.parse(fs.readFileSync(metaPath)); regenerate=meta.expires<Date.now()+7*86400000 || !ips.every(a=>meta.ips.includes(a));}catch{}
  }
  if(regenerate){
    const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
    const alg=seq(oid('1.2.840.10045.4.3.2'));
    const name=seq(set(seq(oid('2.5.4.3'),utf8('Personal Finance Manager - LAN'))));
    const start=new Date(Date.now()-3600_000),end=new Date(Date.now()+365*86400_000);
    const serial=raw(0x02,Buffer.concat([Buffer.from([0x01]),randomBytes(15)]));
    const sans=seq(dns('localhost'),...ips.map(ip));
    const extensions=seq(
      ext('2.5.29.19',seq(),true),
      ext('2.5.29.15',raw(0x03,Buffer.from([7,0x80])),true),
      ext('2.5.29.37',seq(oid('1.3.6.1.5.5.7.3.1'))),
      ext('2.5.29.17',sans)
    );
    const tbs=seq(ctxt(0,int(2)),serial,alg,name,seq(utc(start),utc(end)),name,
      publicKey.export({type:'spki',format:'der'}),ctxt(3,extensions));
    const cert=seq(tbs,alg,bit(sign('sha256',tbs,privateKey)));
    fs.writeFileSync(keyPath,privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600});
    fs.writeFileSync(certPath,pem('CERTIFICATE',cert),{mode:0o600});
    fs.writeFileSync(metaPath,JSON.stringify({ips,expires:end.getTime()}),{mode:0o600});
  }
  const key=fs.readFileSync(keyPath), cert=fs.readFileSync(certPath);
  const fingerprint=createHash('sha256').update(Buffer.from(cert.toString().replace(/-----[^-]+-----|\s/g,''),'base64')).digest('hex').match(/../g).join(':').toUpperCase();
  return {key,cert,fingerprint,addresses:ips};
}
