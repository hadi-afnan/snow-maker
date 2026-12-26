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
const MAN0 = { scale: .7, r: [17, 13, 10], hat: { k: 'top', h: 12, w: 1 }, nose: { k: 'carrot', len: 9 }, eyes: { s: 1.7, gap: 24 }, mouth: { k: 'none', w: 32 },
  arms: { k: 'twig', len: 15, ang: 36 }, buttons: { k: 'none', n: 3, s: 1.8 }, scarf: { k: 'none', tail: 60 }, color: '#F4FAFF' };
const v3 = { len: Math.hypot, norm(a) { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] };
// The snowman prints as a body plus push-in pieces that lie on a flat side, so nothing hangs in the air.
// Each piece is modelled in its own frame, resting on z = 0; `at` places that frame on the finished snowman.
const FLAT = .7; // how far below its axis a round stick is cut
// The same on every snowman whatever its size, in printed mm, so any hat, nose or arm fits any body. To change the fit for everyone, change gap.
const FITTING = { gap: .15, stick: 1.8, deep: 4.5, post: 2.5, tall: 3.5, tilt: 12, face: 2.7, brim: 12 }; // nose and arm radius and depth; hat post radius and height; nose tilt; space kept clear round the nose; hat brim the arms keep clear of
const ARM_SHAPES = (() => { // balls that stand in for the longest, shortest and widest arms anyone can make: [out from the body, up, radius] in mm
  const out = []; for (const s of [.6, .85, 1.1]) for (const l of [11, 18, 26]) { const L = Math.max(l * s, 9); for (let d = 4; d <= L; d += 3) out.push([d, 0, 1.8]); const a = Math.max(L * .5, 6.5); out.push([a + L * .28, L * .22 + 2 * s, 1.6], [a + L * .14, L * .11 + s, 1.6]); const b = Math.max(3.6 * s, 2.5); out.push([L + 2 * s, 0, b], [L + 3.5 * s, b + 1.6 * s, 1.4]); } return out;
})();
const along = (at, p) => [0, 1, 2].map(i => at.o[i] + p[0] * at.u[i] + p[1] * at.v[i] + p[2] * at.w[i]);
function primitives(P) {
  const add = (id, c, R, f) => P.push({ id, c, R, f });
  return {
    add,
    ball: (id, c, r) => add(id, c, r, (x, y, Z) => Math.hypot(x - c[0], y - c[1], Z - c[2]) - r),
    rod(id, a, b, r1, r2 = r1) {
      const d = b.map((q, i) => q - a[i]), l = v3.dot(d, d), c = a.map((q, i) => (q + b[i]) / 2), k = 1 / Math.sqrt(1 + (r1 - r2) ** 2 / l); // k keeps steep cones from overstating distance
      add(id, c, Math.sqrt(l) / 2 + Math.max(r1, r2), (x, y, Z) => { const X = x - a[0], Y = y - a[1], W = Z - a[2], t = clamp((X * d[0] + Y * d[1] + W * d[2]) / l, 0, 1); return (Math.hypot(X - d[0] * t, Y - d[1] * t, W - d[2] * t) - r1 - (r2 - r1) * t) * k; });
    },
    turned(id, prof0) { const prof = prof0.map(p => p[0] ? p : [-6, p[1]]), zs = prof.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), rm = Math.max(...prof.map(p => p[0])); add(id, [0, 0, (z0 + z1) / 2], Math.hypot(rm, (z1 - z0) / 2), (x, y, Z) => polyDist(prof, Math.hypot(x, y), Z)); },
    torus: (id, c, R, r) => add(id, c, R + r, (x, y, Z) => Math.hypot(Math.hypot(x - c[0], y - c[1]) - R, Z - c[2]) - r)
  };
}
function union(P, nb = 0) { // the first nb shapes melt together; returns distance, sets eval_.id
  const K = 2.2, eval_ = (x, y, Z) => {
    let d = Infinity, best = Infinity;
    for (let i = 0; i < nb; i++) { const q = P[i].f(x, y, Z); if (q < best) { best = q; eval_.id = P[i].id; } const h = Math.max(K - Math.abs(d - q), 0) / K; d = d === Infinity ? q : Math.min(d, q) - h * h * K / 4; }
    for (let i = nb; i < P.length; i++) { const p = P[i]; if (Math.hypot(x - p.c[0], y - p.c[1], Z - p.c[2]) - p.R >= d) continue; const q = p.f(x, y, Z); if (q < d) { d = q; eval_.id = p.id; } }
    return d === Infinity ? 99 : Math.max(d, -Z);
  };
  return eval_;
}
function bounds(P, pad = 1) { const lo = [1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of P) for (let k = 0; k < 3; k++) { if (k < 2) lo[k] = Math.min(lo[k], p.c[k] - p.R - pad); hi[k] = Math.max(hi[k], p.c[k] + p.R + pad); } return { lo, hi }; }
function manScene(m) { // front is -y, up is +z, millimetres before scaling
  const n = m.r.length, z = [m.r[0] * .7]; for (let i = 1; i < n; i++) z[i] = z[i - 1] + .72 * (m.r[i - 1] + m.r[i]);
  const P = [], { add, ball, rod, torus } = primitives(P), s = m.scale, F = FITTING, gap = F.gap / s;
  const hi = n - 1, mi = Math.max(0, n - 2), rh = m.r[hi], zh = z[hi], rm = m.r[mi], zm = z[mi];
  const surf = (i, az, el, k = 1) => { const a = rad(az), e = rad(el), r = m.r[i] * k; return [Math.sin(a) * Math.cos(e) * r, -Math.cos(a) * Math.cos(e) * r, z[i] + Math.sin(e) * r]; };
  for (let i = 0; i < n; i++) ball('ball' + i, [0, 0, z[i]], m.r[i]);
  // face: eyes and mouth move aside so that anyone's nose has room
  const offNose = (az, el, k) => { const p = surf(hi, az, el, k), a = rad(F.tilt), q = [p[0], p[1] + rh, p[2] - zh], u = [0, -Math.cos(a), Math.sin(a)], t = v3.dot(q, u); return Math.sqrt(Math.max(0, v3.dot(q, q) - t * t)); };
  if (m.eyes.s) for (const s of [-1, 1]) { const e = Math.min(2.6, m.eyes.s), k = 1 - e * .35 / rh; let az = m.eyes.gap; while (az < 60 && offNose(az, 20, k) < F.face / m.scale + e) az++; ball('eyes', surf(hi, s * az, 20, k), e); }
  const mouth = t => { const k = 1 - .5 / rh; let el = -34 + 16 * t * t; while (el > -60 && offNose(t * m.mouth.w, el, k) < F.face / s + 1.15) el--; return surf(hi, t * m.mouth.w, el, k); }; // set in a little, so its underside prints cleanly
  if (m.mouth.k === 'dots') for (const t of [-1, -.5, 0, .5, 1]) ball('mouth', mouth(t), 1.15);
  if (m.mouth.k === 'smile') for (let i = -4; i < 4; i++) rod('mouth', mouth(i / 4), mouth((i + 1) / 4), 1.05);
  // buttons
  if (m.buttons.k !== 'none') for (let i = 0; i < m.buttons.n; i++) {
    const [bi, el] = (n > 2 ? [[mi, 20], [mi, -8], [mi - 1, 38], [mi - 1, 14]] : [[0, 34], [0, 14], [0, -6], [0, -24]])[i], s = Math.min(2.6, m.buttons.s), c = surf(bi, 0, el, m.buttons.k === 'ball' ? 1 - s * .35 / m.r[bi] : 1);
    if (m.buttons.k === 'ball') { ball('buttons', c, s); continue; }
    const N = v3.norm([c[0], c[1], c[2] - z[bi]]), U = v3.cross(N, [1, 0, 0]).map(q => -q), k = m.buttons.k, S = s * 1.45; if (U[2] < 0) U.forEach((q, j) => U[j] = -q);
    add('buttons', c, S * 1.2 + 1.5, (x, y, Z) => { const w = [x - c[0], y - c[1], Z - c[2]]; const q = v3.dot(w, N); return Math.max((shapeDist(k, v3.dot(w, U), w[0], S) + q - .5) * .7, Math.abs(q) - 1.2); }); // sides slope at 45 degrees
  }
  // scarf round the neck
  if (m.scarf.k === 'on') {
    const d = zh - zm, a = (d * d + rm * rm - rh * rh) / (2 * d), R = Math.sqrt(Math.max(1, rm * rm - a * a));
    torus('scarf', [0, 0, zm + a - .7], R + 1, 2.6); const drop = Math.min(m.scarf.tail, 80), set = 1 - 1 / rm; let p = surf(mi, 24, 52, set);
    for (let i = 1; i <= 5; i++) { const e = surf(mi, 24 + i, 52 - drop * i / 5, set); rod('scarf', p, e, 2.3); p = e; }
  }

  const parts = [], holes = [];
  const piece = (name, at, build, cut) => { const L = []; build(primitives(L)); parts.push({ name, at, L, cut, ...bounds(L) }); return L; };
  const socket = (at, r) => { // a D-shaped hole, so the stick only fits the right way round
    const a = along(at, [0, 0, r * FLAT]), d = at.u, back = .4 / s, R = r + gap;
    holes.push((x, y, Z) => { const w = [x - a[0], y - a[1], Z - a[2]], t = v3.dot(w, d); return Math.max(Math.sqrt(Math.max(0, v3.dot(w, w) - t * t)) - R, -t - back, -v3.dot(w, at.w) - r * FLAT - gap); });
  };
  const stick = (T, id, a, b, r1, r2 = r1) => T.rod(id, [...a, r1 * FLAT], [...b, r2 * FLAT], r1, r2), slim = .1 / s; // the pushed-in end is a touch slimmer
  // hat: flat underneath, held by a post on the head
  const H = m.hat.h, w = m.hat.w, z0 = zh + rh * .5; let post = null;
  {
    const at = { o: [0, 0, z0], u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1] }, W = Math.max(rh * .74 * w, 4.2 / s), tall = { top: Math.max(2 + H, 5.6 / s), beanie: Math.max(rh * .75, H * .9, 7 / s), party: Math.max(rh * .45 + H * 1.3, 11 / s), crown: Math.max(3 + H * .55, 5 / s) }[m.hat.k]; // never so small that the hole breaks through
    const r = F.post / s, h = F.tall / s, ch = .5 / s; post = { r, h };
    piece('hat', at, T => {
      if (m.hat.k === 'top') { const B = Math.max(rh * 1.12 * Math.sqrt(w), W * 1.06 + 1); T.turned('hat', [[0, 0], [B, 0], [B, 2], [W, 2], [W * 1.06, tall], [0, tall]]); T.turned('band', [[0, 1.6], [W + .9, 1.6], [W + .9, Math.min(4.6, tall - 1)], [0, Math.min(4.6, tall - 1)]]); }
      if (m.hat.k === 'beanie') { const q = Math.max(rh * 1.08, 5.8 / s), pr = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pr.push([q * .9 * Math.cos(a), 1 + (tall - 1) * Math.sin(a)]); } T.turned('hat', [[0, 0], [q * .9, 0], ...pr.slice(0, 10), [0, tall]]); T.torus('band', [0, 0, 1.4], q * .8, 2.3); T.ball('band', [0, 0, tall + 1.2 + w], 2.4 + 1.2 * w); }
      if (m.hat.k === 'party') { T.turned('hat', [[0, 0], [Math.max(rh * .82 * w, 5.6 / s), 0], [1.6, tall], [0, tall]]); T.ball('band', [0, 0, tall + .8], 2.6); }
      if (m.hat.k === 'crown') {
        const ro = Math.max(rh * .86, 4.8 / s), hh = tall; T.turned('hat', [[0, 0], [ro - .6, 0], [ro - .6, hh * .45], [0, hh * .45]]);
        T.add('hat', [0, 0, hh / 2], Math.hypot(ro + 1, hh), (x, y, Z) => { const r = Math.hypot(x, y), a = Math.atan2(x, -y) / TAU * 6, tri = 1 - 2 * Math.abs(a - Math.round(a)); return Math.max(Math.abs(r - ro + .6) - 1.3, -Z, (Z - hh * (.45 + .55 * tri)) * .6); });
        for (let i = 0; i < 6; i++) T.ball('band', [Math.sin(i * TAU / 6) * (ro - .6), -Math.cos(i * TAU / 6) * (ro - .6), hh], 1.7);
      }
    }, (x, y, Z) => Math.max((Math.hypot(x, y) - r - gap - Math.max(0, ch - Math.max(0, Z)) + Math.max(0, Z - h - .2 / s)) * .7, m.hat.k === 'crown' ? -9 : Z - tall + 1.2 / s)); // the hole: wider at the rim, with a sloping roof
  }
  // nose
  {
    const deep = F.deep / s, r = F.stick / s, t = rad(F.tilt), wide = (F.face - .15) / s, u = [0, -Math.cos(t), Math.sin(t)], w = [0, Math.sin(t), Math.cos(t)], e = [0, -rh, zh], o = [0, 1, 2].map(i => e[i] - deep * u[i] - r * FLAT * w[i]), at = { o, u, v: [1, 0, 0], w };
    piece('nose', at, T => {
      stick(T, 'nose', [r, 0], [deep, 0], r - slim, r);
      const b = clamp(m.nose.k === 'carrot' ? 2.7 : 2.3 + m.nose.len * .1, r, wide), flare = deep + .5 / s, full = deep + b * 1.05 + gap; // widest only where it is clear of the face
      stick(T, 'nose', [deep, 0], [flare, 0], r);
      if (m.nose.k === 'carrot') { stick(T, 'nose', [flare, 0], [full, 0], r, b); stick(T, 'nose', [full, 0], [Math.max(deep + m.nose.len, full + 5 / s), 0], b, .9); } else { stick(T, 'nose', [flare, 0], [full, 0], r); T.ball('nose', [full, 0, b * FLAT], b); }
    }); socket(at, r);
  }
  // arms: they swing down if the head or hat is in the way
  {
    const twig = m.arms.k !== 'mitten', r = F.stick / s, deep = F.deep / s, L = Math.max(11, m.arms.len, 9 / s), end = clamp(1.5, 1.25 / s, r), fork = deep + Math.max(L * .5, 6.5 / s);
    const build = k => T => { // k mirrors the left arm so its flat side also faces back
      stick(T, 'arms', [r, 0], [deep, 0], r - slim, r); stick(T, 'arms', [deep, 0], [deep + L, 0], r, twig ? end : r * .9);
      if (twig) stick(T, 'arms', [fork, 0], [fork + L * .28, k * (L * .22 + 2)], end, end); else { const b = Math.max(3.6, 2.5 / s), q = Math.min(r * .75, b * .6); T.ball('mitten', [deep + L + 2, 0, b * FLAT], b); stick(T, 'mitten', [deep + L, 0], [deep + L + 3.5, k * (b + 1.6)], q, q); }
    };
    const pose = (a, k) => { const c = Math.cos(rad(a)), q = Math.sin(rad(a)), e = rad(Math.min(40, a * .55)), u = [k * c, 0, q], w = [0, -1, 0], p = [k * rm * Math.cos(e), 0, zm + rm * Math.sin(e)]; return { u, v: v3.cross(w, u), w, o: [0, 1, 2].map(i => p[i] - deep * u[i] - r * FLAT * w[i]) }; };
    const hat = union(parts[0].L), brim = F.brim / s, own = []; for (let i = 0; i <= 12; i++) own.push([r + (L + 2 - r) * i / 12, 0, twig ? r : i > 10 ? 3.6 : r]); let ang = m.arms.ang;
    const clear = a => { const at = pose(a, 1); return [...own, ...ARM_SHAPES.map(q => q.map(x => x / s))].every(([d, o, R]) => { const p = along(at, [deep + d, o, r * FLAT]), out = Math.hypot(p[0], p[1]), h = p[2] - z0; R += .6 / s; return Math.hypot(out, p[2] - zh) > rh + R && Math.hypot(Math.max(0, out - brim), h) > R && hat(p[0], p[1], h) > R; }); };
    while (ang > 0 && !clear(ang)) ang = Math.max(0, ang - 3);
    for (const k of [-1, 1]) { const at = pose(ang, k); piece(k < 0 ? 'left arm' : 'right arm', at, build(k)); socket(at, r); } // seen from behind the snowman, k < 0 is its left in our view
  }

  // finished snowman, for the screen
  const all = P.slice(); for (const q of parts) { const { o, u, v, w } = q.at; for (const p of q.L) all.push({ id: p.id, c: along(q.at, p.c), R: p.R, f: (x, y, Z) => { const a = x - o[0], b = y - o[1], c = Z - o[2], W = a * w[0] + b * w[1] + c * w[2]; return Math.max(p.f(a * u[0] + b * u[1] + c * u[2], a * v[0] + b * v[1] + c * v[2], W), -W); } }); }
  const whole = union(all, n), solid = union(P, n);
  // the printed body: head cut flat for a hat, holes for the sticks, a post for the hat
  const body = (x, y, Z) => {
    let d = solid(x, y, Z), id = solid.id; if (post && Z - z0 > d) { d = Z - z0; id = 'ball' + hi; }
    for (const h of holes) { const q = -h(x, y, Z); if (q > d) { d = q; id = 'socket'; } }
    if (post) { const q = Math.max((Math.hypot(x, y) - post.r + Math.max(0, Z - z0 - post.h + .5 / s)) * .7, Z - z0 - post.h, z0 - 2 - Z); if (q < d) { d = q; id = 'ball' + hi; } }
    body.id = id; return d;
  };
  for (const q of parts) { const f = union(q.L), cut = q.cut; q.fn = cut ? (x, y, Z) => { const d = f(x, y, Z), c = -cut(x, y, Z); q.fn.id = c > d ? 'socket' : f.id; return Math.max(d, c); } : f; }
  parts.unshift({ name: 'body', at: { o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1] }, fn: body, ...bounds(P) });
  return { fn: whole, ...bounds(all), parts, z, rh, zh, rm, zm };
}
// Marching tetrahedra: always closed. Skips empty blocks.
const TETS = [[0, 1, 3, 7], [0, 1, 5, 7], [0, 2, 3, 7], [0, 2, 6, 7], [0, 4, 5, 7], [0, 4, 6, 7]];
function solidMesh(S, h) {
  const [X, Y] = S.lo, B = 8, nx = Math.ceil(((S.hi[0] - X) / h + 1) / B) * B + 1, ny = Math.ceil(((S.hi[1] - Y) / h + 1) / B) * B + 1, nz = Math.ceil((S.hi[2] / h + 2) / B) * B + 1;
  const ox = X - h * .3, oy = Y - h * .3, oz = -h * 1.4, V = new Float32Array(nx * ny * nz).fill(NaN), fn = S.fn, sx = nx, sz = nx * ny;
  const val = k => { let v = V[k]; if (v !== v) { const z = Math.floor(k / sz), r = k - z * sz, y = Math.floor(r / sx); v = fn(ox + (r - y * sx) * h, oy + y * h, oz + z * h); if (Math.abs(v) < 1e-5) v = 1e-5; V[k] = v; } return v; };
  const pos = [], idx = [], map = new Int32Array(nx * ny * nz * 8), off = [0, 1, sx, sx + 1, sz, sz + 1, sz + sx, sz + sx + 1];
  const vert = (a, b) => { // lattice points a < b
    const key = a * 8 + off.indexOf(b - a); let i = map[key]; if (i) return i - 1;
    const va = V[a], vb = V[b], t = clamp(va / (va - vb), .01, .99), co = k => { const z = Math.floor(k / sz), r = k - z * sz, y = Math.floor(r / sx); return [ox + (r - y * sx) * h, oy + y * h, oz + z * h]; }, p = co(a), q = co(b);
    i = pos.length / 3; pos.push(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t); map[key] = i + 1; return i;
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
  for (let i = 2; i < pos.length; i += 3) if (Math.abs(pos[i]) < h * .08) pos[i] = 0;
  // drop sealed specks: anything under 1% of the surface is a bubble between touching parts
  const par = Int32Array.from({ length: pos.length / 3 }, (_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, cnt = new Map();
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
// Every printed piece as { name, at, g }, resting on the bed, in units before scaling
const manPieces = (m, h = .42, S = manScene(m)) => S.parts.map(p => ({ name: p.name, at: p.at, fn: p.fn, g: solidMesh(p, (p.name === 'body' ? h * 1.15 : h) / m.scale) }));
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

// Welded copy of a triangle list
function weld(tri) { const pos = [], idx = [], M = new Map(); for (const p of tri) { const k = p.map(x => Math.round(x * 1e4)).join(); let i = M.get(k); if (i === undefined) { i = pos.length / 3; M.set(k, i); pos.push(...p); } idx.push(i); } return { pos, idx }; }
function openEdges(g) { // 0 means the surface is closed: every edge is used once in each direction
  const n = g.pos.length / 3, F = new Float64Array(g.idx.length), B = new Float64Array(g.idx.length); let f = 0, b = 0;
  for (let i = 0; i < g.idx.length; i += 3) for (let k = 0; k < 3; k++) { const p = g.idx[i + k], q = g.idx[i + (k + 1) % 3]; if (p < q) F[f++] = p * n + q; else B[b++] = q * n + p; }
  const x = F.subarray(0, f).sort(), y = B.subarray(0, b).sort(); let bad = Math.abs(f - b); for (let i = 0; i < Math.min(f, b); i++) if (x[i] !== y[i]) bad++; return bad;
}
// Print check: measures the real pieces. Each result is { ok, name, text, fix }
function manCheck(m, S, pieces) {
  const s = m.scale, n = m.r.length, body = pieces[0], o = droop({ fn: body.fn }, body.g, s), balls = m.r.map((_, i) => o['ball' + i] || 0), facts = meshFacts(triList(body.g, s)), out = [];
  const hang = balls.reduce((a, b) => a + b, 0) + (o.scarf || 0); let worst = 0; balls.forEach((b, i) => { if (b > balls[worst]) worst = i; });
  out.push({ ok: hang < 30, name: 'No supports', text: hang < 30 ? 'Every piece sits flat, so nothing hangs in the air.' : 'A big snowball hangs over a small one.', fix() { for (let i = 1; i < n; i++) m.r[i] = Math.min(m.r[i], m.r[i - 1] * .92); } });
  let mz = 0, vol = 0; m.r.forEach((q, i) => { mz += q ** 3 * S.z[i]; vol += q ** 3; }); const lean = m.r[0] * .714 / (mz / vol); // width of the foot against the height of the balance point
  out.push({ ok: lean > .32, name: 'Stands up', text: lean > .32 ? 'Its foot is wide enough for its height.' : 'It is top-heavy. It could fall over.', fix() { m.r[0] = Math.max(m.r[0], 12); for (let i = 1; i < n; i++) m.r[i] = Math.min(m.r[i], m.r[i - 1] * .9); } });
  const need = 5.6, small = S.rh * s < need || S.rm * s < need;
  if (pieces.length > 1) out.push({ ok: !small, name: 'Pieces fit', text: small ? 'A snowball is too small for the holes.' : 'Standard holes, so you can swap pieces with a friend.', fix() { const k = need / s + .2; m.r[n - 1] = Math.max(m.r[n - 1], k); m.r[Math.max(0, n - 2)] = Math.max(m.r[Math.max(0, n - 2)], k); } });
  const holes = pieces.reduce((a, p) => a + openEdges(p.g), 0); out.push({ ok: !holes, name: 'Solid', text: holes ? 'There is a gap in the surface. Change a slider a little.' : 'No gaps in the surface.', fix() { } });
  return out;
}
// Bed layout in printed mm: body at the back, small pieces in front of it. Gives each piece's x, y shift.
function layout(pieces, s) {
  const B = pieces.map(p => { const lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (let i = 0; i < p.g.pos.length; i += 3) for (let k = 0; k < 2; k++) { const v = p.g.pos[i + k] * s; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } return { lo, hi, w: hi[0] - lo[0], d: hi[1] - lo[1] }; }), gap = 5, at = B.map(() => [0, 0]);
  const put = (i, x, y) => { at[i] = [x - B[i].lo[0], y - B[i].hi[1]]; }, hat = pieces.findIndex(p => p.name === 'hat'), rest = pieces.map((_, i) => i).filter(i => i && i !== hat);
  const wr = Math.max(0, ...rest.map(i => B[i].w)), W = (hat > 0 ? B[hat].w + (wr ? gap : 0) : 0) + wr; let x = -W / 2, front = 0;
  if (hat > 0) { put(hat, x, 0); x += B[hat].w + gap; front = B[hat].d; }
  let y = 0; for (const i of rest) { put(i, x, y); y -= B[i].d + gap; } front = Math.max(front, -y - (rest.length ? gap : 0));
  const deep = B[0].d + (front ? gap : 0) + front; put(0, -B[0].w / 2, deep / 2); for (let i = 1; i < at.length; i++) at[i][1] += front - deep / 2; return at;
}
// ---------- 3MF project for Bambu Studio ----------
const CRC = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ i >>> 1 : i >>> 1; return i; });
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
async function squash(b) { if (typeof CompressionStream === 'undefined') return null; try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; } }
async function zip(files) { // [{ name, data: text or bytes }]
  const out = [], dir = [], enc = new TextEncoder(); let at = 0, size = 0;
  for (const f of files) {
    const raw = typeof f.data === 'string' ? enc.encode(f.data) : f.data, z = await squash(raw), body = z && z.length < raw.length ? z : raw, name = enc.encode(f.name);
    const head = (sig, extra) => { const d = new DataView(new ArrayBuffer(extra ? 46 : 30)); let o = 0; const u4 = v => { d.setUint32(o, v, true); o += 4; }, u2 = v => { d.setUint16(o, v, true); o += 2; }; u4(sig); if (extra) u2(20); u2(20); u2(2048); u2(body === z ? 8 : 0); u2(0); u2(0x5C21); u4(crc32(raw)); u4(body.length); u4(raw.length); u2(name.length); u2(0); if (extra) { u2(0); u2(0); u2(0); u4(0); u4(at); } return new Uint8Array(d.buffer); };
    const h = head(0x04034b50); dir.push(head(0x02014b50, true), name); size += 46 + name.length; out.push(h, name, body); at += h.length + name.length + body.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...out, ...dir, new Uint8Array(e.buffer)], { type: 'model/3mf' });
}
const xml = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// parts: [{ name, g: { pos, idx }, at: [x, y] }] around the middle of the bed; settings: Bambu project settings as text
function threeMF(title, parts, s, settings, png) {
  const f3 = x => +x.toFixed(4), N = '\n', bed = 128, obj = parts.map((p, i) => {
    if (p.mesh) return `<object id="${i + 1}" name="${xml(p.name)}" type="model">${p.mesh}</object>`; // already written out
    const v = [], t = []; for (let k = 0; k < p.g.pos.length; k += 3) v.push(`<vertex x="${f3(p.g.pos[k] * s)}" y="${f3(p.g.pos[k + 1] * s)}" z="${f3(p.g.pos[k + 2] * s)}"/>`); for (let k = 0; k < p.g.idx.length; k += 3) t.push(`<triangle v1="${p.g.idx[k]}" v2="${p.g.idx[k + 1]}" v3="${p.g.idx[k + 2]}"/>`);
    return `<object id="${i + 1}" name="${xml(p.name)}" type="model"><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`;
  });
  const R = 'http://schemas.openxmlformats.org/package/2006/', H = '<?xml version="1.0" encoding="UTF-8"?>' + N, wrap = parts.map((p, i) => `<object id="${i + 1001}" type="model"><components><component objectid="${i + 1}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/></components></object>`);
  const files = [
    { name: '[Content_Types].xml', data: `${H}<Types xmlns="${R}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="png" ContentType="image/png"/></Types>` },
    { name: '_rels/.rels', data: `${H}<Relationships xmlns="${R}relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>${png ? `<Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="${R}relationships/metadata/thumbnail"/>` : ''}</Relationships>` },
    { name: '3D/3dmodel.model', data: `${H}<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021"><metadata name="Application">BambuStudio-02.08.02.61</metadata><metadata name="BambuStudio:3mfVersion">1</metadata><metadata name="Title">${xml(title)}</metadata><metadata name="Description">Standard fit 1</metadata><resources>${obj.join(N)}${wrap.join('')}</resources><build>${parts.map((p, i) => `<item objectid="${i + 1001}" transform="1 0 0 0 1 0 0 0 1 ${f3(p.at[0] + bed)} ${f3(p.at[1] + bed)} 0" printable="1"/>`).join('')}</build></model>` },
    { name: 'Metadata/model_settings.config', data: `${H}<config>${parts.map((p, i) => `<object id="${i + 1001}"><metadata key="name" value="${xml(p.name)}"/><metadata key="extruder" value="1"/><part id="${i + 1}" subtype="normal_part"><metadata key="name" value="${xml(p.name)}"/><metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/></part></object>`).join('')}<plate><metadata key="plater_id" value="1"/><metadata key="plater_name" value="${xml(title)}"/><metadata key="locked" value="false"/>${parts.map((_, i) => `<model_instance><metadata key="object_id" value="${i + 1001}"/><metadata key="instance_id" value="0"/></model_instance>`).join('')}</plate></config>` }
  ];
  if (settings) files.push({ name: 'Metadata/project_settings.config', data: settings }); if (png) files.push({ name: 'Metadata/plate_1.png', data: png });
  return zip(files);
}
