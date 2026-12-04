import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const svg=readFileSync(new URL('../public/assets/hero-kure.svg',import.meta.url),'utf8');
const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../public/app.css',import.meta.url),'utf8');
test('hero vettoriale: SVG in-line con geometrie coerenti e sicure',()=>{
  assert.match(svg,/<svg /);assert.match(svg,/viewBox="0 0 1600 440"/);
  for(const layer of ['hero-sky','hero-sun','hero-fuji-rock','hero-fuji-snow','hero-petals','hero-ridge-front','hero-vignette'])assert.ok(svg.includes(layer),layer);
  assert.doesNotMatch(svg,/<script|<foreignObject|onload=|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
  assert.match(js,/const heroMarkup=/);assert.match(js,/heroMarkup\(\)/);
  assert.doesNotMatch(css,/background-image:[^;]*url\('\/assets\/hero-japan\.webp'\)/);
});
test('hero responsive segue tema e colore, niente risorse esterne, riduzione del movimento',()=>{
  assert.match(css,/--hero-sky-top/);assert.match(css,/--hero-halo:var\(--primary\)/);
  assert.match(css,/:root\[data-kure-theme="light"\]/);
  assert.match(css,/--hero-sun-zenith:color-mix\(in srgb,var\(--primary\)/);
  assert.match(css,/\.hero-ridge-far \{fill:var\(--hero-far\)\}/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css,/\.topbar \.hero-art \{/);
});
