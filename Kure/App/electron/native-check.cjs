'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
async function until(predicate, message){
  for(let i=0;i<100;i++){if(await predicate())return;await pause(100);}
  throw Error(message);
}
// Runs ONLY against the explicitly marked empty release-check Data directory.
// This uses real Chromium and BrowserWindow events on Windows, not mocks.
async function runNativeCheck({mode,win,instance,demoWindows,showMainWindow,exitFromTray,setProof}){
  assert.ok(process.versions.electron,'Electron runtime required');
  await until(()=>win.webContents.executeJavaScript("!!document.querySelector('#auth-form')"), 'First-run UI did not render');
  assert.equal(await win.webContents.executeJavaScript('typeof require'), 'undefined');
  assert.ok(win.isVisible());
  const proof={ok:true,mode,electron:process.versions.electron,chromium:process.versions.chrome,node:process.versions.node,renderer:true,rendererNodeDisabled:true,windowVisible:true};
  if(mode==='tray'){
    const password='Kure-native-check-123!';
    const call=(route,body,cookie)=>fetch(instance.url+route,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
    assert.equal((await call('/api/setup',{username:'owner',password})).status,201);
    const login=await call('/api/login',{username:'owner',password});assert.equal(login.status,200);
    const cookie=login.headers.get('set-cookie').split(';')[0];
    const demo=await call('/api/demo/start',{},cookie);assert.equal(demo.status,201);
    const {url}=await demo.json();
    await win.webContents.executeJavaScript(`window.open(${JSON.stringify(url)},'_blank','noopener'); void 0`,true);
    await until(()=>demoWindows.size===1,'Demo window did not open');
    const demoWindow=[...demoWindows][0];
    await until(()=>demoWindow.webContents.executeJavaScript("document.title.includes('Kure')").catch(()=>false),'Demo renderer did not load');
    fs.writeFileSync(path.join(process.env.PFM_DATA_DIR,'desktop-preferences.json'),JSON.stringify({closeBehavior:'tray'}));
    win.close();
    await until(()=>!win.isVisible(),'X did not hide main window');
    assert.equal((await fetch(instance.url,{signal:AbortSignal.timeout(5000)})).status,200);
    showMainWindow();await until(()=>win.isVisible(),'Tray reopen did not show main window');
    win.close();await until(()=>!win.isVisible(),'Second close did not hide main window');
    setProof({...proof,demoOpened:true,closeToTray:true,reopen:true,trayExitHandler:true});
    exitFromTray();
  } else {
    fs.writeFileSync(path.join(process.env.PFM_DATA_DIR,'desktop-preferences.json'),JSON.stringify({closeBehavior:'quit'}));
    setProof({...proof,closeToQuit:true});
    win.close();
  }
}
module.exports={runNativeCheck};
