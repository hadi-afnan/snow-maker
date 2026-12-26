// node src/test.js flake 25 | node src/test.js man 12 : random designs must give closed, one-piece, push-together print files
const fs = require('fs'), path = require('path'), src = ['earcut.js', 'engine.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const E = new Function(src + ';return {droop,FLAKE0,MAN0,along,flakeMesh,manScene,manPieces,manCheck,layout,triList,weld,openEdges,meshFacts,threeMF};')();
const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const count = g => { const par = Array.from({ length: g.pos.length / 3 }, (_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, seen = new Set(); for (let i = 0; i < g.idx.length; i += 3) { par[find(g.idx[i])] = find(g.idx[i + 1]); par[find(g.idx[i + 1])] = find(g.idx[i + 2]); } for (const i of g.idx) seen.add(find(i)); return seen.size; };
const letters = (t, r) => (x, y) => Math.max(Math.abs(Math.hypot(x, y) - r * .4) - .8, -99); // an "O"
const [, , job, n = 20, saveTo] = process.argv, N = +n; let fail = 0, warned = 0, t0 = Date.now(), slow = 0, tight = 9;
(async () => {
  for (let i = 0; i < N; i++) {
    let d, bad = []; const t = Date.now();
    if (job === 'flake') {
      d = { ...E.FLAKE0, arms: Math.floor(R(4, 9)), R: R(14, 30), w: R(1.5, 6), T: R(1, 5), centre: pick(['none', 'hex', 'ball', 'star']), cr: R(3, 10), ring: Math.random() < .7, ini: Math.random() < .4 ? 'O' : '', parts: Array.from({ length: Math.floor(R(0, 7)) }, () => { const k = pick(['branch', 'branch', 'diamond', 'ball', 'star', 'heart', 'web']); return { k, p: R(.2, 1), len: R(3, 16), ang: R(25, 140), w: R(1.5, 5), s: R(2, 7), tip: pick(['round', 'diamond', 'ball', 'star', 'heart']) }; }) };
      if (!i) d = E.FLAKE0; const g = E.weld(E.flakeMesh(d, letters)); if (E.openEdges(g)) bad.push('open'); if (count(g) !== 1) bad.push('pieces');
    } else {
      d = { ...E.MAN0, scale: R(.6, 1.1), r: Array.from({ length: pick([2, 3, 3, 4]) }, () => R(8, 20)), hat: { k: pick(['none', 'top', 'beanie', 'party', 'crown']), h: R(5, 26), w: R(.7, 1.3) }, nose: { k: pick(['carrot', 'carrot', 'button', 'none']), len: R(4, 16) }, eyes: { s: R(1.2, 3), gap: R(14, 36) }, mouth: { k: pick(['none', 'dots', 'smile']), w: R(18, 48) }, arms: { k: pick(['twig', 'mitten', 'none']), len: R(6, 26), ang: R(0, 75) }, buttons: { k: pick(['none', 'ball', 'star', 'heart']), n: pick([1, 2, 3, 4]), s: R(1.3, 3) }, scarf: { k: pick(['none', 'on']), tail: R(20, 100) } };
      if (!i) d = { ...E.MAN0, hat: { k: 'top', h: 12, w: 1 }, arms: { k: 'twig', len: 15, ang: 48 } };
      let S = E.manScene(d), P = E.manPieces(d, .42, S), c = E.manCheck(d, S, P);
      if (c.some(q => !q.ok)) { warned++; for (let k = 0; k < 4 && c.some(q => !q.ok); k++) { c.filter(q => !q.ok).forEach(q => q.fix()); S = E.manScene(d); P = E.manPieces(d, .42, S); c = E.manCheck(d, S, P); } if (c.some(q => !q.ok)) bad.push('fix button did not help: ' + c.filter(q => !q.ok).map(q => q.name)); }
      for (const p of P) {
        if (E.openEdges(p.g)) bad.push(p.name + ' open'); if (count(p.g) !== 1) bad.push(p.name + ' in ' + count(p.g) + ' bits'); const lo = E.meshFacts(E.triList(p.g)).lo[2]; if (Math.abs(lo) > .001) bad.push(p.name + ' off the bed ' + lo);
        if (p.name === 'body') continue; let near = 9, deep = 9; // put the piece in its hole: it must clear the body everywhere, and really be inside
        for (let k = 0; k < p.g.pos.length; k += 3) { const q = E.along(p.at, p.g.pos.slice(k, k + 3)); near = Math.min(near, P[0].fn(...q) * d.scale); deep = Math.min(deep, S.parts[0].fn(...q)); }
        if (p.name !== 'hat') tight = Math.min(tight, near); if (near < (p.name === 'hat' ? -.06 : .02)) bad.push(p.name + ' would jam ' + near.toFixed(2));
      }
        if (saveTo) console.log(i, JSON.stringify(d), JSON.stringify(E.droop({ fn: P[0].fn }, P[0].g, d.scale)));
    if (saveTo && i < 8) fs.writeFileSync(path.join(saveTo, i + '.3mf'), Buffer.from(await (await E.threeMF('t' + i, P.map((p, k) => ({ name: p.name, g: p.g, at: E.layout(P, d.scale)[k] })), d.scale, fs.readFileSync(path.join(__dirname, 'bambu-a1.json'), 'utf8').replace('"enable_support": "0"', '"enable_support": "1"'))).arrayBuffer()));
    }
    slow = Math.max(slow, Date.now() - t); if (bad.length) { fail++; console.log('FAIL', bad.join('; '), JSON.stringify(d).slice(0, 640)); }
  }
  console.log(job, N - fail, 'of', N, 'passed;', warned, 'were flagged and repaired; tightest gap', tight.toFixed(2), 'mm; slowest', slow, 'ms; total', Date.now() - t0, 'ms');
})();
