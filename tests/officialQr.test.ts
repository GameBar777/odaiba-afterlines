import { describe, it, expect } from 'vitest';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import { OFFICIAL_QR_SVG, OFFICIAL_QR_URL, GUIDE_QR_SVG, GUIDE_QR_URL } from '../src/ui/officialQr';
import { OFFICIAL_URL, GUIDE_URL, GUIDE_LABEL, officialButton, guideLink, PLICY } from '../src/ui/officialLink';

function darkCountFromGenerator(url: string) {
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(); const m = 4; let dark = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) dark++;
  return { n, m, dark };
}
function darkCountFromSvg(svg: string) {
  const d = svg.match(/ d="([^"]+)"/)![1]; let svgDark = 0;
  for (const [, w] of d.matchAll(/h(\d+)v1/g)) svgDark += Number(w);
  return svgDark;
}
/** 事前生成SVG（quiet zone 込み）をビットマップ化して jsQR で読む */
function decodeSvg(svg: string): string | null {
  const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/)!;
  const modules = Number(vb[1]);
  const scale = 8;
  const size = modules * scale;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < data.length; i += 4) { data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = 255; }
  const d = svg.match(/ d="([^"]+)"/)![1];
  for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-?\d+z/g)) {
    const x = Number(m[1]), y = Number(m[2]), w = Number(m[3]);
    for (let c = 0; c < w; c++) {
      for (let py = 0; py < scale; py++) for (let px = 0; px < scale; px++) {
        const ix = ((y * scale + py) * size + (x + c) * scale + px) * 4;
        data[ix] = 0; data[ix + 1] = 0; data[ix + 2] = 0; data[ix + 3] = 255;
      }
    }
  }
  return jsQR(data, size, size)?.data ?? null;
}

describe('案内パネル用QR（公式サイト／公式ガイド）', () => {
  it('QR の対象URLが定数と一致している', () => {
    expect(OFFICIAL_QR_URL).toBe(OFFICIAL_URL);
    expect(OFFICIAL_URL).toBe('https://gamebar777.github.io/odaiba-afterlines/');
    expect(GUIDE_QR_URL).toBe(GUIDE_URL);
    expect(GUIDE_URL).toBe('https://gamebar777.github.io/guides/odaiba-afterlines/how-to-play.html');
  });
  it('事前生成したSVGが、現在のURLから生成したQRと一致している（URLを変えたら npx vite-node scripts/gen-qr.ts を実行）', () => {
    for (const [url, svg] of [[OFFICIAL_URL, OFFICIAL_QR_SVG], [GUIDE_URL, GUIDE_QR_SVG]] as const) {
      const { n, m, dark } = darkCountFromGenerator(url);
      expect(darkCountFromSvg(svg)).toBe(dark);
      expect(svg).toContain(`viewBox="0 0 ${n + m * 2} ${n + m * 2}"`);
    }
  });
  it('jsQR が公式サイトURLと公式ガイドURLを正しく読む', () => {
    expect(decodeSvg(OFFICIAL_QR_SVG)).toBe(OFFICIAL_URL);
    expect(decodeSvg(GUIDE_QR_SVG)).toBe(GUIDE_URL);
  });
  it('外部URL・外部読み込みを含まない', () => {
    expect(OFFICIAL_QR_SVG).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
    expect(GUIDE_QR_SVG).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
  });
});

describe('Pages 版のガイドリンク（既定ビルド）', () => {
  it('VITE_PORTAL 未指定では公式サイト案内ボタンは出ない', () => {
    expect(PLICY).toBe(false);
    expect(officialButton()).toBe('');
  });
  it('エンディングのガイドは target=_blank rel=noopener のアンカー', () => {
    const html = guideLink();
    expect(html).toContain(`href="${GUIDE_URL}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener"');
    expect(html).toContain(GUIDE_LABEL);
    expect(html).toMatch(/^<a /);
    expect(html).not.toMatch(/a8\.net|adsbygoogle|goatcounter|zgo\.at/i);
  });
});
