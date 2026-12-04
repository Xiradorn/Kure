'use strict';

// Personal Finance Manager — Electron desktop runtime.
// A single Electron process owns the Markdown Vault server. No Edge, no CMD,
// no external Node.js process, and no browser login/profile.
const {app, BrowserWindow, dialog, session, Tray, Menu, nativeImage} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const APP_NAME = 'Kure';
const isWindows = process.platform === 'win32';
const launchDir = (() => {
  if (process.env.PFM_DATA_DIR) return path.dirname(path.resolve(process.env.PFM_DATA_DIR));
  if (isWindows && process.env.PORTABLE_EXECUTABLE_DIR) return path.resolve(process.env.PORTABLE_EXECUTABLE_DIR);
  if (isWindows && process.env.PORTABLE_EXECUTABLE_FILE) return path.dirname(path.resolve(process.env.PORTABLE_EXECUTABLE_FILE));
  if (app.isPackaged) return path.dirname(process.execPath);
  return path.resolve(__dirname, '..'); // App/ in development, so its sibling is Kure/Data
})();
// The native release check runs the same entry point, but is allowed to use
// only an empty Data directory inside a build-created, explicitly marked folder.
const nativeMode = process.env.KURE_NATIVE_CHECK || '';
const nativeRoot = process.env.KURE_NATIVE_CHECK_DIR;
if (nativeMode && (!['tray','quit'].includes(nativeMode) || !nativeRoot || !path.isAbsolute(nativeRoot)
  || !process.env.PFM_DATA_DIR || path.resolve(process.env.PFM_DATA_DIR) !== path.join(path.resolve(nativeRoot),'Data')
  || !fs.existsSync(path.join(nativeRoot,'.kure-native-check'))
  || (fs.existsSync(process.env.PFM_DATA_DIR) && fs.readdirSync(process.env.PFM_DATA_DIR).length))) {
  throw new Error('Native check requires an empty, isolated build Data directory');
}
const dataDir = process.env.PFM_DATA_DIR
  ? path.resolve(process.env.PFM_DATA_DIR)
  : path.resolve(launchDir, '..', 'Data');
fs.mkdirSync(dataDir, {recursive: true});
fs.mkdirSync(path.join(dataDir,'logs'), {recursive: true});

// Chromium state is private to this application, never shared with Edge.
const electronProfileDir = path.join(dataDir, 'electron-profile');
fs.mkdirSync(electronProfileDir, {recursive: true});
app.setPath('userData', electronProfileDir);
if (isWindows) app.setAppUserModelId('it.kure.personal-finance');
app.setName(APP_NAME);

// Keep the Markdown Vault single-writer even if somebody starts the legacy
// Node/Edge launcher while Electron is already using the same Data/ folder.
const electronLock = path.join(dataDir,'.kure-electron.lock');
let ownsElectronLock = false;
function pidIsAlive(pid){
  if(!Number.isSafeInteger(pid) || pid <= 0) return true;
  try { process.kill(pid,0); return true; }
  catch(e) { return e.code !== 'ESRCH'; }
}
function rejectRunningOtherLauncher(){
  const old=path.join(dataDir,'.pfm-node.lock');
  if(!fs.existsSync(old))return;
  let parsed;
  try {parsed=JSON.parse(fs.readFileSync(old,'utf8'));}
  catch {throw new Error('Blocco di avvio Node illeggibile. Controlla Data/.pfm-node.lock a Kure chiuso.');}
  if(pidIsAlive(parsed.pid))throw new Error('Un altro launcher Kure sta utilizzando Data/. Chiudilo prima di avviare Electron.');
  fs.unlinkSync(old); // stale lock only after OS confirms its PID is no longer running
}
function acquireElectronLock(){
  rejectRunningOtherLauncher();
  for(let attempts=0;attempts<2;attempts++){
    try {
      const fd=fs.openSync(electronLock,'wx',0o600);
      try {fs.writeFileSync(fd,JSON.stringify({pid:process.pid,started:new Date().toISOString()}));}
      finally {fs.closeSync(fd);}
      ownsElectronLock=true;return;
    } catch(e) {
      if(e.code!=='EEXIST')throw e;
      let owner;
      try{owner=JSON.parse(fs.readFileSync(electronLock,'utf8'));}
      catch{throw new Error('Blocco Electron illeggibile. Controlla Data/.kure-electron.lock a Kure chiuso.');}
      if(pidIsAlive(owner.pid))throw new Error('Kure Electron è già in esecuzione su questa cartella Data/.');
      fs.unlinkSync(electronLock);
    }
  }
  throw new Error('Impossibile acquisire il lock Electron.');
}
function releaseElectronLock(){
  if(!ownsElectronLock)return;
  try{const owner=JSON.parse(fs.readFileSync(electronLock,'utf8'));if(owner.pid===process.pid)fs.unlinkSync(electronLock);}catch{}
  ownsElectronLock=false;
}
process.once('exit',releaseElectronLock);

