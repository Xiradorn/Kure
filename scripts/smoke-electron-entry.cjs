'use strict';
const fs = require('node:fs');
const path = require('node:path');
const dir = process.env.KURE_SMOKE_DIR;
if (!dir || !path.isAbsolute(dir) || !fs.existsSync(dir)) throw Error('Temporary smoke directory required');
const log = path.join(dir,'entry.log');
function record(message) { fs.appendFileSync(log, `${new Date().toISOString()} ${message}\n`); }
record(`Node ${process.versions.node}; Electron ${process.versions.electron || 'n/a'}; ${process.platform} ${process.arch}`);
import('./smoke-electron-runtime.mjs').then(() => record('Smoke completed')).catch(error => {
  record(error.stack || String(error));
  process.exitCode = 1;
});
