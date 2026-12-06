// PLiCy 版（VITE_PORTAL=plicy）の公式サイト案内パネル検証。
// 使い方: node scripts/e2e-plicy.mjs <PLiCy版ビルドのディレクトリ> [screenshotDir]
// 入れ子のサブパスで配信し、PLiCy を模した親ページ（#windowCanvas が最初の pointerdown を吸う）の iframe で読み込む。
import { chromium } from '@playwright/test';
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
const DIR = process.argv[2]; const SHOT = process.argv[3];
if (!DIR) { console.error('usage: node scripts/e2e-plicy.mjs <dir> [shotDir]'); process.exit(2); }
if (SHOT) mkdirSync(SHOT, { recursive: true });
const URL_ = 'https://gamebar777.github.io/odaiba-afterlines/';
const GUIDE_URL = 'https://gamebar777.github.io/guides/odaiba-afterlines/how-to-play.html';
const GUIDE_LABEL = '遊び方・防災ガイド（公式サイト）';
const DISC = '本作は防災教育を目的としたシミュレーションゲームです。';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
const MOUNT = '/games/plicy/odaiba/';
let cors = true;
const harness = (mode, extra = '') => `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#222}iframe{border:0;width:100%;height:100%}#windowCanvas{position:fixed;inset:0;z-index:10}</style>
<iframe id=f src="${MOUNT}index.html" sandbox="${mode}"></iframe><div id=windowCanvas></div>
<script>let n=0;windowCanvas.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(++n===1)windowCanvas.style.pointerEvents='none'});</script>`;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); const h = cors ? { 'Access-Control-Allow-Origin': '*' } : {};
  if (u.pathname === '/harness') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...h }); return res.end(harness(u.searchParams.get('sandbox'))); }
  if (!u.pathname.startsWith(MOUNT)) { res.writeHead(404); return res.end(); }
  const p = normalize(join(DIR, decodeURIComponent(u.pathname.slice(MOUNT.length)) || 'index.html'));
  if (!p.startsWith(normalize(DIR)) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  let body = readFileSync(p);
  if (extname(p) === '.html') body = Buffer.from(String(body).replace(/<script[^>]*(?:goatcounter|zgo\.at)[^>]*>[\s\S]*?<\/script>/gi, ''));
  res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', ...h }); res.end(body);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const results = []; const ok = (name, pass, info = '') => { results.push(pass); console.log((pass ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); };
const browser = await chromium.launch();

async function session(label, sandbox, viewport, touch, fn) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, locale: 'ja-JP', hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage(); const errs = [], failed = [], external = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => m.type() === 'error' && !/^Blocked opening .* sandboxed frame/.test(m.text()) && errs.push('console: ' + m.text()));
  // ※ allow-popups なしの iframe で window.open するとブラウザ自身が「Blocked opening … sandboxed frame」を出す（想定内・ここでは除外）
  page.on('requestfailed', r => failed.push(r.url()));
  page.on('request', r => { if (!r.url().startsWith(ORIGIN) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
  await page.goto(`${ORIGIN}/harness?sandbox=${encodeURIComponent(sandbox)}`, { waitUntil: 'networkidle' });
  const fr = page.frameLocator('#f');
  await fr.locator('#new').waitFor({ timeout: 8000 });
  await fn(page, fr, errs);
  ok(`${label}: 0 page/console errors`, errs.length === 0, errs.join(' | '));
  ok(`${label}: 0 failed requests`, failed.length === 0, failed.join(' | '));
  ok(`${label}: 0 external requests`, external.length === 0, external.join(' | '));
  await ctx.close();
}
const mc = async (page, loc) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
const shot = async (page, name) => { if (SHOT) await page.screenshot({ path: join(SHOT, `plicy_official_link_${name}.png`) }); };

async function fullFlow(label, sandbox, viewport, touch, shotName) {
  await session(label, sandbox, viewport, touch, async (page, fr) => {
    ok(`${label}: title renders`, (await fr.locator('h1').textContent()).includes('ゆれのあと、きみへ。'));
    const btn = fr.locator('#official'); ok(`${label}: official button present`, (await btn.count()) === 1, await btn.textContent());
    await btn.scrollIntoViewIfNeeded();
    const press = async () => { if (touch) { const b = await btn.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } else { const b = await btn.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.up(); } };
    await press();
    if (touch) { await page.waitForTimeout(300); if ((await fr.locator('#official-panel').count()) === 0) await press(); }
    await fr.locator('#official-panel').waitFor({ timeout: 3000 });
    await page.waitForTimeout(700);
    ok(`${label}: panel opened by real ${touch ? 'touch' : 'mouse'} events (once)`, (await fr.locator('#official-panel').count()) === 1);
    ok(`${label}: URL text shown`, (await fr.locator('#op-url').inputValue()) === URL_);
    ok(`${label}: labels`, (await fr.locator('#op-copy').textContent()) === 'コピー' && (await fr.locator('#op-open').textContent()) === '新しいタブで開く' && (await fr.locator('#op-close').textContent()) === '閉じる');
    const qb = await fr.locator('#op-qr svg').boundingBox(); ok(`${label}: QR rendered`, qb && qb.width > 100, qb ? `${Math.round(qb.width)}px` : '');
    const tap = async sel => { const b = await fr.locator(sel).boundingBox(); if (touch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
    await tap('#op-copy'); await page.waitForTimeout(400);
    const cm = await fr.locator('#op-msg').textContent(); ok(`${label}: copy feedback`, /コピーしました|コピーできませんでした/.test(cm), cm);
    await tap('#op-open'); await page.waitForTimeout(400);
    const om = await fr.locator('#op-msg').textContent();
    ok(`${label}: open-in-new-tab → blocked guidance (no crash)`, /開けませんでした/.test(om) && page.context().pages().length === 1, om);
    await shot(page, shotName);
    await tap('#op-close'); await page.waitForTimeout(400);
    ok(`${label}: close works and title still intact`, (await fr.locator('#official-panel').count()) === 0 && (await fr.locator('#new').count()) === 1 && (await fr.locator('main.title').count()) === 1);
  });
}
const same = 'allow-scripts allow-same-origin';
await fullFlow('desktop same-origin', same, { width: 1280, height: 720 }, false, 'desktop');
await fullFlow('mobile same-origin', same, { width: 390, height: 844 }, true, 'mobile');
// localStorage が SecurityError になる sandbox（allow-same-origin なし）
await session('opaque-origin sandbox', 'allow-scripts', { width: 1280, height: 720 }, false, async (page, fr, errs) => {
  ok('opaque: title renders', (await fr.locator('h1').textContent()).includes('ゆれのあと、きみへ。'));
  const thrown = await fr.locator('body').evaluate(() => { try { void window.localStorage.length; return 'accessible'; } catch (e) { return e.name; } });
  ok('opaque: localStorage really throws inside the iframe', thrown === 'SecurityError', thrown);
  await mc(page, fr.locator('#official')); await fr.locator('#official-panel').waitFor();
  await page.waitForTimeout(500); await mc(page, fr.locator('#op-close')); await page.waitForTimeout(400);
  await mc(page, fr.locator('#set')); await fr.locator('#mute').waitFor();
  await mc(page, fr.locator('#calm')); await page.waitForTimeout(100);
  ok('opaque: settings toggle works (in-memory fallback)', await fr.locator('body.calm').count() === 1);
  await mc(page, fr.locator('#b')); await fr.locator('#new').waitFor();
  await mc(page, fr.locator('#new')); await fr.locator('.setup').waitFor(); ok('opaque: game can start', true);
});
// コピー手段が両方使えない場合の案内
await session('copy-fail', same, { width: 1280, height: 720 }, false, async (page, fr) => {
  await mc(page, fr.locator('#official')); await fr.locator('#official-panel').waitFor(); await page.waitForTimeout(500);
  await fr.locator('body').evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); document.execCommand = () => false; });
  await mc(page, fr.locator('#op-copy')); await page.waitForTimeout(300);
  const m = await fr.locator('#op-msg').textContent(); ok('copy-fail: manual-copy guidance', /コピーできませんでした/.test(m), m);
  const sel = await fr.locator('#op-url').evaluate(t => t.selectionStart === 0 && t.selectionEnd === t.value.length); ok('copy-fail: URL text is selected', sel);
});
// エンディング画面の公式ガイド案内（セーブ注入で END へ。全エンディング共通の ending() を使う）
function endSave(dead = false) {
  const npc = { alive: true, loc: 'home', trust: 50, hp: 100, injured: false, flags: [] };
  return {
    app: 'odaiba-afterlines', v: 1, savedAt: new Date().toISOString(),
    state: {
      v: 1, seed: 1, rng: 1, preset: 'worker', name: '宮下 湊',
      settings: { time: 'day', prep: 'some', health: 'normal' },
      scene: 'END', chapter: 5, t: 400,
      hp: dead ? 0 : 70, stamina: 50, water: 40, mental: 50, battery: 30,
      injuries: [], items: ['phone', 'wallet'], flags: ['preset_worker', 'time_day', 'health_normal', 'prep_some'],
      know: [], photos: [], info: [], loc: 'office', route: ['office'],
      npcs: { fam1: { ...npc }, fam2: { ...npc }, friend: { ...npc } },
      msgs: [], helped: [], report: [], history: [], timeline: [],
      ...(dead ? { dead: { cause: 'untreated', t: 100, loc: 'office' } } : {}),
    },
  };
}

async function endingGuideFlow(label, sandbox, viewport, touch, shotName, dead) {
  await session(label, sandbox, viewport, touch, async (page, fr) => {
    const frame = page.frames().find(f => f.url().includes(MOUNT));
    if (!frame) throw new Error('game iframe not found: ' + page.frames().map(f => f.url()).join(' | '));
    await frame.evaluate(json => { localStorage.setItem('odaiba-afterlines.save', json); }, JSON.stringify(endSave(dead)));
    await frame.goto(frame.url(), { waitUntil: 'networkidle' });
    await fr.locator('#new').waitFor({ timeout: 8000 });
    await fr.locator('#cont').waitFor({ timeout: 5000 });
    const press = async sel => {
      const loc = fr.locator(sel); await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox();
      if (touch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      else { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.up(); }
    };
    // #cont は通常の click 待ち。親の #windowCanvas が最初の pointerdown を吸うので、届かなければもう一度。
    await press('#cont');
    await page.waitForTimeout(300);
    if ((await fr.locator('main.ending').count()) === 0) await press('#cont');
    await fr.locator('main.ending').waitFor({ timeout: 5000 });
    ok(`${label}: ending + disclaimer`, (await fr.locator('main.ending').count()) === 1 && (await fr.locator('.report').textContent()).includes(DISC));
    const btn = fr.locator('#guide');
    ok(`${label}: guide button present`, (await btn.count()) === 1 && (await btn.textContent()) === GUIDE_LABEL, await btn.textContent());
    ok(`${label}: guide is a button (not a bare anchor)`, (await btn.evaluate(el => el.tagName)) === 'BUTTON');
    const html = await fr.locator('main.ending').evaluate(el => el.innerHTML);
    ok(`${label}: no ad/affiliate tags in ending`, !/adsbygoogle|a8\.net|zgo\.at|goatcounter|google-analytics|gtag\(/i.test(html));
    await press('#guide');
    if (touch) { await page.waitForTimeout(300); if ((await fr.locator('#official-panel').count()) === 0) await press('#guide'); }
    await fr.locator('#official-panel').waitFor({ timeout: 3000 });
    await page.waitForTimeout(700);
    ok(`${label}: guide panel opened by real ${touch ? 'touch' : 'mouse'} events`, (await fr.locator('#official-panel').count()) === 1);
    ok(`${label}: guide URL text shown`, (await fr.locator('#op-url').inputValue()) === GUIDE_URL);
    ok(`${label}: guide panel labels`, (await fr.locator('#official-panel h2').textContent()) === '公式ガイドのご案内' && (await fr.locator('#op-copy').textContent()) === 'コピー' && (await fr.locator('#op-open').textContent()) === '新しいタブで開く' && (await fr.locator('#op-close').textContent()) === '閉じる');
    const qb = await fr.locator('#op-qr svg').boundingBox(); ok(`${label}: guide QR rendered`, qb && qb.width > 100, qb ? `${Math.round(qb.width)}px` : '');
    const tap = async sel => { const b = await fr.locator(sel).boundingBox(); if (touch) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
    await tap('#op-copy'); await page.waitForTimeout(400);
    const cm = await fr.locator('#op-msg').textContent(); ok(`${label}: copy feedback`, /コピーしました|コピーできませんでした/.test(cm), cm);
    await tap('#op-open'); await page.waitForTimeout(400);
    const om = await fr.locator('#op-msg').textContent();
    ok(`${label}: open-in-new-tab → blocked guidance (no crash)`, /開けませんでした/.test(om) && page.context().pages().length === 1, om);
    if (SHOT) await page.screenshot({ path: join(SHOT, `plicy_guide_link_${shotName}.png`) });
    await tap('#op-close'); await page.waitForTimeout(400);
    ok(`${label}: close leaves ending intact`, (await fr.locator('#official-panel').count()) === 0 && (await fr.locator('main.ending').count()) === 1 && (await fr.locator('#guide').count()) === 1 && (await fr.locator('#again').count()) === 1);
  });
}
await endingGuideFlow('ending-guide desktop', same, { width: 1280, height: 720 }, false, 'desktop', false);
await endingGuideFlow('ending-guide mobile death', same, { width: 390, height: 844 }, true, 'mobile', true);

// 公式 Pages 版（フラグなし）には「公式サイトで遊ぶ」ボタンがないこと
if (process.argv[4]) {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await page.goto(process.argv[4], { waitUntil: 'networkidle' }); await page.waitForSelector('#new');
  ok('official build: no button', (await page.locator('#official').count()) === 0 && !(await page.content()).includes('公式サイトで遊ぶ'));
  ok('official build: 0 page errors', errs.length === 0, errs.join('|')); await ctx.close();
}
await browser.close(); server.close();
const bad = results.filter(x => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
