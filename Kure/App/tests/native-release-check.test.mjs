import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {startApplication} from '../src/server/app.mjs';
const require=createRequire(import.meta.url);
const {runNativeCheck}=require('../electron/native-check.cjs');
const entry=fileURLToPath(new URL('../electron/main.cjs',import.meta.url));
test('Native build check refuses any existing non-empty Data, before touching it',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kure-native-guard-'));
 try{
  const data=path.join(dir,'Data');fs.mkdirSync(data);fs.writeFileSync(path.join(data,'personal.md'),'do not touch');fs.writeFileSync(path.join(dir,'.kure-native-check'),'test');
  const script=`const M=require('node:module');const old=M._load;M._load=function(n){if(n==='electron')return {app:{isPackaged:false}};return old.apply(this,arguments)};require(${JSON.stringify(entry)});`;
  const child=spawnSync(process.execPath,['-e',script],{env:{...process.env,KURE_NATIVE_CHECK:'tray',KURE_NATIVE_CHECK_DIR:dir,PFM_DATA_DIR:data},encoding:'utf8'});
  assert.notEqual(child.status,0);assert.match(child.stderr,/empty, isolated build Data/);assert.deepEqual(fs.readdirSync(data),['personal.md']);assert.equal(fs.readFileSync(path.join(data,'personal.md'),'utf8'),'do not touch');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('Native-check orchestration, simulated window events and real isolated API: tray and quit',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'kure-native-flow-'));
 const old=process.env.PFM_DATA_DIR;process.env.PFM_DATA_DIR=data;
 Object.defineProperty(process.versions,'electron',{value:'test-only',configurable:true});
 let instance;
 try{
  instance=await startApplication({dataDir:data,port:0});
  for(const mode of ['tray','quit']){
   let visible=true,closed=0,exit=0,proof;const demoWindows=new Set();
   const win={isVisible:()=>visible,close:()=>{closed++;visible=false;},webContents:{executeJavaScript:async script=>{
    if(script==='typeof require')return 'undefined';
    if(script.startsWith('window.open(')){demoWindows.add({webContents:{executeJavaScript:async()=>true}});return;}
    return true;
   }}};
   await runNativeCheck({mode,win,instance,demoWindows,showMainWindow:()=>{visible=true;},exitFromTray:()=>{exit++;},setProof:p=>{proof=p;}});
   assert.equal(proof.mode,mode);assert.equal(proof.renderer,true);assert.equal(proof.electron,'test-only');
   assert.equal(closed,mode==='tray'?2:1);assert.equal(exit,mode==='tray'?1:0);
   assert.equal(JSON.parse(fs.readFileSync(path.join(data,'desktop-preferences.json'),'utf8')).closeBehavior,mode);
   if(mode==='tray')assert.equal(proof.demoOpened,true);else assert.equal(proof.closeToQuit,true);
  }
 }finally{if(instance)await instance.stop();delete process.versions.electron;if(old===undefined)delete process.env.PFM_DATA_DIR;else process.env.PFM_DATA_DIR=old;fs.rmSync(data,{recursive:true,force:true});}
});
