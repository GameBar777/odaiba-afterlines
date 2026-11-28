import { describe, it, expect } from 'vitest';
import qrcode from 'qrcode-generator';
import { OFFICIAL_QR_SVG, OFFICIAL_QR_URL } from '../src/ui/officialQr';
import { OFFICIAL_URL } from '../src/ui/officialLink';

describe('PLiCy 版の公式サイト案内（QR）', () => {
  it('QR の対象URLが公式サイトURLと一致している', () => { expect(OFFICIAL_QR_URL).toBe(OFFICIAL_URL); expect(OFFICIAL_URL).toBe('https://gamebar777.github.io/odaiba-afterlines/'); });
  it('事前生成したSVGが、現在のURLから生成したQRと一致している（URLを変えたら npx vite-node scripts/gen-qr.ts を実行）', () => {
    const q = qrcode(0, 'M'); q.addData(OFFICIAL_URL); q.make(); const n = q.getModuleCount(); const m = 4; let dark = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) dark++;
    const d = OFFICIAL_QR_SVG.match(/ d="([^"]+)"/)![1]; let svgDark = 0;
    for (const [, w] of d.matchAll(/h(\d+)v1/g)) svgDark += Number(w);
    expect(svgDark).toBe(dark); expect(OFFICIAL_QR_SVG).toContain(`viewBox="0 0 ${n + m * 2} ${n + m * 2}"`);
  });
  it('外部URL・外部読み込みを含まない', () => { expect(OFFICIAL_QR_SVG).not.toMatch(/https?:\/\/(?!www\.w3\.org)/); });
});