let win = null;
let tray = null;
let trayExit = null;
let nativeProof = null;
let exitCode = 0;
function closeBehavior() {
  try {
    const b = JSON.parse(fs.readFileSync(path.join(dataDir,'desktop-preferences.json'),'utf8'));
    return b.closeBehavior === 'tray' ? 'tray' : 'quit';
  } catch (_) { return 'quit'; }
}
function showMainWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}
function setupTray() {
  const file = path.resolve(__dirname,'../public/assets/kure-icon-1024.png');
  const icon = nativeImage.createFromPath(file).resize({width: 32, height: 32});
  tray = new Tray(icon);
  tray.setToolTip('Kure — Personal Finance');
  trayExit = () => {void stopAndQuit();};
  tray.setContextMenu(Menu.buildFromTemplate([
    {label:'Apri Kure', click: showMainWindow},
    {type:'separator'},
    {label:'Esci completamente', click: trayExit}
  ]));
  tray.on('double-click', showMainWindow);
}

let instance = null;
let shutdownStarted = false;
let stopped = false;
let startupInProgress = false;
let startingBackend = null;
const demoWindows = new Set();

function recordError(error) {
  const message = error && error.stack ? String(error.stack) : String(error);
  try {
    fs.appendFileSync(path.join(dataDir,'logs','electron.log'), `${new Date().toISOString()} ${message}\n`);
  } catch (_) {}
}

function isLocalOrigin(requestedUrl) {
  if (!instance) return false;
  try {
    const target = new URL(requestedUrl);
    return target.origin === new URL(instance.url).origin;
  } catch (_) { return false; }
}

