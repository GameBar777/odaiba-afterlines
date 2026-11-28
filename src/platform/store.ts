// localStorage の安全なラッパー。sandbox 付き iframe 等で SecurityError が出ても落とさず、メモリ上に退避する。
const mem = new Map<string, string>();
function ls(): Storage | null { try { return window.localStorage; } catch { return null; } }
export function storeGet(k: string): string | null {
  if (mem.has(k)) return mem.get(k)!;
  try { const s = ls(); if (s) return s.getItem(k); } catch { /* ignore */ }
  return null;
}
export function storeSet(k: string, v: string): void {
  mem.set(k, v);
  try { ls()?.setItem(k, v); } catch { /* 容量超過・権限なし → メモリのみ */ }
}
export function storeRemove(k: string): void {
  mem.delete(k);
  try { ls()?.removeItem(k); } catch { /* ignore */ }
}
