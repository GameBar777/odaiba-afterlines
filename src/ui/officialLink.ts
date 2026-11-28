// PLiCy 等のポータル埋め込み版だけで有効になる「公式サイトのご案内」パネル。
// ビルド時に VITE_PORTAL=plicy を指定した場合のみ有効（公式 GitHub Pages 版には出ない）。
// 親ページがクリックを吸う／iframe に allow-popups がない環境を想定し、pointerup で開き、
// window.open がブロックされたらコピー／QR の案内を出す。QR はローカル生成（外部通信なし）。
import { OFFICIAL_QR_SVG } from './officialQr';

export const PLICY: boolean = import.meta.env.VITE_PORTAL === 'plicy';
export const OFFICIAL_URL = 'https://gamebar777.github.io/odaiba-afterlines/';
export const OFFICIAL_LABEL = '公式サイトで遊ぶ';

let suppressUntil = 0;
let guardInstalled = false;
function installGuard() {
  if (guardInstalled) return; guardInstalled = true;
  // pointerup で処理した直後に遅れて届く click（タッチの ghost click 等）が下の要素に刺さらないようにする
  document.addEventListener('click', e => { if (Date.now() < suppressUntil) { e.stopPropagation(); e.preventDefault(); } }, true);
}
/** pointerup で発火し、直後の click は無視する。キーボード操作（pointerup なしの click）は click で受ける。 */
export function tap(el: HTMLElement, fn: () => void) {
  installGuard();
  el.addEventListener('pointerup', e => { if (e.button !== 0) return; suppressUntil = Date.now() + 300; fn(); });
  el.addEventListener('click', () => { if (Date.now() < suppressUntil) return; fn(); });
}

export function officialButton(id = 'official'): string {
  return PLICY ? `<button class="official" id="${id}" type="button">${OFFICIAL_LABEL}</button>` : '';
}
export function bindOfficial(root: ParentNode, id = 'official') {
  const b = root.querySelector<HTMLElement>('#' + id);
  if (b) tap(b, openOfficialPanel);
}

function closePanel() { document.getElementById('official-panel')?.remove(); }

export function openOfficialPanel() {
  if (document.getElementById('official-panel')) return;
  const openedAt = Date.now();
  const wrap = document.createElement('div');
  wrap.id = 'official-panel'; wrap.className = 'op-back';
  wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', '公式サイトのご案内');
  wrap.innerHTML = `<div class="op-card">
    <h2>公式サイトのご案内</h2>
    <p class="op-lead">この作品は公式サイト（GameBar）でも、いつでも無料で遊べます。URLのコピー、またはQRコードからどうぞ。</p>
    <label class="op-url-l" for="op-url">公式サイトのURL（選択してコピーできます）</label>
    <textarea id="op-url" class="op-url" readonly rows="2" spellcheck="false">${OFFICIAL_URL}</textarea>
    <div class="op-btns"><button type="button" class="primary" id="op-copy">コピー</button><button type="button" id="op-open">新しいタブで開く</button></div>
    <p id="op-msg" class="op-msg" role="status" aria-live="polite"></p>
    <div class="op-qr" id="op-qr" role="img" aria-label="公式サイトのQRコード">${OFFICIAL_QR_SVG}</div>
    <p class="op-note">スマホのカメラでQRコードを読み取ると、公式サイトを開けます。</p>
    <div class="op-btns"><button type="button" id="op-close">閉じる</button></div>
  </div>`;
  document.body.appendChild(wrap);
  const $ = <T extends HTMLElement>(s: string) => wrap.querySelector<T>(s)!;
  const ta = $<HTMLTextAreaElement>('#op-url'); const msg = $('#op-msg');
  const sel = () => { try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); } catch { /* ignore */ } };
  ta.addEventListener('focus', sel); ta.addEventListener('click', sel);
  // 開いた直後の遅延 click / 同位置への連続タップで誤作動しないよう、少しだけ受け付けない
  const ready = () => Date.now() - openedAt > 350;
  const act = (id: string, fn: () => void) => tap($(id), () => { if (ready()) fn(); });

  act('#op-copy', async () => {
    let ok = false;
    try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(OFFICIAL_URL); ok = true; } } catch { ok = false; }
    if (!ok) { try { sel(); ok = document.execCommand('copy'); } catch { ok = false; } }
    sel();
    msg.className = 'op-msg ' + (ok ? 'ok' : 'ng');
    msg.textContent = ok ? 'コピーしました。ブラウザのアドレス欄に貼り付けてください。' : 'コピーできませんでした。上のURLを選択済みです。長押し（またはCtrl+C）でコピーするか、QRコードをお使いください。';
  });
  act('#op-open', () => {
    let w: Window | null = null;
    try { w = window.open(OFFICIAL_URL, '_blank'); } catch { w = null; }
    if (w) { try { w.opener = null; } catch { /* ignore */ } msg.className = 'op-msg ok'; msg.textContent = '新しいタブで公式サイトを開きました。'; }
    else { msg.className = 'op-msg ng'; msg.textContent = 'この画面からは新しいタブを開けませんでした。「コピー」したURLをブラウザに貼り付けるか、QRコードをお使いください。'; sel(); }
  });
  act('#op-close', closePanel);
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });
  $<HTMLElement>('#op-close').focus({ preventScroll: true });
}
