import test from 'node:test';
import assert from 'node:assert/strict';
import {cents,dateOrThrow} from '../src/core/money.mjs';
import {hashPassword,verifyPassword} from '../src/core/auth.mjs';
import {inspectFile,extractZip} from '../src/core/importers.mjs';
import {deflateRawSync} from 'node:zlib';

test('Centesimi senza errori floating point',()=>{
 assert.equal(cents('1.234,56'),123456);
 assert.equal(cents('0,01'),1);
 assert.equal(cents('1234.56'),123456);
 assert.equal(cents('-12,21'),-1221);
 assert.throws(()=>cents('1,234.567'));
});
test('Convalida date e password',()=>{
 assert.equal(dateOrThrow('2026-11-10'),'2026-11-10');
 assert.throws(()=>dateOrThrow('2026-02-30'));
 const p=hashPassword('Test1234!mymoney');
 assert.ok(verifyPassword('Test1234!mymoney',p));
 assert.ok(!verifyPassword('Test1234!mymoneX',p));
});
const xml=`<?xml version="1.0" encoding="UTF-8"?>
<FatturaElettronica versione="FPR12"><FatturaElettronicaHeader><CedentePrestatore>
<DatiAnagrafici><IdFiscaleIVA><IdCodice>IT123</IdCodice></IdFiscaleIVA><Anagrafica><Denominazione>Studio Prova</Denominazione></Anagrafica></DatiAnagrafici>
</CedentePrestatore><CessionarioCommittente><DatiAnagrafici><Anagrafica><Denominazione>Cliente Test</Denominazione></Anagrafica></DatiAnagrafici></CessionarioCommittente></FatturaElettronicaHeader>
<FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento><TipoDocumento>TD01</TipoDocumento><Divisa>EUR</Divisa><Data>2026-11-10</Data><Numero>F-004</Numero><ImportoTotaleDocumento>1234.50</ImportoTotaleDocumento></DatiGeneraliDocumento></DatiGenerali>
<DatiPagamento><DettaglioPagamento><DataScadenzaPagamento>2026-12-10</DataScadenzaPagamento></DettaglioPagamento></DatiPagamento></FatturaElettronicaBody></FatturaElettronica>`;
export {xml};
test('Lettura XML FatturaPA',()=>{
 const x=inspectFile('test.xml',Buffer.from(xml));
 assert.equal(x.issuer,'Studio Prova');assert.equal(x.recipient,'Cliente Test');
 assert.equal(x.counterpart,'Cliente Test');assert.equal(x.number,'F-004');
 assert.equal(x.issue_date,'2026-11-10');assert.equal(x.due_date,'2026-12-10');assert.equal(x.amount,'1234.50');
});
test('XML non affidabile con DTD viene rifiutato',()=>{
 assert.throws(()=>inspectFile('x.xml',Buffer.from(xml.replace('<FatturaElettronica ', '<!DOCTYPE root [<!ENTITY x SYSTEM "file:///etc/passwd">]><FatturaElettronica '))));
});
test('ZIP standard con XML incluso',()=>{
 const data=Buffer.from(xml),z=deflateRawSync(data),filename=Buffer.from('test.xml');
 const head=Buffer.alloc(30);head.writeUInt32LE(0x04034b50,0);head.writeUInt16LE(20,4);head.writeUInt16LE(8,8);
 head.writeUInt32LE(z.length,18);head.writeUInt32LE(data.length,22);head.writeUInt16LE(filename.length,26);
 const files=extractZip(Buffer.concat([head,filename,z]));
 assert.equal(files.length,1);assert.equal(files[0].buffer.toString(),xml);
});

test('ZIP central directory con data descriptor (formato usato da molti esportatori)',()=>{
 const data=Buffer.from(xml),z=deflateRawSync(data),name=Buffer.from('fatture/fattura.xml');
 const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(8,6);local.writeUInt16LE(8,8);local.writeUInt16LE(name.length,26);
 const descriptor=Buffer.alloc(16);descriptor.writeUInt32LE(0x08074b50,0);descriptor.writeUInt32LE(z.length,8);descriptor.writeUInt32LE(data.length,12);
 const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(8,8);central.writeUInt16LE(8,10);central.writeUInt32LE(z.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(name.length,28);
 const middle=Buffer.concat([local,name,z,descriptor]);const centralAll=Buffer.concat([central,name]);
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(centralAll.length,12);end.writeUInt32LE(middle.length,16);
 const items=extractZip(Buffer.concat([middle,centralAll,end]));
 assert.equal(items.length,1);assert.equal(items[0].name,'fattura.xml');assert.equal(items[0].buffer.toString(),xml);
});
