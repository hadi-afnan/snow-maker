// ---------- Shared geometry ----------
const TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function segDist(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}
function polyDist(p, x, y) { // signed distance to a polygon, negative inside
  let d = Infinity, s = 1;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
    const qx = wx - ex * t, qy = wy - ey * t; d = Math.min(d, qx * qx + qy * qy);
    const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
// Unit shapes, "up" is +x
const SHAPES = {
  diamond: [[1, 0], [0, .62], [-1, 0], [0, -.62]],
  star: Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .5 : 1, a = i * TAU / 10; return [r * Math.cos(a), r * Math.sin(a)]; }),
  heart: Array.from({ length: 28 }, (_, i) => { const t = i * TAU / 28; return [(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) / 15, Math.sin(t) ** 3 * 16 / 15]; }),
  hex: Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6), Math.sin(i * TAU / 6)])
};
function shapeDist(k, x, y, s) {
  if (k === 'ball') return Math.hypot(x, y) - s;
  return polyDist(SHAPES[k], x / s, y / s) * s;
}

// ---------- Snowflake ----------
const FLAKE0 = { arms: 6, R: 24, w: 3, T: 3, centre: 'hex', cr: 5, ring: true, ini: '', color: '#F4FAFF',
  parts: [{ k: 'branch', p: .6, len: 7, ang: 60, w: 2.4, tip: 'round' }] };
const plateR = f => f.centre === 'none' && !f.ini ? 0 : Math.max(f.cr, f.ini ? 5 + 2 * f.ini.length : 0);
function partDist(f, q, u, v) { // one piece on an arm; u along the arm, v >= 0 across it
  const b = q.p * f.R;
  if (q.k === 'branch') {
    const c = Math.cos(rad(q.ang)), s = Math.sin(rad(q.ang)), ex = b + q.len * c, ey = q.len * s;
    let d = segDist(u, v, b, 0, ex, ey) - q.w / 2;
    if (q.tip !== 'round') { const x = u - ex, y = v - ey; d = Math.min(d, shapeDist(q.tip, x * c + y * s, y * c - x * s, q.w * 1.15)); }
    return d;
  }
  if (q.k === 'web') { const a = TAU / f.arms; return segDist(u, v, b, 0, b * Math.cos(a), b * Math.sin(a)) - q.w / 2; }
  return shapeDist(q.k, u - b, v, q.s);
}
function armDist(f, u, v) {
  let d = segDist(u, v, 0, 0, f.R, 0) - f.w / 2;
  for (const q of f.parts) d = Math.min(d, partDist(f, q, u, v));
  return d;
}
function centreDist(f, x, y) {
  const r = plateR(f); if (!r) return Infinity;
  if (f.ini || f.centre === 'ball') return Math.hypot(x, y) - r;
  return shapeDist(f.centre, y, x, f.centre === 'star' ? r * 1.35 : r);
}
function flakeField(f) {
  const sec = TAU / f.arms;
  const base = (x, y) => {
    const r = Math.hypot(x, y); let a = Math.atan2(x, y); a = Math.abs(a - Math.round(a / sec) * sec);
    let d = centreDist(f, x, y);
    for (const t of [a, sec - a, sec + a, 2 * sec - a]) if (t < 1.9) d = Math.min(d, armDist(f, r * Math.cos(t), r * Math.sin(t)));
    return d;
  };
  if (!f.ring) return { fn: base, ring: null };
  let y = f.R; for (let t = f.R; t < f.R + 14; t += .1) if (base(0, t) < 0) y = t;
  const cy = y + 2.7;
  return { ring: cy, fn: (x, Y) => Math.max(Math.min(base(x, Y), Math.hypot(x, Y - cy) - 4.2, segDist(x, Y, 0, f.R, 0, cy) - 1.5), 2 - Math.hypot(x, Y - cy)) };
}
const flakeReach = f => { let m = f.R + f.w; for (const q of f.parts) m = Math.max(m, q.k === 'branch' ? Math.hypot(q.p * f.R + q.len * Math.cos(rad(q.ang)), q.len * Math.sin(rad(q.ang))) + q.w * 1.5 : q.p * f.R + (q.s || 0)); return Math.max(m, plateR(f) * 1.4) + 9; };