async function stopAndQuit() {
  if (shutdownStarted) return;
  shutdownStarted = true;
  const watchdog = setTimeout(() => {
    recordError('Timeout durante arresto. Uscita forzata del solo processo Electron.');
    app.exit(1);
  }, 10000);
  try {
    if (!instance && startingBackend) instance = await startingBackend;
    if (instance) await instance.stop();
  } catch (e) { exitCode=1; recordError(e); }
  finally {
    clearTimeout(watchdog);
    instance = null;
    stopped = true;
    for (const demoWindow of demoWindows) {if (!demoWindow.isDestroyed()) demoWindow.destroy();}
    demoWindows.clear();
    if (tray) {tray.destroy();tray = null;}
    releaseElectronLock();
    if (win && !win.isDestroyed()) win.destroy();
    if (nativeMode) {
      try {
        if (!nativeProof || exitCode || fs.existsSync(electronLock) || fs.existsSync(path.join(dataDir,'.kure-writer.lock'))) throw Error('Native lifecycle check did not finish cleanly');
        fs.writeFileSync(path.join(nativeRoot,'success.json'),JSON.stringify({...nativeProof,writerReleased:true,electronLockReleased:true},null,2));
      } catch (e) {exitCode=1;recordError(e);}
    }
    if(exitCode) app.exit(exitCode); else app.quit();
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showMainWindow);
  app.on('activate', showMainWindow);
  app.on('before-quit', event => {
    if (!stopped && (instance || startupInProgress)) {
      event.preventDefault();
      void stopAndQuit();
    }
  });
  app.on('window-all-closed', () => {
    if (!shutdownStarted) void stopAndQuit();
  });
  app.whenReady().then(async () => {
    if (startupInProgress) return;
    startupInProgress = true;
    try {
      acquireElectronLock();
      // Load ESM backend directly in the Electron main process; the bundled
      // Kure runs directly on Markdown files via a JavaScript-only Vault.
      const {startApplication} = await import(pathToFileURL(path.resolve(__dirname,'../src/server/app.mjs')).href);
      if (shutdownStarted) return;
      startingBackend = startApplication({dataDir,port:0});
      instance = await startingBackend;
      if (shutdownStarted) return;
      session.defaultSession.setPermissionRequestHandler((_webContents,_permission,callback) => callback(false));
      win = new BrowserWindow({
        title: APP_NAME,
        icon: path.resolve(__dirname,'../public/assets/kure.ico'),
        width: 1440,
        height: 980,
        minWidth: 1050,
        minHeight: 700,
        show: false,
        backgroundColor: '#15171E',
        autoHideMenuBar: true,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          webSecurity: true,
          devTools: !app.isPackaged,
          webviewTag: false
        }
      });
      setupTray();
      win.on('close', event => {
        if (!stopped) {
          event.preventDefault();
          if (closeBehavior() === 'tray') {
            win.hide();
          } else {
            void stopAndQuit();
          }
        }
      });
      win.webContents.on('will-navigate', (event,url) => {
        if (!isLocalOrigin(url)) event.preventDefault();
      });
      win.webContents.setWindowOpenHandler(({url}) => {
        const demoUrl=instance?.demoUrl?.();
        let allowed=false;
        try { allowed=!!demoUrl && new URL(url).href===new URL(demoUrl).href; } catch {}
        if(allowed&&!shutdownStarted){
          const demoWindow=new BrowserWindow({title:'Kure — Simulazione',width:1200,height:850,icon:path.resolve(__dirname,'../public/assets/kure.ico'),autoHideMenuBar:true,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,webviewTag:false,devTools:!app.isPackaged}});
          demoWindows.add(demoWindow);
          demoWindow.on('closed',()=>demoWindows.delete(demoWindow));
          demoWindow.webContents.on('will-navigate',(e,target)=>{try{if(new URL(target).origin!==new URL(demoUrl).origin)e.preventDefault();}catch{e.preventDefault();}});
          demoWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
          void demoWindow.loadURL(demoUrl).catch(recordError);
        }
        // Never start the default browser. Only the exact local demo URL is allowed.
        return {action:'deny'};
      });
      win.once('ready-to-show', () => {
        if (win && !win.isDestroyed()) win.show();
      });
      await win.loadURL(instance.url);
      if (!shutdownStarted && win && !win.isDestroyed() && !win.isVisible()) win.show();
      if (nativeMode && !shutdownStarted) {
        const {runNativeCheck}=require('./native-check.cjs');
        await runNativeCheck({mode:nativeMode,win,instance,demoWindows,showMainWindow,exitFromTray:trayExit,
          setProof:proof=>{nativeProof=proof;}});
      }
    } catch (error) {
      recordError(error);
      exitCode=1;
      if (!nativeMode) dialog.showErrorBox('Errore di avvio — Kure',
        `${error?.message || String(error)}\n\nI dati non sono stati cancellati.\nDettagli: ${path.join(dataDir,'logs','electron.log')}`);
      await stopAndQuit();
    }
  }).catch(error => { recordError(error); app.exit(1); });
}

process.on('uncaughtException', error => { exitCode=1; recordError(error); void stopAndQuit(); });
process.on('unhandledRejection', error => { exitCode=1; recordError(error); void stopAndQuit(); });
