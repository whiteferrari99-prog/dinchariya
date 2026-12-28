// Draws a QR code (byte mode, level M, versions 1 to 6) without any library.
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 285; }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
const SPEC = [null, [10, [16]], [16, [28]], [26, [44]], [18, [32, 32]], [24, [43, 43]], [16, [27, 27, 27, 27]]];   // error words per block, data blocks
function rs(d, n) { let g = [1]; for (let i = 0; i < n; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, EXP[i]); }); g = h; } const r = [...d, ...Array(n).fill(0)]; for (let i = 0; i < d.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= mul(c, f); }); } return r.slice(d.length); }
export function qr(text) {
  const b = [...new TextEncoder().encode(text)], v = SPEC.findIndex((s, i) => i && s[1].reduce((a, c) => a + c) >= b.length + 2); if (v < 1) throw Error('too long');
  const [en, blocks] = SPEC[v], cap = blocks.reduce((a, c) => a + c), n = 17 + 4 * v; let bits = '0100' + b.length.toString(2).padStart(8, '0') + b.map(x => x.toString(2).padStart(8, '0')).join(''); bits += '0'.repeat(Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits += '0';
  const data = bits.match(/.{8}/g).map(x => parseInt(x, 2)); for (let i = 0; data.length < cap; i++) data.push(i % 2 ? 17 : 236);
  let o = 0; const D = blocks.map(c => data.slice(o, o += c)), E = D.map(d => rs(d, en)), out = []; for (let i = 0; i < Math.max(...blocks); i++) D.forEach(d => i < d.length && out.push(d[i])); for (let i = 0; i < en; i++) E.forEach(e => out.push(e[i]));
  const M = Array.from({ length: n }, () => Array(n).fill(null)), set = (r, c, x) => { if (r >= 0 && c >= 0 && r < n && c < n) M[r][c] = x; };
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) set(r + i, c + j, i >= 0 && i < 7 && j >= 0 && j < 7 && (i % 6 === 0 || j % 6 === 0 || (i > 1 && i < 5 && j > 1 && j < 5)) ? 1 : 0);
  if (v > 1) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) set(n - 7 + i, n - 7 + j, Math.max(Math.abs(i), Math.abs(j)) !== 1 ? 1 : 0);
  for (let i = 8; i < n - 8; i++) { M[6][i] ??= (i + 1) % 2; M[i][6] ??= (i + 1) % 2; }
  const F = M.map(r => r.map(x => x !== null)); for (let i = 0; i < 9; i++) { F[8][i] = F[i][8] = true; if (i < 8) F[8][n - 1 - i] = F[n - 1 - i][8] = true; }
  const seq = out.map(x => x.toString(2).padStart(8, '0')).join(''); let k = 0, up = true; const Q = M.map(r => [...r]);
  for (let c = n - 1; c > 0; c -= 2) { if (c === 6) c--; for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const x of [c, c - 1]) if (!F[r][x]) Q[r][x] = +(seq[k++] || 0); } up = !up; }
  const mask = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2]; let best, bs = 1e9;
  mask.forEach((f, m) => {
    const G = Q.map((r, i) => r.map((x, j) => F[i][j] ? x : x ^ (f(i, j) === 0 ? 1 : 0))); let q = m << 10; for (let i = 4; i >= 0; i--) if (q >> (i + 10) & 1) q ^= 0x537 << i; const w = ((m << 10) | (q & 1023)) ^ 0x5412;   // level M is 00
    for (let i = 0; i < 15; i++) { const x = w >> i & 1; if (i < 6) G[i][8] = x; else if (i < 8) G[i + 1][8] = x; else G[n - 15 + i][8] = x; if (i < 8) G[8][n - 1 - i] = x; else if (i === 8) G[8][7] = x; else G[8][14 - i] = x; } G[n - 8][8] = 1;
    let s = 0; for (const T of [G, G[0].map((_, j) => G.map(r => r[j]))]) for (const r of T) { let run = 1; for (let j = 1; j <= n; j++) if (r[j] === r[j - 1]) run++; else { if (run > 4) s += run - 2; run = 1; } s += 40 * (r.join('').split(/(?=10111010000)|(?=00001011101)/).length - 1); }
    for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) if (G[i][j] === G[i - 1][j] && G[i][j] === G[i][j - 1] && G[i][j] === G[i - 1][j - 1]) s += 3; const dark = G.flat().reduce((a, x) => a + x) / n / n; s += Math.floor(Math.abs(dark - .5) * 20) * 10; if (s < bs) { bs = s; best = G; }
  });
  return `<svg viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path fill="#111312" d="${best.map((r, i) => r.map((x, j) => x ? `M${j} ${i}h1v1h-1z` : '').join('')).join('')}"/></svg>`;
}
