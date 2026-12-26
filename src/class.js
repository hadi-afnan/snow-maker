// ---------- Class plate: many children's 3MF files on one bed ----------
async function unzip(buf) { // reads the entries this needs as text: { name: string }
  const d = new DataView(buf), u = new Uint8Array(buf), out = {}; let e = buf.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('not a zip');
  let p = d.getUint32(e + 16, true);
  for (let i = d.getUint16(e + 10, true); i > 0; i--) {
    const how = d.getUint16(p + 10, true), size = d.getUint32(p + 20, true), n = d.getUint16(p + 28, true), at = d.getUint32(p + 42, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + n));
    if (name.endsWith('.model')) { const s = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true), raw = new Blob([u.subarray(s, s + size)]); out[name] = await new Response(how ? raw.stream().pipeThrough(new DecompressionStream('deflate-raw')) : raw).text(); }
    p += 46 + n + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return out;
}
const unxml = s => s.replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)).replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
async function readKid(buf) { // one child's file -> { name, kind, parts: [{ name, mesh, x, y }], w, d, g, dots }
  const t = (await unzip(buf))['3D/3dmodel.model']; if (!t) throw new Error('no model');
  const title = unxml((t.match(/<metadata name="Title">([^<]*)</) || [])[1] || ''), kind = /snowflake$/.test(title) ? 'snowflake' : 'snowman', parts = [], at = {}; let area = 0, vol = 0; const lo = [1e9, 1e9], hi = [-1e9, -1e9], dots = [];
  for (const m of t.matchAll(/<item objectid="(\d+)" transform="([^"]*)"/g)) { const q = m[2].split(' ').map(Number); at[m[1]] = [q[9] - 128, q[10] - 128]; }
  for (const m of t.matchAll(/<object id="(\d+)" name="([^"]*)" type="model">(<mesh>.*?<\/mesh>)/gs)) {
    const [x, y] = at[+m[1] + 1000] || at[+m[1] + 100] || [0, 0], P = [], cut = m[3].indexOf('<triangles>');
    for (const v of m[3].slice(0, cut).matchAll(/x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)) P.push(+v[1], +v[2], +v[3]);
    for (const v of m[3].slice(cut).matchAll(/v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)) { const [a, b, c] = [v[1] * 3, v[2] * 3, v[3] * 3], p = [P[a], P[a + 1], P[a + 2]], q = [P[b], P[b + 1], P[b + 2]], r = [P[c], P[c + 1], P[c + 2]], n = v3.cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]), l = Math.hypot(...n); area += l / 2; vol += v3.dot(p, v3.cross(q, r)) / 6; if (n[2] > 0) dots.push(p[0] + x, p[1] + y, q[0] + x, q[1] + y, r[0] + x, r[1] + y, Math.max(p[2], q[2], r[2]), .8 - n[0] / l * .16 + n[1] / l * .16); }
    for (let i = 0; i < P.length; i += 3) { lo[0] = Math.min(lo[0], P[i] + x); hi[0] = Math.max(hi[0], P[i] + x); lo[1] = Math.min(lo[1], P[i + 1] + y); hi[1] = Math.max(hi[1], P[i + 1] + y); }
    parts.push({ name: unxml(m[2]), mesh: m[3], x, y });
  }
  if (!parts.length) throw new Error('no parts'); return { name: title.replace(/ snow(man|flake)$/, '') || 'No name', kind, old: kind === 'snowman' && !t.includes('>Standard fit 1<'), parts, lo, w: hi[0] - lo[0], d: hi[1] - lo[1], g: kind === 'snowflake' ? vol * 1.24e-3 : area * .985e-3, dots };
}
// Fills plates in the order files arrive, in rows from the back of the bed. Each child's pieces stay together.
function packKids(kids, most, bed = 240, gap = 6) { // -> plates of { kid, x, y } (left, back corner)
  const plates = []; let rest = [...kids];
  while (rest.length) {
    const plate = [], left = new Set(rest); let x = 0, y = 0, row = 0;
    for (const kid of rest.slice(0, most).sort((a, b) => b.d - a.d)) {
      if (x && x + kid.w > bed) { x = 0; y += row + gap; row = 0; }
      if (plate.length && y + kid.d > bed) continue;
      plate.push({ kid, x, y }); left.delete(kid); x += kid.w + gap; row = Math.max(row, kid.d);
    }
    const X = Math.max(...plate.map(q => q.x + q.kid.w)), Y = Math.max(...plate.map(q => q.y + q.kid.d)); for (const q of plate) { q.x -= X / 2; q.y = Y / 2 - q.y; } // centred on the bed
    plates.push(plate); rest = rest.filter(k => left.has(k));
  }
  return plates;
}
const plateTime = plate => { const g = plate.reduce((a, q) => a + q.kid.g, 0); return { g, min: (plate.some(q => q.kid.kind === 'snowman') ? 18 : 8) + 2.85 * g }; }; // fitted to Bambu Studio's own times for 1 to 20 on an A1
const plateParts = plate => plate.flatMap(q => q.kid.parts.map(p => ({ name: p.name, mesh: p.mesh, at: [p.x - q.kid.lo[0] + q.x, p.y - q.kid.lo[1] - q.kid.d + q.y] })));
