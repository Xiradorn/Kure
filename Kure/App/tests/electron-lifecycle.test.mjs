import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {EventEmitter} from 'node:events';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);

test('Electron main: una sola istanza, backend HTTP integrato, chiusura pulita e Vault libero', async () => {
  const data=fs.mkdtempSync(path.join(os.tmpdir(),'pfm-electron-')); 
  process.env.PFM_DATA_DIR=data;
  const Module=require('node:module');
  const original=Module._load;
  let windowRef=null, loadedUrl=null, quitCount=0, settings={}, trayRef=null;
  const windows=[];
  class FakeWindow extends EventEmitter {
    constructor(options){super();this.options=options;this.webContents=new EventEmitter();this.webContents.setWindowOpenHandler=(fn)=>{this.openHandler=fn;};windows.push(this);if(!windowRef)windowRef=this;this.destroyed=false;this.visible=false;}
    isDestroyed(){return this.destroyed;}
    isMinimized(){return false;}
    isVisible(){return this.visible;}
    restore(){}
    focus(){}
    show(){this.visible=true;}
    hide(){this.visible=false;}
    destroy(){this.destroyed=true;this.emit('closed');}
    async loadURL(url){this.url=url;if(this===windowRef)loadedUrl=url;this.emit('ready-to-show');}
  }
  const app=new EventEmitter();
  app.isPackaged=false;
  app.setPath=(name,value)=>{settings[name]=value;};
  app.setAppUserModelId=()=>{};
  app.setName=()=>{};
  app.requestSingleInstanceLock=()=>true;
  app.whenReady=()=>Promise.resolve();
  app.quit=()=>{quitCount++;app.emit('will-quit');};
  app.exit=()=>{throw new Error('Unexpected Electron forced exit');};
  class FakeTray extends EventEmitter {constructor(){super();trayRef=this;}setToolTip(){} setContextMenu(menu){this.menu=menu;} destroy(){this.destroyed=true;}}
  const fake={app,BrowserWindow:FakeWindow,Tray:FakeTray,Menu:{buildFromTemplate:items=>items},nativeImage:{createFromPath:()=>({resize:()=>({})})},dialog:{showErrorBox:(title,body)=>{throw Error(title+body);}},session:{defaultSession:{setPermissionRequestHandler:()=>{}}},shell:{openExternal:async()=>{throw Error("External browser forbidden");}}};
  Module._load=function(name,parent,isMain){if(name==='electron')return fake;return original.apply(this,arguments);};
  try {
    require('../electron/main.cjs');
    for(let i=0;i<150 && !loadedUrl;i++)await new Promise(r=>setTimeout(r,20));
    assert.ok(loadedUrl?.startsWith('http://127.0.0.1:'),'Electron window must serve local app');
    assert.equal(settings.userData,path.join(data,'electron-profile'));
    assert.equal(windowRef.options.webPreferences.nodeIntegration,false);
    assert.equal(windowRef.options.webPreferences.contextIsolation,true);
    assert.equal(windowRef.options.webPreferences.sandbox,true);
    const result=await fetch(loadedUrl);
    assert.equal(result.status,200);
    assert.ok((await result.text()).includes('Kure'));
    assert.ok(fs.existsSync(path.join(data,'Vault','.kure-vault.json')));
    assert.ok(fs.existsSync(path.join(data,'.kure-electron.lock')),'Electron should lock Data to avoid concurrent legacy writes');
    assert.ok(!fs.existsSync(path.join(data,'finance.db')));
    assert.deepEqual(windowRef.openHandler({url:'https://example.com/'}),{action:'deny'});
    assert.deepEqual(windowRef.openHandler({url:'invalid-url'}),{action:'deny'});
    assert.equal(windows.length,1);
    const password='DemoTest12Password!';
    const call=(route,body,cookie)=>fetch(loadedUrl+route,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
    assert.equal((await call('/api/setup',{username:'owner',password})).status,201);
    const login=await call('/api/login',{username:'owner',password});assert.equal(login.status,200);
    const cookie=login.headers.get('set-cookie').split(';')[0];
    const demo=await call('/api/demo/start',{},cookie);assert.equal(demo.status,201);
    const {url:demoUrl}=await demo.json();
    assert.deepEqual(windowRef.openHandler({url:demoUrl}),{action:'deny'});
    assert.equal(windows.length,2);assert.equal(windows[1].url,demoUrl);
    assert.equal(windows[1].options.webPreferences.nodeIntegration,false);
    assert.equal((await fetch(demoUrl)).status,200);
    fs.writeFileSync(path.join(data,'desktop-preferences.json'),JSON.stringify({closeBehavior:'tray'}));
    let intercepted=false;
    windowRef.emit('close',{preventDefault:()=>{intercepted=true;}});
    assert.equal(intercepted,true);
    assert.equal(windowRef.visible,false,'In modalità tray la finestra deve nascondersi');
    assert.equal(quitCount,0,'In modalità tray il server deve restare attivo');
    assert.equal((await fetch(loadedUrl)).status,200);
    // Tray exit closes the app even when the main window is hidden and demo is still open.
    trayRef.menu.find(item=>item.label==='Esci completamente').click();
    for(let i=0;i<150 && quitCount===0;i++)await new Promise(r=>setTimeout(r,20));
    assert.equal(quitCount,1,'close X should trigger quit once');
    assert.equal(windowRef.destroyed,true);
    assert.equal(windows[1].destroyed,true,'Demo window must also close');
    assert.equal(trayRef.destroyed,true);
    await assert.rejects(()=>fetch(demoUrl,{signal:AbortSignal.timeout(700)}));
    assert.equal(fs.existsSync(path.join(data,'.kure-electron.lock')),false,'Electron should release Data lock on exit');
    await assert.rejects(()=>fetch(loadedUrl,{signal:AbortSignal.timeout(700)}));
    const {openVault}=await import('../src/core/vault.mjs');
    const reopened=openVault(data);reopened.close();
  } finally {
    Module._load=original;
    delete process.env.PFM_DATA_DIR;
    fs.rmSync(data,{recursive:true,force:true});
  }
});
