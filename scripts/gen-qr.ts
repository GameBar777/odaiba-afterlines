// 公式サイト／公式ガイドURLのQRコードを事前生成して src/ui/officialQr.ts に書き出す（実行時の外部ライブラリ・外部通信なし）。
// 使い方: npx vite-node scripts/gen-qr.ts
import qrcode from 'qrcode-generator';
import { writeFileSync } from 'node:fs';

function svgFor(url: string) {
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(); const m = 4; const size = n + m * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!q.isDark(r, c)) { c++; continue; }
      let e = c; while (e < n && q.isDark(r, e)) e++;
      d += `M${c + m} ${r + m}h${e - c}v1h${-(e - c)}z`;
      c = e;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  return { svg, n, url };
}

const official = svgFor('https://gamebar777.github.io/odaiba-afterlines/');
const guide = svgFor('https://gamebar777.github.io/guides/odaiba-afterlines/how-to-play.html');
writeFileSync('src/ui/officialQr.ts', `// 自動生成（scripts/gen-qr.ts）。手で編集しないこと。
export const OFFICIAL_QR_URL = ${JSON.stringify(official.url)};
export const OFFICIAL_QR_SVG = ${JSON.stringify(official.svg)};
export const GUIDE_QR_URL = ${JSON.stringify(guide.url)};
export const GUIDE_QR_SVG = ${JSON.stringify(guide.svg)};
`);
console.log('official modules', official.n, 'svg bytes', official.svg.length);
console.log('guide modules', guide.n, 'svg bytes', guide.svg.length);