// Marching squares: closed outlines of fn < 0, solid on the left
function outline(fn, reach, h) {
  const n = Math.ceil(2 * reach / h) + 2, o = -reach - h * .37, V = new Float64Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) V[j * n + i] = fn(o + i * h, o + j * h) || 1e-9;
  const next = new Map(), pt = new Map();
  const cut = (i, j, vert) => {
    const k = (j * n + i) * 2 + vert; if (!pt.has(k)) {
      const a = V[j * n + i], b = V[vert ? (j + 1) * n + i : j * n + i + 1], t = clamp(a / (a - b), .001, .999);
      pt.set(k, [o + (i + (vert ? 0 : t)) * h, o + (j + (vert ? t : 0)) * h]);
    } return k;
  };
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = V[j * n + i], b = V[j * n + i + 1], c = V[(j + 1) * n + i + 1], d = V[(j + 1) * n + i];
    const m = (a < 0) | (b < 0) << 1 | (c < 0) << 2 | (d < 0) << 3; if (!m || m === 15) continue;
    const S = () => cut(i, j, 0), E = () => cut(i + 1, j, 1), N = () => cut(i, j + 1, 0), W = () => cut(i, j, 1), L = (p, q) => next.set(p, q);
    const mid = a + b + c + d < 0;
    switch (m) {
      case 1: L(S(), W()); break; case 2: L(E(), S()); break; case 3: L(E(), W()); break; case 4: L(N(), E()); break;
      case 5: if (mid) { L(S(), E()); L(N(), W()); } else { L(S(), W()); L(N(), E()); } break;
      case 6: L(N(), S()); break; case 7: L(N(), W()); break; case 8: L(W(), N()); break; case 9: L(S(), N()); break;
      case 10: if (mid) { L(W(), S()); L(E(), N()); } else { L(E(), S()); L(W(), N()); } break;
      case 11: L(E(), N()); break; case 12: L(W(), E()); break; case 13: L(S(), E()); break; case 14: L(W(), S()); break;
    }
  }
  const loops = [];
  while (next.size) {
    const s = next.keys().next().value, l = []; let k = s;
    do { l.push(pt.get(k)); const q = next.get(k); next.delete(k); k = q; } while (k !== s && k !== undefined);
    if (l.length > 2) loops.push(l);
  }
  return loops;
}
const area = l => { let a = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) a += l[j][0] * l[i][1] - l[i][0] * l[j][1]; return a / 2; };
function thin(l, e) { // drop points that sit on a straight line
  const keep = new Uint8Array(l.length); let far = 0, m = 0;
  l.forEach((p, i) => { const d = Math.hypot(p[0] - l[0][0], p[1] - l[0][1]); if (d > m) { m = d; far = i; } });
  const L = [...l, l[0]], st = [[0, far], [far, l.length]]; keep[0] = keep[far] = 1;
  while (st.length) {
    const [a, b] = st.pop(); let w = 0, k = -1;
    for (let i = a + 1; i < b; i++) { const d = segDist(L[i][0], L[i][1], L[a][0], L[a][1], L[b][0], L[b][1]); if (d > w) { w = d; k = i; } }
    if (w > e) { keep[k] = 1; st.push([a, k], [k, b]); }
  }
  return l.filter((_, i) => keep[i]);
}
const inLoop = (l, x, y) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
const rev = l => [...l].reverse();
function extrude(loops, top, T, lift) { // loops: the flake; top: raised initials on it
  const tri = [];
  const cap = (ls, z, up) => {
    const outs = ls.filter(l => area(l) > 0).map(l => ({ l, a: area(l), h: [] })).sort((p, q) => p.a - q.a);
    for (const h of ls) if (area(h) < 0) { const o = outs.find(q => q.a > -area(h) && inLoop(q.l, h[0][0], h[0][1])); if (o) o.h.push(h); }
    for (const o of outs) {
      const flat = [], hs = []; let n = 0; for (const l of [o.l, ...o.h]) { if (n) hs.push(n); for (const p of l) flat.push(p[0], p[1]); n += l.length; }
      const ix = earcut(flat, hs);
      const ps = []; let s = 0; // earcut winds every triangle the same way, so judge the winding once
      for (let i = 0; i < ix.length; i += 3) {
        const p = [0, 1, 2].map(k => [flat[ix[i + k] * 2], flat[ix[i + k] * 2 + 1], z]); ps.push(p);
        s += (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
      }
      for (const p of ps) tri.push(...((s > 0) === up ? p : [p[0], p[2], p[1]]));
    }
  };
  const wall = (ls, z0, z1) => { for (const l of ls) for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[j], b = l[i]; tri.push([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]); } };
  cap(loops, 0, false); wall(loops, 0, T); cap([...loops, ...top.map(rev)], T, true);
  if (top.length) { wall(top, T, T + lift); cap(top, T + lift, true); }
  return tri; // flat list of points, 3 per triangle
}
// letters(text, sizeMm, step) -> field(x,y), supplied by the page because it needs a canvas
function flakeOutline(f, h, letters) {
  const F = flakeField(f), loops = outline(F.fn, flakeReach(f), h); let top = [];
  if (f.ini && letters) { const r = plateR(f), L = letters(f.ini, r, h); top = outline((x, y) => Math.max(L(x, y), Math.hypot(x, y) - r + .5), r + 1, h).filter(l => Math.abs(area(l)) > .15); }
  return { loops: loops.filter(l => { const a = area(l); return a > .1 || a < -.6; }) /* pin-holes would clog */, top, near: F.fn };
}
function flakeMesh(f, letters, h = .15) {
  const o = flakeOutline(f, h, letters);
  return extrude(o.loops.map(l => thin(l, .012)), o.top.map(l => thin(l, .012)), f.T, .8);
}

