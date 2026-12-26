// node test.js : checks that random designs always make closed, one-piece print files
const fs = require('fs'), path = require('path'), src = ['earcut.js', 'engine.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const E = new Function(src + ';return {FLAKE0,MAN0,flakeMesh,flakeOutline,area,manMesh,manScene,solidMesh,droop,meshFacts,stl};')();
const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
function check(tri) { // weld as float32, like a slicer
  const M = 1 << 22, tab = new Int32Array(M).fill(-1), F = new Float32Array(tri.length * 3), I = new Int32Array(F.buffer), par = []; let n = 0, flat = 0;
  const key = p => { F[n * 3] = p[0]; F[n * 3 + 1] = p[1]; F[n * 3 + 2] = p[2] + 0; let h = (Math.imul(I[n * 3], 73856093) ^ Math.imul(I[n * 3 + 1], 19349663) ^ Math.imul(I[n * 3 + 2], 83492791)) >>> 10; for (;; h = (h + 1) % M) { const j = tab[h]; if (j < 0) { tab[h] = n; par.push(n); return n++; } if (F[j * 3] === F[n * 3] && F[j * 3 + 1] === F[n * 3 + 1] && F[j * 3 + 2] === F[n * 3 + 2]) return j; } };
  const find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, e = new Map(), B = 2 ** 24;
  for (let i = 0; i < tri.length; i += 3) { const t = [key(tri[i]), key(tri[i + 1]), key(tri[i + 2])]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) { flat++; continue; } for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], K = Math.min(a, b) * B + Math.max(a, b); e.set(K, (e.get(K) || 0) + (a < b ? 1 : -1)); par[find(a)] = find(b); } }
  let bad = 0; for (const v of e.values()) if (v) bad++;
  return { bad, flat, pieces: new Set(par.map((_, i) => find(i))).size };
}
const letters = (t, r) => (x, y) => Math.max(Math.abs(Math.hypot(x, y) - r * .4) - .8, -99); // an "O"
const job = process.argv[2], N = +process.argv[3] || 20; let fail = 0, t0 = Date.now(), slow = 0;
for (let i = 0; i < N; i++) {
  let d, tri; const t = Date.now();
  if (job === 'flake') {
    d = { ...E.FLAKE0, arms: Math.floor(R(4, 9)), R: R(14, 30), w: R(1.5, 6), T: R(1, 5), centre: pick(['none', 'hex', 'ball', 'star']), cr: R(3, 10), ring: Math.random() < .7, ini: Math.random() < .4 ? 'O' : '', parts: Array.from({ length: Math.floor(R(0, 7)) }, () => { const k = pick(['branch', 'branch', 'diamond', 'ball', 'star', 'heart', 'web']); return { k, p: R(.2, 1), len: R(3, 16), ang: R(25, 140), w: R(1.5, 5), s: R(2, 7), tip: pick(['round', 'diamond', 'ball', 'star', 'heart']) }; }) };
    if (!i) d = E.FLAKE0; tri = E.flakeMesh(d, letters);
  } else {
    d = { ...E.MAN0, scale: R(.6, 1.1), r: Array.from({ length: pick([2, 3, 3, 4]) }, () => R(8, 20)), hat: { k: pick(['none', 'top', 'beanie', 'party', 'crown']), h: R(6, 24), w: R(.7, 1.3) }, nose: { k: pick(['carrot', 'button', 'none']), len: R(3, 16) }, eyes: { s: R(1.2, 3), gap: R(14, 36) }, mouth: { k: pick(['none', 'dots', 'smile']), w: R(18, 48) }, arms: { k: pick(['none', 'twig', 'mitten']), len: R(8, 26), ang: R(0, 75) }, buttons: { k: pick(['none', 'ball', 'star', 'heart']), n: pick([1, 2, 3, 4]), s: R(1.3, 3) }, scarf: { k: pick(['none', 'on']), tail: R(20, 100) } };
    if (!i) d = E.MAN0; tri = E.manMesh(d);
  }
  slow = Math.max(slow, Date.now() - t); const c = check(tri), m = E.meshFacts(tri);
  if (c.bad || c.pieces !== 1 || !(m.v > 0) || Math.abs(m.lo[2]) > .001) { fail++; console.log('FAIL', JSON.stringify(c), 'vol', m.v.toFixed(0), 'z0', m.lo[2], JSON.stringify(d).slice(0, 700)); }
  if (!i) console.log('default', tri.length / 3, 'triangles', 'vol mm3', m.v.toFixed(0), 'size', m.hi.map((x, k) => (x - m.lo[k]).toFixed(1)).join(' x '), JSON.stringify(c));
}
console.log(job, N - fail, 'of', N, 'passed; slowest', slow, 'ms; total', Date.now() - t0, 'ms');
