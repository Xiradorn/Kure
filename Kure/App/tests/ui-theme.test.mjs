import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/app.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');

test('Kure: Japanese dark UI con tema primario condiviso e risorse locali',()=>{
  assert.match(css,/--primary:\s*#F18C94/);
  assert.match(css,/font-family:\s*'Jost'/);
  assert.match(css,/--primary-soft/);
  assert.match(css,/var\(--primary\)/);
  assert.match(css,/hero-kure\.svg/);
  assert.match(js,/class=\"hero-art hero-/);
  assert.ok(existsSync(new URL('../public/assets/hero-kure.svg',import.meta.url)));
  assert.match(js,/api\/appearance/);
  assert.match(js,/data-theme-custom/);
  assert.match(js,/donutMarkup/);
  assert.match(js,/categorySummary/);
  assert.match(html,/<title>Kure/);
  assert.ok(existsSync(new URL('../public/assets/hero-japan.webp',import.meta.url)));
  assert.ok(existsSync(new URL('../public/assets/torii.svg',import.meta.url)));
  assert.doesNotMatch(css,/@import|https?:\/\//i);
  assert.doesNotMatch(html,/https?:\/\//i);
});

test('Dashboard Kure renderizza movimenti reali e grafici senza dati inventati',()=>{
  const source=js.replace(/init\(\);\s*\}\)\(\);\s*$/,`globalThis.KURE_TEST={state,dashboardPage,chartMonthly,categorySummary};})();`);
  assert.notEqual(source,js);
  const ctx={console,Date,Intl,setTimeout,clearTimeout};
  runInNewContext(source,ctx,{timeout:2500});
  const {state,dashboardPage,categorySummary}=ctx.KURE_TEST;
  state.data.dashboard={total_cents:800000,available_cents:720000,income_cents:270000,expenses_cents:114400,
    reserved_cents:80000,fiscal_due30_cents:125000,monthly:[],upcoming:[],settings:{plan_income_cents:270000,plan_fiscal_cents:95000,plan_saving_cents:65000,emergency_current_cents:200000,emergency_goal_cents:750000}};
  state.data.transactions=[];
  let result=dashboardPage();
  assert.match(result,/Andamento mensile/);
  assert.match(result,/Fondo emergenza/);
  assert.match(result,/Ultimi movimenti/);
  assert.match(result,/Nessun movimento registrato/);
  assert.match(result,/Saldo del periodo/);
  state.data.dashboard.upcoming=[{title:'F24',category:'Imposte',due_date:'2026-11-30',amount_cents:123456}];
  state.data.transactions=[{description:'Compenso consulenza',occurred_on:'2026-11-08',kind:'income',category:'Lavoro',amount_cents:270000}];
  result=dashboardPage();
  assert.match(result,/Compenso consulenza/);
  assert.match(result,/F24/);
  assert.match(result,/1234,56/);
  const categories=categorySummary([{kind:'expense',amount_cents:-12000,category:'Casa'},{kind:'expense',amount_cents:-5000,category:'Cibo'},{kind:'transfer',amount_cents:-5000,category:'Giroconto'}]);
  assert.equal(categories.length,2);
  assert.equal(categories[0].label,'Casa');
});


test('Kure 0.6.1: swatch leggibili, CSP CSS e atmosfera sincronizzata',()=>{
  for(const color of ['#F18C94','#B6EADD','#C9A7EA','#9CC4F1','#F2BE81'])
    assert.ok(css.includes(`data-theme-color="${color}"] span { background-color:${color}`));
  assert.match(js,/class="theme-swatch/);
  assert.doesNotMatch(js,/style="background:\$\{hex\}"/);
  assert.match(css,/\.topbar::before/);
  assert.match(css,/\.topbar \.hero-art/);
  assert.match(css,/\.hero-sun-top/);
  assert.match(css,/var\(--primary\)/);
  assert.match(js,/confirmedPrimary/);
  const backend=readFileSync(new URL('../src/server/app.mjs',import.meta.url),'utf8');
  assert.match(backend,/script-src 'self'; style-src 'self' 'unsafe-inline'/);
  assert.doesNotMatch(backend,/script-src 'self' 'unsafe-inline'/);
});


test('Kure 0.6.2: importa file singoli e cartelle annidate con anteprima e deduplicazione',()=>{
  assert.match(js,/id="invoice-folder" webkitdirectory directory multiple/);
  assert.match(js,/id="invoice-file" accept="\.pdf,\.xml,\.zip" multiple/);
  assert.match(js,/file\.webkitRelativePath\|\|file\.name/);
  assert.match(js,/api\('\/api\/import\/preview'/);
  assert.match(js,/api\('\/api\/import\/commit'/);
  assert.match(js,/seen\.has\(result\.sha256\)/);
  assert.match(js,/MAX_FILES=120, MAX_DOCUMENTS=200/);
  assert.match(js,/form\.noValidate=true/);
  assert.match(css,/\.importgrid label\.checkfield/);
});