// ---------- Snowman ----------
const MAN0 = { scale: .7, r: [17, 13, 10], hat: { k: 'none', h: 12, w: 1 }, nose: { k: 'carrot', len: 7 }, eyes: { s: 1.7, gap: 24 }, mouth: { k: 'none', w: 32 },
  arms: { k: 'none', len: 15, ang: 48 }, buttons: { k: 'none', n: 3, s: 1.8 }, scarf: { k: 'none', tail: 60 }, color: '#F4FAFF' };
const v3 = { len: Math.hypot, norm(a) { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] };
function manScene(m) { // front is -y, up is +z, millimetres before scaling
  const n = m.r.length, z = [m.r[0] * .7]; for (let i = 1; i < n; i++) z[i] = z[i - 1] + .72 * (m.r[i - 1] + m.r[i]);
  const P = [], hi = n - 1, mi = Math.max(0, n - 2), rh = m.r[hi], zh = z[hi], rm = m.r[mi], zm = z[mi];
  const surf = (i, az, el, k = 1) => { const a = rad(az), e = rad(el), r = m.r[i] * k; return [Math.sin(a) * Math.cos(e) * r, -Math.cos(a) * Math.cos(e) * r, z[i] + Math.sin(e) * r]; };
  const ball = (id, c, r) => P.push({ id, c, R: r, f: (x, y, Z) => Math.hypot(x - c[0], y - c[1], Z - c[2]) - r });
  const rod = (id, a, b, r1, r2 = r1) => {
    const d = b.map((q, i) => q - a[i]), l = v3.dot(d, d), c = a.map((q, i) => (q + b[i]) / 2), k = 1 / Math.sqrt(1 + (r1 - r2) ** 2 / l); // k keeps steep cones from overstating distance
    P.push({ id, c, R: Math.sqrt(l) / 2 + Math.max(r1, r2), f: (x, y, Z) => { const X = x - a[0], Y = y - a[1], W = Z - a[2], t = clamp((X * d[0] + Y * d[1] + W * d[2]) / l, 0, 1); return (Math.hypot(X - d[0] * t, Y - d[1] * t, W - d[2] * t) - r1 - (r2 - r1) * t) * k; } });
  };
  const turned = (id, prof0) => { const prof = prof0.map(p => p[0] ? p : [-6, p[1]]), zs = prof.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), rm = Math.max(...prof.map(p => p[0])); P.push({ id, c: [0, 0, (z0 + z1) / 2], R: Math.hypot(rm, (z1 - z0) / 2), f: (x, y, Z) => polyDist(prof, Math.hypot(x, y), Z) }); };
  const torus = (id, c, R, r) => P.push({ id, c, R: R + r, f: (x, y, Z) => Math.hypot(Math.hypot(x - c[0], y - c[1]) - R, Z - c[2]) - r });
  for (let i = 0; i < n; i++) ball('ball' + i, [0, 0, z[i]], m.r[i]);
  // face
  if (m.eyes.s) for (const s of [-1, 1]) ball('eyes', surf(hi, s * m.eyes.gap, 20), m.eyes.s);
  if (m.nose.k === 'carrot') { const a = surf(hi, 0, 0, .8), b = [0, -rh - m.nose.len, zh + m.nose.len * .3]; rod('nose', a, b, 2.5, .8); }
  if (m.nose.k === 'button') ball('nose', surf(hi, 0, 0, 1.02), 1.4 + m.nose.len * .16);
  const mouth = t => surf(hi, t * m.mouth.w, -34 + 16 * t * t);
  if (m.mouth.k === 'dots') for (const t of [-1, -.5, 0, .5, 1]) ball('mouth', mouth(t), 1.15);
  if (m.mouth.k === 'smile') for (let i = -4; i < 4; i++) rod('mouth', mouth(i / 4), mouth((i + 1) / 4), 1.05);
  // buttons
  if (m.buttons.k !== 'none') for (let i = 0; i < m.buttons.n; i++) {
    const [bi, el] = (n > 2 ? [[mi, 20], [mi, -8], [mi - 1, 38], [mi - 1, 14]] : [[0, 34], [0, 14], [0, -6], [0, -24]])[i], c = surf(bi, 0, el), s = m.buttons.s;
    if (m.buttons.k === 'ball') { ball('buttons', c, s); continue; }
    const N = v3.norm([c[0], c[1], c[2] - z[bi]]), U = v3.cross(N, [1, 0, 0]).map(q => -q), k = m.buttons.k, S = s * 1.45; if (U[2] < 0) U.forEach((q, j) => U[j] = -q);
    P.push({ id: 'buttons', c, R: S * 1.2 + 1.5, f: (x, y, Z) => { const w = [x - c[0], y - c[1], Z - c[2]]; return Math.max(shapeDist(k, v3.dot(w, U), w[0], S), Math.abs(v3.dot(w, N)) - 1.2); } });
  }
  // arms
  if (m.arms.k !== 'none') for (const s of [-1, 1]) {
    const c = Math.cos(rad(m.arms.ang)), q = Math.sin(rad(m.arms.ang)), at = (d, o = 0) => [s * (rm * .72 + d * c - o * q), 0, zm + rm * .35 + d * q + o * c], L = m.arms.len + rm * .25;
    if (m.arms.k === 'twig') { rod('arms', at(0), at(L), 1.9, 1.5); rod('arms', at(L * .62), at(L * .84, L * .24), 1.5, 1.4); }
    else { rod('arms', at(0), at(L), 2.6, 2.2); ball('mitten', at(L + 2), 3.6); rod('mitten', at(L + .5), at(L + 3.5, 4.6), 1.7); }
  }
  // scarf round the neck
  if (m.scarf.k === 'on') {
    const d = zh - zm, a = (d * d + rm * rm - rh * rh) / (2 * d), R = Math.sqrt(Math.max(1, rm * rm - a * a));
    torus('scarf', [0, 0, zm + a], R + 1, 2.7); let p = surf(mi, 24, 52);
    for (let i = 1; i <= 5; i++) { const e = surf(mi, 24 + i, 52 - m.scarf.tail * i / 5); rod('scarf', p, e, 2.3); p = e; }
  }
  // hats sit low and flare at 45 degrees, so they print without supports
  const H = m.hat.h, w = m.hat.w, z0 = zh + rh * .5, ri = rh * .8;
  if (m.hat.k === 'top') { const B = rh * 1.12 * Math.sqrt(w), t = z0 + B - ri, W = rh * .74 * w; turned('hat', [[0, z0], [ri, z0], [B, t], [B, t + 2], [W, t + 2], [W * 1.06, t + 2 + H], [0, t + 2 + H]]); turned('band', [[0, t + 1.6], [W + .9, t + 1.6], [W + .9, t + 4.6], [0, t + 4.6]]); }
  if (m.hat.k === 'beanie') { const q = rh * 1.08, top = z0 + Math.max(rh * .75, H * .9), pr = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pr.push([q * .9 * Math.cos(a), z0 + 1 + (top - z0) * Math.sin(a)]); } turned('hat', [[0, z0], ...pr.slice(0, 10), [0, pr[10][1]]]); torus('band', [0, 0, z0 + 1.2], rh * .86, 2.3); ball('band', [0, 0, top + 2.4], 2.4 + 1.4 * w); }
  if (m.hat.k === 'party') { const top = zh + rh * .95 + H * 1.3; rod('hat', [0, 0, zh + rh * .62], [0, 0, top], rh * .72 * w, 1.6); ball('band', [0, 0, top + 1.2], 2.6); }
  if (m.hat.k === 'crown') { const ro = rh * .86, h0 = z0 - .5, hh = 3 + H * .55; P.push({ id: 'hat', c: [0, 0, h0 + hh / 2], R: Math.hypot(ro + 1, hh), f: (x, y, Z) => { const r = Math.hypot(x, y), a = Math.atan2(x, -y) / TAU * 6, tri = 1 - 2 * Math.abs(a - Math.round(a)); return Math.max(Math.abs(r - ro + .6) - 1.3, h0 - Z, (Z - h0 - hh * (.45 + .55 * tri)) * .6); } }); for (let i = 0; i < 6; i++) ball('band', [Math.sin(i * TAU / 6) * (ro - .6), -Math.cos(i * TAU / 6) * (ro - .6), h0 + hh], 1.7); }
  const nb = n, K = 2.2;
  const eval_ = (x, y, Z) => { // returns distance, sets eval_.id
    let d = Infinity, best = Infinity;
    for (let i = 0; i < nb; i++) { const q = P[i].f(x, y, Z); if (q < best) { best = q; eval_.id = P[i].id; } const h = Math.max(K - Math.abs(d - q), 0) / K; d = d === Infinity ? q : Math.min(d, q) - h * h * K / 4; }
    for (let i = nb; i < P.length; i++) { const p = P[i]; if (Math.hypot(x - p.c[0], y - p.c[1], Z - p.c[2]) - p.R >= d) continue; const q = p.f(x, y, Z); if (q < d) { d = q; eval_.id = p.id; } }
    if (-Z > d) return -Z; return d;
  };
  let X = 0, top = 0, Y = 0; for (const p of P) { X = Math.max(X, Math.abs(p.c[0]) + p.R); Y = Math.max(Y, Math.abs(p.c[1]) + p.R); top = Math.max(top, p.c[2] + p.R); }
  return { fn: eval_, box: [X + 1, Y + 1, top + 1], z, hi, mi, rh, zh, rm, zm };
}
// Marching tetrahedra: always closed. Skips empty blocks.
const TETS = [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]];
function solidMesh(S, h) {
  const [X, Y, Zt] = S.box, B = 8, nx = Math.ceil((2 * X / h + 1) / B) * B + 1, ny = Math.ceil((2 * Y / h + 1) / B) * B + 1, nz = Math.ceil((Zt / h + 2) / B) * B + 1;
  const ox = -X - h * .3, oy = -Y - h * .3, oz = -h * 1.4, V = new Float32Array(nx * ny * nz).fill(NaN), fn = S.fn, sx = nx, sz = nx * ny;
  const val = k => { let v = V[k]; if (v !== v) { const z = Math.floor(k / sz), r = k - z * sz, y = Math.floor(r / sx); v = fn(ox + (r - y * sx) * h, oy + y * h, oz + z * h); if (Math.abs(v) < 1e-5) v = 1e-5; V[k] = v; } return v; };
  const pos = [], idx = [], map = new Map(), off = [0, 1, sx, sx + 1, sz, sz + 1, sz + sx, sz + sx + 1];
  const vert = (a, b) => { // lattice points a < b
    const key = a * 8 + off.indexOf(b - a); let i = map.get(key); if (i !== undefined) return i;
    const va = V[a], vb = V[b], t = clamp(va / (va - vb), .01, .99), co = k => { const z = Math.floor(k / sz), r = k - z * sz, y = Math.floor(r / sx); return [ox + (r - y * sx) * h, oy + y * h, oz + z * h]; }, p = co(a), q = co(b);
    i = pos.length / 3; pos.push(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t); map.set(key, i); return i;
  };
  const face = (a, b, c, ins) => { // wind so the normal points away from the inside lattice point
    const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A = P(a), Bq = P(b), C = P(c), N = v3.cross([Bq[0] - A[0], Bq[1] - A[1], Bq[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]);
    const z = Math.floor(ins / sz), r = ins - z * sz, y = Math.floor(r / sx), D = [A[0] - ox - (r - y * sx) * h, A[1] - oy - y * h, A[2] - oz - z * h];
    v3.dot(N, D) >= 0 ? idx.push(a, b, c) : idx.push(a, c, b);
  };
  const half = h * B * .5, skip = half * 1.7321 * 1.25;
  for (let K = 0; K < nz - 1; K += B) for (let J = 0; J < ny - 1; J += B) for (let I = 0; I < nx - 1; I += B) {
    if (Math.abs(fn(ox + I * h + half, oy + J * h + half, oz + K * h + half)) > skip) continue;
    for (let k = K; k < K + B; k++) for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) {
      const o = k * sz + j * sx + i; let m = 0; for (let c = 0; c < 8; c++) if (val(o + off[c]) < 0) m |= 1 << c; if (!m || m === 255) continue;
      for (const t of TETS) {
        const q = t.map(c => o + off[c]), a = q.filter(k => V[k] < 0), b = q.filter(k => V[k] >= 0), e = (p, r) => p < r ? vert(p, r) : vert(r, p);
        if (a.length === 1) face(e(a[0], b[0]), e(a[0], b[1]), e(a[0], b[2]), a[0]);
        else if (a.length === 3) face(e(a[0], b[0]), e(a[1], b[0]), e(a[2], b[0]), a[0]);
        else if (a.length === 2) { const A = e(a[0], b[0]), Bq = e(a[0], b[1]), C = e(a[1], b[1]), D = e(a[1], b[0]); face(A, Bq, C, a[0]); face(A, C, D, a[0]); }
      }
    }
  }
  for (let i = 2; i < pos.length; i += 3) if (Math.abs(pos[i]) < h * .02) pos[i] = 0;
  // drop sealed specks: anything under 1% of the surface is a bubble between touching parts
  const par = new Int32Array(pos.length / 3).map((_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, cnt = new Map();
  for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]); par[find(idx[i + 1])] = a; par[find(idx[i + 2])] = find(a); }
  for (let i = 0; i < idx.length; i += 3) { const a = find(idx[i]); cnt.set(a, (cnt.get(a) || 0) + 1); }
  if (cnt.size > 1) { const keep = []; for (let i = 0; i < idx.length; i += 3) if (cnt.get(find(idx[i])) * 300 > idx.length) keep.push(idx[i], idx[i + 1], idx[i + 2]); return { pos, idx: keep }; }
  return { pos, idx };
}
function meshFacts(tri) { // tri: flat points; volume, area, bounds
  let v = 0, a = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < tri.length; i += 3) {
    const [p, q, r] = [tri[i], tri[i + 1], tri[i + 2]]; v += v3.dot(p, v3.cross(q, r)) / 6;
    a += Math.hypot(...v3.cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]])) / 2;
    for (const w of [p, q, r]) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], w[k]); hi[k] = Math.max(hi[k], w[k]); }
  }
  return { v, a, lo, hi };
}
const triList = (g, s = 1) => g.idx.map(i => [g.pos[i * 3] * s, g.pos[i * 3 + 1] * s, g.pos[i * 3 + 2] * s]);
function manMesh(m, h = .5) { return triList(solidMesh(manScene(m), h / m.scale), m.scale); }
// Undersides flatter than 40 degrees that hang in the air, in printed mm2 for each piece
function droop(S, g, s) {
  const out = {};
  for (let i = 0; i < g.idx.length; i += 3) {
    const p = [0, 1, 2].map(k => { const j = g.idx[i + k] * 3; return [g.pos[j], g.pos[j + 1], g.pos[j + 2]]; }), n = v3.cross([p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]]), l = Math.hypot(...n);
    if (l && n[2] / l < -.77 && p[0][2] > .5) { S.fn(...p[0]); const id = S.fn.id; out[id] = (out[id] || 0) + l / 2 * s * s; }
  }
  return out;
}
function stl(tri, name) {
  const n = tri.length / 3, b = new ArrayBuffer(84 + n * 50), d = new DataView(b);
  for (let i = 0; i < Math.min(79, name.length); i++) d.setUint8(i, name.charCodeAt(i) & 127); d.setUint32(80, n, true);
  for (let i = 0, o = 84; i < n; i++, o += 50) {
    const p = tri[i * 3], q = tri[i * 3 + 1], r = tri[i * 3 + 2], N = v3.norm(v3.cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]));
    [N, p, q, r].forEach((w, k) => w.forEach((x, c) => d.setFloat32(o + k * 12 + c * 4, x, true)));
  }
  return b;
}
