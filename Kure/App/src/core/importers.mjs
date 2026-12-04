import { inflateRawSync, inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const ext = name => (name.match(/\.([a-z0-9]+)$/i)?.[1]||'').toLowerCase();
const decodeXML = s => String(s||'').replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, entity=>{
  const v={ '&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"};
  if (v[entity]) return v[entity];
  if(entity.startsWith('&#')) { const cp = entity[2]==='x'?parseInt(entity.slice(3,-1),16):parseInt(entity.slice(2,-1),10); return Number.isInteger(cp)&&cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):''; }
  return entity;
});
function tag(xml, name) {
  const safe=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const m=xml.match(new RegExp(`<(?:(?:[\\w.-]+):)?${safe}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:(?:[\\w.-]+):)?${safe}\\s*>`,'i'));
  return m ? decodeXML(m[1].trim()) : '';
}
function node(xml,name){return tag(xml,name);}
function nameFromParty(xml) {
  const personal=node(xml,'Anagrafica')||xml;
  return tag(personal,'Denominazione') || [tag(personal,'Nome'),tag(personal,'Cognome')].filter(Boolean).join(' ') || 'Da verificare';
}
// A FatturaPA XML can contain multiple FatturaElettronicaBody elements.
// Split the source into self-contained single-invoice XML fragments in memory.
// The header is repeated verbatim. Source files are never retained on disk.
export function splitInvoiceXml(buffer){
 const xml=buffer.toString('utf8').replace(/^\uFEFF/,'');
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('XML con entità esterne non supportato');
 const re=/<(?:[\w.-]+:)?FatturaElettronicaBody(?:\s[^>]*)?>[\s\S]*?<\/(?:[\w.-]+:)?FatturaElettronicaBody\s*>/gi;
 const matches=[...xml.matchAll(re)];
 const openings=[...xml.matchAll(/<(?:[\w.-]+:)?FatturaElettronicaBody(?:\s[^>]*)?>/gi)];
 if(!matches.length||matches.length!==openings.length)throw Error('Corpo FatturaPA mancante o incompleto');
 if(matches.length===1)return [buffer];
 if(matches.length>100)throw Error('Troppe fatture nello stesso XML (massimo 100)');
 const prefix=xml.slice(0,matches[0].index),last=matches.at(-1),suffix=xml.slice(last.index+last[0].length);
 for(let i=1;i<matches.length;i++){const prev=matches[i-1];if(xml.slice(prev.index+prev[0].length,matches[i].index).trim())throw Error('XML multiplo con struttura non supportata');}
 return matches.map(m=>Buffer.from(prefix+m[0]+suffix,'utf8'));
}
function xmlInvoice(buffer) {
  const xml=buffer.toString('utf8').replace(/^\uFEFF/,'');
  if(/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('XML con entità esterne non supportato');
  if (!/<(?:\w+:)?FatturaElettronica(?:\s|>)/i.test(xml)) throw new Error('XML non riconosciuto come FatturaPA');
  const bodies=[...xml.matchAll(/<(?:[\w.-]+:)?FatturaElettronicaBody(?:\s[^>]*)?>/gi)];
  if(bodies.length!==1)throw new Error('XML con più fatture o senza corpo: esportare un XML per fattura prima di importare');
  const header=node(xml,'FatturaElettronicaHeader');
  const body=node(xml,'FatturaElettronicaBody');
  const doc=node(body,'DatiGeneraliDocumento');
  if (!doc) throw new Error('Blocco DatiGeneraliDocumento non trovato');
  const supplier=node(header,'CedentePrestatore');
  const customer=node(header,'CessionarioCommittente');
  const amount=tag(doc,'ImportoTotaleDocumento');
  const paid=node(body,'DettaglioPagamento');
  return {
    direction:'issued', // L'utente deve confermare se la fattura è ricevuta oppure emessa
    counterpart:nameFromParty(customer),
    issuer:nameFromParty(supplier),
    recipient:nameFromParty(customer),
    vat_number:tag(node(supplier,'IdFiscaleIVA'),'IdCodice')||'',
    number:tag(doc,'Numero'), issue_date:tag(doc,'Data'),
    due_date:tag(paid,'DataScadenzaPagamento')||null,
    amount, review_required:!amount || !tag(doc,'Numero') || !tag(doc,'Data'),
    method:'FatturaPA XML'
  };
}
function unescapePdf(s){return s.replace(/\\([nrtbf()\\])/g, (_,x)=>({n:' ',r:' ',t:' ',b:' ',f:' ','(':'(',')':')','\\':'\\'}[x]||x)).replace(/\\([0-7]{3})/g,(_,oct)=>String.fromCharCode(parseInt(oct,8)));}
function pdfText(buffer) {
  if(buffer.subarray(0,5).toString()!=='%PDF-') throw new Error('PDF non valido');
  const binary=buffer.toString('latin1'); let chunks=[],expanded=0; const maxExpanded=40*1024*1024;
  const re=/stream\r?\n([\s\S]*?)\r?\nendstream/g;
  for (const m of binary.matchAll(re)) {
    const chunk=Buffer.from(m[1],'latin1');
    let decoded;try { decoded=inflateSync(chunk,{maxOutputLength:Math.min(8*1024*1024,maxExpanded-expanded)}); }
    catch(e) {if(e.code==='ERR_BUFFER_TOO_LARGE'||expanded>=maxExpanded)throw Error('PDF troppo complesso da estrarre');decoded=chunk;}
    expanded+=decoded.length;if(expanded>=maxExpanded)throw Error('PDF troppo complesso da estrarre');chunks.push(decoded.toString('latin1'));
    if(chunks.length>1000)break;
  }
  chunks.unshift(binary);
  let words=[];
  for(const c of chunks){
    for(const obj of c.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)) words.push(unescapePdf(obj[1]));
    for(const obj of c.matchAll(/\[((?:.|\n)*?)\]\s*TJ/g)) for(const str of obj[1].matchAll(/\(((?:\\.|[^\\)])*)\)/g))words.push(unescapePdf(str[1]));
  }
  return words.join(' ').slice(0,120000);
}
function pdfInvoice(buffer){
  const t=pdfText(buffer);
  const amount=t.match(/(?:totale\s+(?:fattura|documento|da\s+pagare)|importo\s+totale)\s*[:€]?\s*([\d.,]+)/i)?.[1]||'';
  const date=t.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  const number=t.match(/(?:fattura|numero\s+documento)\s*(?:n[.°º]?\s*)?([\w\/-]{1,35})/i)?.[1]||'';
  return {direction:'received', counterpart:'Da verificare', number,
    issue_date:date?`${date[3]}-${date[2]}-${date[1]}`:'',due_date:null,amount,
    review_required:true, method:'PDF (estrazione indicativa)', preview_text:t.slice(0,500)};
}
export function inspectFile(name,buf) {
  const e=ext(name);
  if(e==='xml') return xmlInvoice(buf);
  if(e==='pdf') return pdfInvoice(buf);
  if(e==='p7m') throw new Error('P7M non ancora supportato: esporta XML o PDF');
  throw new Error('Formato non supportato: '+e);
}
export function extractZip(buffer,{maxFiles=100,maxBytes=30*1024*1024}={}) {
  if(buffer.length>25*1024*1024) throw new Error('ZIP troppo grande (massimo 25 MB)');
  let end=-1;
  for(let i=buffer.length-22;i>=Math.max(0,buffer.length-65557);i--){
    if(buffer.readUInt32LE(i)===0x06054b50){end=i;break;}
  }
  // Per ZIP reali si usa la directory centrale, che supporta anche i data descriptor.
  // La modalità locale rimane per archivi elementari senza central directory.
  const entries=[];let total=0;
  function add(name,method,compressed,size,start){
    if(name.endsWith('/')||! /\.(xml|pdf)$/i.test(name))return;
    if(name.includes('..')||name.startsWith('/')||name.includes('\\'))throw new Error('Percorso ZIP pericoloso');
    if(method!==0&&method!==8)throw new Error('Metodo ZIP non supportato');
    if(size>maxBytes-total||compressed>buffer.length||start+compressed>buffer.length)throw new Error('ZIP troppo grande o corrotto');
    const bytes=buffer.subarray(start,start+compressed);
    const data=method===0?bytes:inflateRawSync(bytes,{maxOutputLength:maxBytes-total});
    if(data.length!==size)throw new Error('Dimensione ZIP incoerente');
    total+=size;
    entries.push({name:name.split('/').pop(),buffer:data});
    if(entries.length>maxFiles)throw new Error('Troppi documenti nello ZIP');
  }
  if(end>=0){
    const count=buffer.readUInt16LE(end+10),size=buffer.readUInt32LE(end+12),offset=buffer.readUInt32LE(end+16);
    if(count===65535||offset===0xffffffff||size===0xffffffff)throw new Error('ZIP64 non supportato');
    if(count>1000||offset+size>buffer.length)throw new Error('Directory ZIP non valida');
    let pos=offset;
    for(let i=0;i<count;i++){
      if(pos+46>buffer.length||buffer.readUInt32LE(pos)!==0x02014b50)throw new Error('ZIP non valido');
      const flags=buffer.readUInt16LE(pos+8),method=buffer.readUInt16LE(pos+10),compressed=buffer.readUInt32LE(pos+20),size=buffer.readUInt32LE(pos+24);
      const namelen=buffer.readUInt16LE(pos+28),extra=buffer.readUInt16LE(pos+30),comment=buffer.readUInt16LE(pos+32),local=buffer.readUInt32LE(pos+42);
      if(flags&1)throw new Error('ZIP cifrato non supportato');
      if(namelen>2048||local+30>buffer.length||buffer.readUInt32LE(local)!==0x04034b50)throw new Error('Intestazione ZIP non valida');
      const name=buffer.subarray(pos+46,pos+46+namelen).toString('utf8');
      const start=local+30+buffer.readUInt16LE(local+26)+buffer.readUInt16LE(local+28);
      add(name,method,compressed,size,start);
      pos+=46+namelen+extra+comment;
    }
  }else{
    let pos=0;
    while(pos+30<=buffer.length){
      const sig=buffer.readUInt32LE(pos);
      if(sig===0x02014b50||sig===0x06054b50)break;
      if(sig!==0x04034b50)throw new Error('ZIP non valido');
      const flags=buffer.readUInt16LE(pos+6),method=buffer.readUInt16LE(pos+8),compressed=buffer.readUInt32LE(pos+18),size=buffer.readUInt32LE(pos+22),namelen=buffer.readUInt16LE(pos+26),extra=buffer.readUInt16LE(pos+28);
      if(flags&9)throw new Error('ZIP senza directory centrale, cifrato o con descriptor non supportato');
      const name=buffer.subarray(pos+30,pos+30+namelen).toString('utf8');
      pos+=30+namelen+extra;add(name,method,compressed,size,pos);pos+=compressed;
    }
  }
  if(!entries.length)throw new Error('Nessun PDF o XML nello ZIP');
  return entries;
}

export const sha256 = buf =>createHash('sha256').update(buf).digest('hex');
export const fileExtension = ext;
