// ---------- App ----------
const $ = id => document.getElementById(id), copy = o => JSON.parse(JSON.stringify(o)), calm = matchMedia('(prefers-reduced-motion: reduce)');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get(k) { try { return JSON.parse(localStorage.getItem('snow-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('snow-' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const FIL = [['#F4FAFF', 'White'], ['#7CC4EE', 'Ice blue'], ['#3E6FD8', 'Blue'], ['#F0525F', 'Red'], ['#FFC93C', 'Gold'], ['#FF8A3D', 'Orange'], ['#59B98A', 'Green']];
const PAINT = { hat: '#24476B', band: '#FFC93C', nose: '#FF7A2F', eyes: '#1B2B38', mouth: '#1B2B38', buttons: '#1B2B38', arms: '#8A5A36', mitten: '#E5484F', scarf: '#E5484F' };
const PAINTS = [['#F8FCFF', 'White'], ['#1B2B38', 'Black'], ['#E5484F', 'Red'], ['#FF7A2F', 'Orange'], ['#FFC93C', 'Yellow'], ['#3FA873', 'Green'], ['#7CC4EE', 'Light blue'], ['#24476B', 'Dark blue'], ['#8A63C9', 'Purple'], ['#F58FB5', 'Pink'], ['#8A5A36', 'Brown']];
const PARTS = { body: 'Snowballs', hat: 'Hat', band: 'Hat trim', nose: 'Nose', eyes: 'Eyes', mouth: 'Mouth', scarf: 'Scarf', buttons: 'Buttons', arms: 'Arms', mitten: 'Mittens' };
const paintId = id => id.startsWith('ball') || id === 'socket' ? 'body' : id, paintOf = (m, id) => (m.paint || {})[paintId(id)] || PAINT[id] || '#F8FCFF', hex3 = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const whole = m => { for (const k of ['hat', 'nose', 'arms']) if (m[k].k === 'none') m[k] = copy(MAN0[k]); return m; }; // every snowman has all its pieces, so friends can swap them
let brush = '#E5484F', stage = 'plate';
const IDS = ['ball0', 'ball1', 'ball2', 'ball3', ...Object.keys(PAINT)];
let mode = 'flake', view = 'home', tab = 'arm', sel = -1, D = { flake: store.get('flake') || copy(FLAKE0), man: whole({ ...copy(MAN0), ...store.get('man') }) }, hist = { flake: [], man: [] }, fut = { flake: [], man: [] }, last = { flake: '', man: '' };
let out = null, controls = [], hot = null, busy = false; // out: current outline; hot: what the pointer holds
const d = () => D[mode];
const V = new View3D($('c3'));

// ---- icons ----
const ico = (body, vb = 40) => `<svg viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${body}</svg>`;
const poly = (k, s = 13, y = 20) => `<polygon points="${SHAPES[k].map(p => `${(20 + p[1] * s).toFixed(1)},${(y - p[0] * s).toFixed(1)}`).join(' ')}" fill="currentColor"/>`;
const st = 'stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"', dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
const I = {
  branch: ico(`<path d="M20 37V5M20 26L8 13M20 26L32 13" ${st}/>`), web: ico(`<path d="M20 36V6M6 14L20 20L34 14" ${st}/>`),
  diamond: ico(poly('diamond', 17)), star: ico(poly('star', 17, 21)), heart: ico(poly('heart', 15, 21)), ball: ico(dot(20, 20, 13)), hex: ico(poly('hex', 16)), none: ico(`<path d="M11 11L29 29M29 11L11 29" ${st}/>`), round: ico(`<path d="M20 32V8" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>`),
  top: ico(`<path d="M4 31H36M11 31V8H29V31Z" ${st} fill="currentColor"/>`), beanie: ico(`<path d="M7 27A13 14 0 0 1 33 27Z" fill="currentColor"/><path d="M6 31H34" ${st}/>${dot(20, 9, 5)}`), party: ico(`<path d="M20 9L31 34H9Z" fill="currentColor"/>${dot(20, 8, 5)}`), crown: ico(`<path d="M6 33V12L14 21L20 8L26 21L34 12V33Z" fill="currentColor"/>`),
  carrot: ico(`<path d="M8 13L35 24L8 28Z" ${st} fill="currentColor"/>`), button: ico(dot(20, 20, 8)), dots: ico(dot(6, 15, 3.4) + dot(12, 23, 3.4) + dot(20, 26, 3.4) + dot(28, 23, 3.4) + dot(34, 15, 3.4)), smile: ico(`<path d="M6 15Q20 36 34 15" ${st}/>`),
  twig: ico(`<path d="M7 34L31 8M19 21L20 9M19 21L33 22" ${st}/>`), mitten: ico(`<path d="M12 36V16A9 9 0 0 1 28 16V20L34 15" ${st}/>`), on: ico(`<path d="M7 11Q20 20 33 11M25 16V35" stroke="currentColor" stroke-width="8" stroke-linecap="round" fill="none"/>`),
  yes: ico(`<circle cx="20" cy="20" r="19" fill="#12304A"/><path d="M11 21L18 28L30 13" stroke="#FFD23F" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`), no: ico(`<circle cx="20" cy="20" r="19" fill="#FF7A2F"/><path d="M20 9V22M20 30V30.1" stroke="#0D2438" stroke-width="6" stroke-linecap="round"/>`)
};
const NAMES = { branch: 'Branch', web: 'Bridge', diamond: 'Diamond', star: 'Star', heart: 'Heart', ball: 'Dot' };

// ---- initials need a canvas ----
function letters(text, r, h) {
  const n = Math.ceil(2 * r / h) + 2, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true });
  let px = 100; const font = () => `700 ${px}px Fredoka, Verdana, sans-serif`; g.font = font(); const m = g.measureText(text), w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, t = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  px = 100 * 2 * (r - .9) / h / Math.hypot(w, t); g.font = font(); const k = px / 100; g.fillText(text, n / 2 - (w / 2 - m.actualBoundingBoxLeft) * k, n / 2 + (t / 2 - m.actualBoundingBoxDescent) * k);
  const a = g.getImageData(0, 0, n, n).data, at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : a[(j * n + i) * 4 + 3] / 255;
  return (x, y) => { const X = x / h + n / 2 - .5, Y = n / 2 - y / h - .5, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j; return (.5 - (at(i, j) * (1 - u) * (1 - v) + at(i + 1, j) * u * (1 - v) + at(i, j + 1) * (1 - u) * v + at(i + 1, j + 1) * u * v)) * h; };
}

// ---- save, undo ----
function commit() { const s = JSON.stringify(d()); if (s === last[mode]) return; if (last[mode]) { hist[mode].push(last[mode]); if (hist[mode].length > 80) hist[mode].shift(); } fut[mode] = []; last[mode] = s; keep(); buttons(); }
function keep() { const ok = store.set(mode, d()); $('okTag').textContent = ok ? 'Saved' : 'Not saved: download it before you close'; $('okTag').classList.toggle('bad', !ok); }
function step(a, b) { if (!a[mode].length) return; b[mode].push(last[mode]); last[mode] = a[mode].pop(); D[mode] = JSON.parse(last[mode]); keep(); if (sel >= (d().parts || []).length) { sel = -1; if (tab === 'piece') tab = 'arm'; } refresh(true); }
function buttons() { $('bUndo').disabled = view !== 'edit' || !hist[mode].length; $('bRedo').disabled = view !== 'edit' || !fut[mode].length; $('bLuck').disabled = $('bNew').disabled = view !== 'edit'; $('bPrint').textContent = view === 'print' ? 'Keep designing' : 'Print it'; }

// ---- panel controls ----
const range = (l, min, max, stp, u, g, s, note) => ({ t: 'range', l, min, max, stp, u, g, s, note });
const pick = (l, opts, g, s) => ({ t: 'pick', l, opts, g, s });
const kinds = (ks, nm) => ks.map(k => [k, nm[k], I[k]]);
const swatch = () => ({ t: 'dots', l: 'Filament colour', g: () => d().color, s: v => d().color = v });
const val = c => { const v = c.g(); if (c.pct) return String(Math.round((v - c.min) / (c.max - c.min) * 10)); return (c.stp < 1 ? v.toFixed(1) : Math.round(v)) + (c.u ? (c.u === '°' ? '' : ' ') + c.u : ''); };
function html(c, i) {
  if (c.t === 'range') return `<label class="row"><span>${c.l}<output id="o${i}"></output></span><input type="range" id="k${i}" min="${c.min}" max="${c.max}" step="${c.stp}">${c.note ? `<small>${c.note}</small>` : ''}</label>`;
  if (c.t === 'pick') return `${c.l ? `<p class="lab">${c.l}</p>` : ''}<div class="grid${c.opts.length % 3 === 1 || c.opts.length === 2 ? ' two' : ''}" id="k${i}">${c.opts.map(o => `<button class="tile" data-v="${o[0]}">${o[2] || ''}${o[1]}</button>`).join('')}</div>`;
  if (c.t === 'dots') return `<p class="lab">${c.l}</p><div class="dots" id="k${i}">${FIL.map(f => `<button data-v="${f[0]}" style="background:${f[0]}" aria-label="${f[1]}" title="${f[1]}"></button>`).join('')}</div>`;
  if (c.t === 'paints') return `<p class="lab">${c.l}</p><div class="dots" id="k${i}">${PAINTS.map(f => `<button data-v="${f[0]}" style="background:${f[0]}" aria-label="${f[1]}" title="${f[1]}"></button>`).join('')}</div>`;
  if (c.t === 'text') return `<label class="row"><span>${c.l}</span><input type="text" id="k${i}" maxlength="${c.max}" autocomplete="off" placeholder="${c.ph}"></label>`;
  if (c.t === 'btn') return `<button class="wide" id="k${i}">${c.l}</button>`;
  return c.h;
}
function sync() {
  controls.forEach((c, i) => {
    const e = $('k' + i); if (!e) return;
    if (c.t === 'range') { if (document.activeElement !== e || !e.matches(':active')) e.value = c.g(); e.style.setProperty('--f', clamp((c.g() - c.min) / (c.max - c.min) * 100, 0, 100) + '%'); $('o' + i).textContent = val(c); e.setAttribute('aria-valuetext', val(c)); }
    else if (c.t === 'text') { if (e.value !== c.g()) e.value = c.g(); }
    else if (c.g) for (const b of e.children) b.setAttribute('aria-pressed', b.dataset.v === String(c.g()));
  });
}
function show(parts) { // parts: [{title, tabs, items}]
  controls = []; $('panel').innerHTML = parts.map(p => `<section>${p.title ? `<h2>${p.title}</h2>` : ''}${p.tabs ? `<div class="tabs">${p.tabs.map(t => `<button data-tab="${t[0]}" aria-pressed="${t[0] === tab}">${t[1]}</button>`).join('')}</div>` : ''}${p.items.map(c => html(c, controls.push(c) - 1)).join('')}</section>`).join('');
  $('panel').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; if (tab !== 'piece') sel = -1; if (tab === 'paint') hint('Pick a colour, then tap a part.'); refresh(true); });
  controls.forEach((c, i) => {
    const e = $('k' + i); if (!e) return;
    if (c.t === 'range') { e.oninput = () => { c.s(+e.value); refresh(false, true); }; e.onchange = () => { commit(); refresh(); }; }
    if (c.t === 'text') e.oninput = () => { c.s(e.value); commit(); refresh(); };
    if (c.t === 'btn') e.onclick = c.s;
    if (c.t === 'pick' || c.t === 'dots' || c.t === 'paints') e.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; c.s(b.dataset.v); if (c.add) return; commit(); refresh(c.redo); };
  });
  sync();
}
function addPiece(k) {
  const f = d(), ps = [.12, ...f.parts.map(q => q.p), 1.05].sort((a, b) => a - b); let best = 0, at = .6;
  for (let i = 1; i < ps.length; i++) if (ps[i] - ps[i - 1] > best) { best = ps[i] - ps[i - 1]; at = (ps[i] + ps[i - 1]) / 2; }
  if (f.parts.length >= 8) { hint('That arm is full. Take a piece off first.'); return; }
  f.parts.push(k === 'branch' ? { k, p: at, len: 7, ang: 60, w: 2.4, tip: 'round' } : k === 'web' ? { k, p: Math.min(at, .8), w: 2.4 } : { k, p: at, s: 3.6 }); sel = f.parts.length - 1; tab = 'piece'; commit(); refresh(true); hint('Now pull it where you want it.');
}
function flakePanel() {
  const f = d(), q = f.parts[sel], items = {
    arm: [range('Arm length', 14, 30, .5, 'mm', () => f.R, v => f.R = v), range('Arm thickness', 1, 6, .2, 'mm', () => f.w, v => f.w = v), range('How many arms', 3, 12, 1, '', () => f.arms, v => f.arms = v, 'Real snowflakes have 6.')],
    centre: [{ ...pick('', [['none', 'None', I.none], ['hex', 'Hexagon', I.hex], ['ball', 'Circle', I.ball], ['star', 'Star', I.star]], () => f.centre, v => f.centre = v) }, range('Middle size', 3, 14, .5, 'mm', () => plateR(f) || f.cr, v => f.cr = v), { t: 'text', l: 'Your initials', max: 2, ph: 'One or two letters', g: () => f.ini, s: v => f.ini = v.toUpperCase().trim() }],
    extra: [range('Height off the bed', 1, 5, .2, 'mm', () => f.T, v => f.T = v), pick('Loop for a ribbon', [['true', 'Loop'], ['false', 'No loop']], () => f.ring, v => f.ring = v === 'true'), swatch()]
  };
  if (q) {
    items.piece = [range('Place on the arm', .15, 1, .01, '', () => q.p, v => q.p = v)]; items.piece[0].u = 'mm'; Object.assign(items.piece[0], { min: Math.round(f.R * .15), max: f.R, stp: .5, g: () => q.p * f.R, s: v => q.p = v / f.R });
    if (q.k === 'branch') items.piece.push(range('Length', 3, 18, .5, 'mm', () => q.len, v => q.len = v), range('Angle', 20, 150, 5, '°', () => q.ang, v => q.ang = v, 'Ice crystals love 60°.'), range('Thickness', 1, 5, .2, 'mm', () => q.w, v => q.w = v), pick('Tip', kinds(['round', 'diamond', 'ball', 'star', 'heart'], { ...NAMES, round: 'Plain' }), () => q.tip, v => q.tip = v));
    else if (q.k === 'web') items.piece.push(range('Thickness', 1, 5, .2, 'mm', () => q.w, v => q.w = v)); else items.piece.push(range('Size', 2, 9, .2, 'mm', () => q.s, v => q.s = v));
    items.piece.push({ t: 'btn', l: 'Take this piece off', s: drop });
  }
  if (!items[tab]) tab = 'arm';
  show([{ title: 'Add a piece', items: [{ ...pick('', kinds(['branch', 'diamond', 'star', 'heart', 'ball', 'web'], NAMES), null, addPiece), add: true }] },
    { title: q ? NAMES[q.k] : 'Shape it', tabs: [...(q ? [['piece', 'This piece']] : []), ['arm', 'Arms'], ['centre', 'Middle'], ['extra', 'Extras']], items: items[tab] },
    ...(f.parts.length ? [{ title: 'Pieces on each arm', items: [{ ...pick('', f.parts.map((p, i) => [i, NAMES[p.k], I[p.k]]), () => sel, v => { sel = +v; tab = 'piece'; refresh(true); }), add: true }] }] : [])]);
}
function drop() { if (sel < 0) return; d().parts.splice(sel, 1); sel = -1; tab = 'arm'; commit(); refresh(true); }
function manPanel() {
  const m = d(), n = m.r.length, nm = n === 2 ? ['Body', 'Head'] : n === 3 ? ['Bottom', 'Middle', 'Head'] : ['Bottom', 'Middle', 'Chest', 'Head'], cap = { none: 'None', top: 'Top hat', beanie: 'Beanie', party: 'Party hat', crown: 'Crown', carrot: 'Carrot', button: 'Button', dots: 'Pebbles', smile: 'Smile', twig: 'Twigs', mitten: 'Mittens', ball: 'Round', star: 'Stars', heart: 'Hearts', on: 'Scarf' };
  const on = (o, a) => o.k === 'none' ? [] : a, P = (l, o, ks) => ({ ...pick(l, kinds(ks, cap), () => o.k, v => o.k = v), redo: true });
  const items = {
    body: [{ ...pick('How many snowballs', [['2', '2'], ['3', '3'], ['4', '4']], () => n, v => { const k = +v; while (m.r.length > k) m.r.splice(m.r.length - 2, 1); while (m.r.length < k) m.r.splice(1, 0, clamp((m.r[0] + m.r[1]) / 2, 8, 18)); }), redo: true }, ...m.r.map((_, i) => range(nm[i] + ' snowball', 7, 20, .5, 'mm', () => m.r[i] * m.scale, v => m.r[i] = v / m.scale)).map((c, i) => ({ ...c, min: +(7 * m.scale).toFixed(1), max: +(20 * m.scale).toFixed(1), stp: .1 }))],
    face: [P('Nose', m.nose, ['carrot', 'button']), ...on(m.nose, [range('Nose length', 5, 16, .5, '', () => m.nose.len, v => m.nose.len = v)]), P('Mouth', m.mouth, ['smile', 'dots', 'none']), ...on(m.mouth, [range('Mouth width', 16, 48, 1, '', () => m.mouth.w, v => m.mouth.w = v)]), range('Eye size', 1.2, 2.6, .1, '', () => m.eyes.s, v => m.eyes.s = v), range('Eyes apart', 13, 38, 1, '', () => m.eyes.gap, v => m.eyes.gap = v)],
    hat: [P('', m.hat, ['top', 'beanie', 'party', 'crown']), ...on(m.hat, [range('Hat height', 5, 26, .5, '', () => m.hat.h, v => m.hat.h = v), ...(m.hat.k === 'crown' ? [] : [range('Hat width', .7, 1.3, .05, '', () => m.hat.w, v => m.hat.w = v)])])],
    arms: [P('', m.arms, ['twig', 'mitten']), ...on(m.arms, [range('Arm angle', 0, 60, 1, '°', () => m.arms.ang, v => m.arms.ang = v, 'They stop before they touch the head or hat.'), range('Arm length', 11, 26, .5, '', () => m.arms.len, v => m.arms.len = v)])],
    extra: [P('Buttons', m.buttons, ['ball', 'star', 'heart', 'none']), ...on(m.buttons, [range('How many buttons', 1, 4, 1, '', () => m.buttons.n, v => m.buttons.n = v), range('Button size', 1.3, 2.6, .1, '', () => m.buttons.s, v => m.buttons.s = v)]), P('Scarf', m.scarf, ['on', 'none']), ...on(m.scarf, [range('Scarf length', 20, 80, 1, '', () => m.scarf.tail, v => m.scarf.tail = v)])],
    size: [{ ...range('Print size', .6, 1.1, .01, '', () => m.scale, v => m.scale = v, 'Bigger snowmen take longer to print.'), u: '%', g: () => m.scale * 100, s: v => m.scale = v / 100, min: 60, max: 110, stp: 1 }, swatch(), { t: 'raw', h: '<p class="note">Every size has the same holes, so you can swap hats, noses and arms with a friend.</p>' }],
    paint: [{ t: 'paints', l: 'Pick a colour, then tap a part', g: () => brush, s: v => { brush = v; } }, { t: 'btn', l: 'Wash off all paint', s: () => { m.paint = {}; for (const k in PARTS) m.paint[k] = '#F8FCFF'; commit(); refresh(true); } }, { t: 'raw', h: '<p class="note">This is your plan. It prints in one colour, then you paint the real one to match.</p>' }]
  };
  if (!items[tab]) tab = 'body';
  // plain sliders read as whole numbers out of ten
  for (const c of items[tab]) if (c.t === 'range' && !c.u && c.max !== 4) { c.pct = true; }
  show([{ title: 'Build your snowman', tabs: [['body', 'Body'], ['face', 'Face'], ['hat', 'Hat'], ['arms', 'Arms'], ['extra', 'Buttons and scarf'], ['size', 'Size'], ['paint', 'Paint']], items: items[tab] }]);
}
function hint(t) { $('hint').textContent = t; $('hint').hidden = !t; }

// ---- snowflake stage ----
const c2 = $('c2'), g2 = c2.getContext('2d'); let ppm = 8, active = 1, side = 1;
const path = ls => { const p = new Path2D(); for (const l of ls) { l.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); } return p; };
function shade(hex, k) { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return `rgb(${c.map(x => Math.round(x * k)).join()})`; }
function handles() { // positions in millimetres on the active arm
  const f = d(), a = active * TAU / f.arms, at = (u, v) => { v *= side; return [u * Math.sin(a) + v * Math.cos(a), u * Math.cos(a) - v * Math.sin(a)]; }, q = f.parts[sel], h = [{ k: 'tip', p: at(f.R + f.w / 2, 0) }];
  if (q) { h[0].dim = true; if (q.k === 'branch') h.push({ k: 'base', p: at(q.p * f.R, 0) }, { k: 'end', p: at(q.p * f.R + q.len * Math.cos(rad(q.ang)), q.len * Math.sin(rad(q.ang))) }); else { h.push({ k: 'base', p: at(q.p * f.R, 0) }); if (q.s) h.push({ k: 'size', p: at(q.p * f.R, q.s + 1.2) }); } }
  return h;
}
function drawFlake() {
  const f = d(), dpr = Math.min(2, devicePixelRatio || 1), W = c2.clientWidth, H = c2.clientHeight; if (!W || !H) return;
  if (c2.width !== Math.round(W * dpr) || c2.height !== Math.round(H * dpr)) { c2.width = Math.round(W * dpr); c2.height = Math.round(H * dpr); }
  ppm = Math.min(W, H) / 80; const g = g2, S = ppm * dpr, base = () => g.setTransform(S, 0, 0, -S, W * dpr / 2, H * dpr / 2 + 3 * S);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c2.width, c2.height); base();
  const X = Math.ceil(W / ppm / 20) * 10, Y = Math.ceil(H / ppm / 20) * 10 + 10; for (let i = -X; i <= X; i += 5) { g.fillStyle = i % 10 ? '#FFFFFF0A' : '#FFFFFF1C'; g.fillRect(i - .06, -Y, .12, 2 * Y); } for (let i = -Y; i <= Y; i += 5) { g.fillStyle = i % 10 ? '#FFFFFF0A' : '#FFFFFF1C'; g.fillRect(-X, i - .06, 2 * X, .12); }
  const p = path(out.loops), n = Math.round(f.T * 2); g.save(); g.translate(1.6, -f.T * .5 - 1.6); g.fillStyle = '#06182A66'; g.fill(p, 'evenodd'); g.restore();
  for (let i = n; i > 0; i--) { g.save(); g.translate(0, -i * .25); g.fillStyle = shade(f.color, i % 2 ? .66 : .72); g.fill(p, 'evenodd'); g.restore(); }
  g.fillStyle = f.color; g.fill(p, 'evenodd');
  if (out.top.length) { const t = path(out.top); g.save(); g.translate(.35, -.35); g.fillStyle = shade(f.color, .5); g.fill(t, 'evenodd'); g.restore(); g.fillStyle = shade(f.color, .8); g.fill(t, 'evenodd'); }
  if (hot || sel >= 0) { const a = active * TAU / f.arms; g.strokeStyle = '#FFD23F88'; g.lineWidth = .3; g.setLineDash([1, 1]); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(a) * 38, Math.cos(a) * 38); g.stroke(); g.setLineDash([]); }
  for (const h of handles()) { const r = (h.dim ? 9 : 13) / ppm; g.beginPath(); g.arc(h.p[0], h.p[1], r, 0, TAU); g.fillStyle = '#FF7A2F'; g.fill(); g.lineWidth = 3.5 / ppm; g.strokeStyle = '#0D2438'; g.stroke(); if (h.k === 'base') { g.fillStyle = '#0D2438'; g.beginPath(); g.arc(h.p[0], h.p[1], r * .35, 0, TAU); g.fill(); } }
}
const mm = e => { const b = c2.getBoundingClientRect(); return [(e.clientX - b.left - b.width / 2) / ppm, -(e.clientY - b.top - b.height / 2) / ppm + 3]; };
const fold = (x, y, k, s) => { const a = k * TAU / d().arms; return [x * Math.sin(a) + y * Math.cos(a), (x * Math.cos(a) - y * Math.sin(a)) * s]; };
c2.onpointerdown = e => {
  const f = d(), [x, y] = mm(e), near = handles().map(h => ({ ...h, r: Math.hypot(x - h.p[0], y - h.p[1]) * ppm })).filter(h => h.r < 26).sort((a, b) => a.r - b.r)[0]; c2.setPointerCapture(e.pointerId);
  if (near) { const [u, v] = fold(x, y, active, side), q = f.parts[sel]; hot = { k: near.k, u0: near.k === 'tip' ? u - f.R : near.k === 'base' ? u - q.p * f.R : 0 }; return; }
  const sec = TAU / f.arms, k = ((Math.round(Math.atan2(x, y) / sec) % f.arms) + f.arms) % f.arms; let best = 1.6, hit = -1, K = k, S = 1;
  for (const kk of [k, k + 1, k - 1]) for (const s of [1, -1]) { const [u, v] = fold(x, y, kk, s); if (v < -.01) continue; f.parts.forEach((q, i) => { const r = partDist(f, q, u, v); if (r < best - .01) { best = r; hit = i; K = (kk + f.arms) % f.arms; S = s; } }); }
  if (hit >= 0) { active = K; side = S; sel = hit; tab = 'piece'; const q = f.parts[hit], [u, v] = fold(x, y, K, S); hot = q.k === 'branch' && v > q.len * Math.sin(rad(q.ang)) * .5 ? { k: 'end', u0: 0 } : { k: 'base', u0: u - q.p * f.R }; refresh(true); return; }
  sel = -1; if (centreDist(f, x, y) < 1) { tab = 'centre'; hot = { k: 'centre', r0: Math.hypot(x, y) - f.cr }; } else if (out.near(x, y) < 1.4) { active = k; tab = 'arm'; hot = { k: 'tip', u0: fold(x, y, k, 1)[0] - f.R }; } else if (tab === 'piece') tab = 'arm';
  refresh(true);
};
c2.onpointermove = e => {
  if (!hot) { c2.style.cursor = handles().some(h => Math.hypot(mm(e)[0] - h.p[0], mm(e)[1] - h.p[1]) * ppm < 26) || out.near(...mm(e)) < 1 ? 'grab' : 'default'; return; }
  c2.style.cursor = 'grabbing'; const f = d(), [x, y] = mm(e), [u, v] = fold(x, y, active, side), q = f.parts[sel], r5 = z => Math.round(z * 5) / 5;
  if (hot.k === 'tip') f.R = r5(clamp(u - hot.u0, 14, 30));
  if (hot.k === 'centre') f.cr = r5(clamp(Math.hypot(x, y) - hot.r0, 3, 14));
  if (hot.k === 'base') q.p = clamp((u - hot.u0) / f.R, .15, 1);
  if (hot.k === 'size') q.s = r5(clamp(v - 1.2, 2, 9));
  if (hot.k === 'end') { const X = u - q.p * f.R; let a = Math.atan2(Math.max(v, .01), X) / TAU * 360; a = Math.abs(a - 60) < 5 ? 60 : Math.round(a / 5) * 5; q.ang = clamp(a, 20, 150); q.len = r5(clamp(Math.hypot(X, v), 3, 18)); }
  refresh(false, true);
};
c2.onpointerup = c2.onpointercancel = () => { if (hot) { hot = null; commit(); hint(''); refresh(); } };
c2.onkeydown = e => { const q = d().parts[sel], s = { ArrowUp: .02, ArrowRight: .02, ArrowDown: -.02, ArrowLeft: -.02 }[e.key]; if ((e.key === 'Delete' || e.key === 'Backspace') && q) { e.preventDefault(); drop(); } if (s && q) { e.preventDefault(); q.p = clamp(q.p + s, .15, 1); commit(); refresh(); } };

// ---- snowman stage ----
let scene = null, mesh = null, live = 1.25, fine = 0, fineH = .55;
function build(h) {
  const m = d(), t = performance.now(); scene = manScene(m); mesh = solidMesh(scene, h); const { pos, idx } = mesh, nor = new Float32Array(pos.length), col = new Uint8Array(pos.length / 3 * 4), rgb = {};
  for (const id of IDS) rgb[id] = hex3(paintOf(m, id));
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; for (const k of [a, b, c]) { nor[k] += X; nor[k + 1] += Y; nor[k + 2] += Z; } }
  const smooth = h < 1, fn = scene.fn, E = .15; // slope of the shape itself gives cleaner shading than tiny triangles
  for (let i = 0, j = 0; i < pos.length; i += 3, j += 4) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; if (smooth && z > .01) { const o = fn(x, y, z); nor[i] = fn(x + E, y, z) - o; nor[i + 1] = fn(x, y + E, z) - o; nor[i + 2] = fn(x, y, z + E) - o; } fn(x, y, z); const id = scene.fn.id, c = rgb[id]; col[j] = c[0]; col[j + 1] = c[1]; col[j + 2] = c[2]; col[j + 3] = IDS.indexOf(id); }
  let top = 0; for (let i = 2; i < pos.length; i += 3) top = Math.max(top, pos[i]); mesh.top = top; V.setMesh(pos, nor, col, idx);
  const ms = performance.now() - t; if (h === fineH && ms > 450) fineH = Math.min(.9, h * 1.2); if (h === live) live = clamp(live * (ms > 70 ? 1.12 : ms < 30 ? .95 : 1), 1, 2);
}
let camRaf = 0; function glide() { const D1 = Math.max(180, mesh.top * 2.75), Z = mesh.top * .49; cancelAnimationFrame(camRaf); const f = () => { if (view !== 'edit' || grab) return; const a = D1 - V.dist, b = Z - V.tz, k = calm.matches ? 1 : .2; V.dist += a * k; V.tz += b * k; paint(); if (Math.abs(a) + Math.abs(b) > .2) camRaf = requestAnimationFrame(f); }; f(); }
function editCam() { Object.assign(V, { clip: 1e6, mono: null, lines: 0, head: null, bed: '#F2F9FD', shadow: d().r[0] }); }
const c3 = $('c3'); let grab = null;
function hitPart(e) { const { e: o, d: r } = V.ray(e.clientX, e.clientY); let t = 60; for (let i = 0; i < 160 && t < 330; i++) { const p = o.map((q, k) => q + r[k] * t), s = scene.fn(...p); if (s < .06) return p[2] < .1 ? null : { id: scene.fn.id, p }; t += Math.max(s * .8, .05); } return null; }
const TABOF = id => id.startsWith('ball') ? 'body' : { hat: 'hat', band: 'hat', nose: 'face', eyes: 'face', mouth: 'face', buttons: 'extra', scarf: 'extra', arms: 'arms', mitten: 'arms' }[id];
c3.onpointerdown = e => {
  c3.setPointerCapture(e.pointerId); const h = view === 'edit' && hitPart(e); grab = { x: e.clientX, y: e.clientY, X: e.clientX, Y: e.clientY, id: h && h.id, m: copy(d()), k: V.mmPerPx() };
  if (h && tab === 'paint') { grab.id = null; const m = d(); m.paint = { ...m.paint, [paintId(h.id)]: brush }; hint(''); V.sel = IDS.indexOf(h.id); commit(); refresh(); pulse(); return; }
  if (h) { const cx = V.screen([0, 0, h.p[2]])[0]; grab.s = e.clientX < cx - 3 ? -1 : 1; if (tab !== TABOF(h.id)) { tab = TABOF(h.id); refresh(true); } V.sel = IDS.indexOf(h.id); pulse(); }
};
c3.onpointermove = e => {
  if (!grab) { if (view === 'edit' && scene) c3.style.cursor = hitPart(e) ? 'grab' : 'move'; return; }
  if (!grab.id) { V.yaw -= (e.clientX - grab.x) * .009; V.pitch = clamp(V.pitch + (e.clientY - grab.y) * .006, .02, 1.35); grab.x = e.clientX; grab.y = e.clientY; paint(); return; }
  const m = d(), o = grab.m, ox = (e.clientX - grab.X) * grab.k * grab.s, up = (grab.Y - e.clientY) * grab.k, id = grab.id, r1 = (v, s = 10) => Math.round(v * s) / s;
  if (id.startsWith('ball')) { const i = +id[4]; m.r[i] = r1(clamp(o.r[i] + ox, 7, 20)); }
  if (id === 'hat' || id === 'band') { m.hat.h = r1(clamp(o.hat.h + up, 5, 26)); m.hat.w = r1(clamp(o.hat.w + ox * .05, .7, 1.3), 50); }
  if (id === 'nose') { const b = V.screen([0, -scene.rh * .8, scene.zh]), z = (x, y) => Math.hypot(x - b[0], y - b[1]); m.nose.len = r1(clamp(o.nose.len + (z(e.clientX, e.clientY) - z(grab.X, grab.Y)) * grab.k * 1.3, 5, 16)); }
  if (id === 'eyes') { m.eyes.gap = Math.round(clamp(o.eyes.gap + ox * 4.5, 13, 38)); m.eyes.s = r1(clamp(o.eyes.s + up * .2, 1.2, 2.6)); }
  if (id === 'mouth') m.mouth.w = Math.round(clamp(o.mouth.w + ox * 4.5, 16, 48));
  if (id === 'arms' || id === 'mitten') { const s = V.screen([0, 0, scene.zm + scene.rm * .35]), X = Math.abs(e.clientX - s[0]) * grab.k / Math.max(.4, Math.abs(Math.cos(V.yaw))) - scene.rm * .9, Y = (s[1] - e.clientY) * grab.k; m.arms.ang = Math.round(clamp(Math.atan2(Y, Math.max(X, .1)) / TAU * 360, 0, 60)); m.arms.len = r1(clamp(Math.hypot(Math.max(X, 0), Y) + scene.rm * .1, 11, 26)); }
  if (id === 'buttons') m.buttons.s = r1(clamp(o.buttons.s + ox * .3, 1.3, 2.6));
  if (id === 'scarf') m.scarf.tail = Math.round(clamp(o.scarf.tail - up * 4, 20, 80));
  refresh(false, true);
};
c3.onpointerup = c3.onpointercancel = () => { if (grab && grab.id && view === 'edit') { commit(); hint(''); refresh(); } grab = null; };
c3.onwheel = e => { e.preventDefault(); V.dist = clamp(V.dist * (1 + Math.sign(e.deltaY) * .08), 70, 300); paint(); };
c3.onkeydown = e => { const s = { ArrowLeft: -.15, ArrowRight: .15 }[e.key]; if (s) { e.preventDefault(); V.yaw += s; paint(); } };
function pulse() { if (calm.matches) return; const t0 = performance.now(), f = t => { V.pulse = Math.max(0, .55 * (1 - (t - t0) / 450)); paint(); if (V.pulse) requestAnimationFrame(f); }; requestAnimationFrame(f); }

// ---- redraw, at most once a frame ----
let queued = false, dirty = false;
function paint() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; if (dirty) { dirty = false; remodel(); } if (view === 'edit' && mode === 'flake') drawFlake(); else if (view !== 'home') V.draw(); }); }
function remodel() {
  if (mode === 'flake') { const f = d(); out = flakeOutline(f, .35, letters); let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (const l of out.loops) for (const p of l) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); e = Math.max(e, p[1]); } $('tag').textContent = `${Math.round(b - a)} × ${Math.round(e - c)} mm`; }
  else { build(live); editCam(); if (!grab) glide(); $('tag').textContent = `${Math.round(mesh.top * d().scale)} mm tall`; clearTimeout(fine); fine = setTimeout(() => { if (view === 'edit' && mode === 'man' && !grab) { build(fineH); paint(); } }, 220); }
}
function refresh(panel) { if (view !== 'edit') return; if (panel) mode === 'flake' ? flakePanel() : manPanel(); else sync(); dirty = true; buttons(); paint(); }

// ---- print view ----
let P = null, raf = 0;
function checks() {
  const f = d(); if (mode === 'flake') {
    const thinW = Math.min(f.w, ...f.parts.filter(q => q.w).map(q => q.w)), one = out.loops.filter(l => area(l) > 0).length === 1;
    return [[true, 'Flat', 'It lies flat on the bed.'], [one, 'Joined', one ? 'Every part touches.' : 'A piece is floating.'], [f.T >= 2 && thinW >= 2, 'Strong', f.T < 2 ? 'Make it at least 2 mm high.' : thinW < 2 ? 'Some parts are thinner than 2 mm.' : 'Every part is at least 2 mm thick.', () => { f.T = Math.max(2, f.T); f.w = Math.max(2, f.w); f.parts.forEach(q => { if (q.w) q.w = Math.max(2, q.w); }); }]];
  }
  return manCheck(f, scene, kit.pieces).map(c => [c.ok, c.name, c.text, c.fix]);
}
// ---- the snowman's print plate ----
let kit = null, moveRaf = 0;
function makeKit(h) { // every piece, coloured and placed on the bed (printed mm)
  const m = d(), s = m.scale; scene = manScene(m); const pieces = manPieces(m, h, scene), at = layout(pieces, s), E = .15;
  kit = { pieces, at, s, h, moves: [] }; const list = pieces.map(p => {
    const { pos, idx } = p.g, nor = new Float32Array(pos.length), col = new Uint8Array(pos.length / 3 * 4), rgb = {}, fn = p.fn;
    for (let i = 0, j = 0; i < pos.length; i += 3, j += 4) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; if (z < .01) nor[i + 2] = -1; else { const o = fn(x, y, z); nor[i] = fn(x + E, y, z) - o; nor[i + 1] = fn(x, y + E, z) - o; nor[i + 2] = fn(x, y, z + E) - o; } fn(x, y, z); const id = fn.id || 'ball0', c = rgb[id] ??= hex3(paintOf(m, id)); col[j] = c[0]; col[j + 1] = c[1]; col[j + 2] = c[2]; }
    return [pos.map(x => x * s), nor, col, idx];
  });
  V.setParts(list); kit.tris = list.map(l => l[3].map(i => [l[0][i * 3], l[0][i * 3 + 1], l[0][i * 3 + 2]])); kit.top = kit.tris[0].reduce((a, p) => Math.max(a, p[2]), 0);
  kit.path = list.flatMap((l, k) => { const o = []; for (let i = 0; i < l[0].length; i += 9) o.push([l[0][i] + at[k][0], l[0][i + 1] + at[k][1], l[0][i + 2]]); return o; }); place(0);
}
const smoothstep = k => k * k * (3 - 2 * k);
function place(t) { // 0: on the bed. 1 to n: that many pieces are in. Pieces turn, hover by their hole, then slide in.
  V.parts.forEach((q, i) => {
    const p = kit.pieces[i], A = p.at, s = kit.s, bed = { u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1], o: [kit.at[i][0], kit.at[i][1], 0] };
    const k = i ? clamp(t - i, 0, 1) : smoothstep(clamp(t, 0, 1)), turn = i ? smoothstep(clamp(k / .6, 0, 1)) : k, slide = i ? 1 - smoothstep(clamp((k - .65) / .35, 0, 1)) : 0, out = p.name === 'hat' ? [0, 0, 1] : A.u, far = 14;
    const mix = (a, b) => a.map((x, j) => x + (b[j] - x) * turn), u = v3.norm(mix(bed.u, A.u)), w0 = mix(bed.w, A.w), w = v3.norm(w0.map((x, j) => x - u[j] * v3.dot(w0, u))), v = v3.cross(w, u), end = A.o.map((x, j) => x * s + (i ? out[j] * far * slide : 0)), o = mix(bed.o, end); if (i) o[2] += Math.sin(Math.PI * turn) * 10;
    q.at = { u, v, w, o };
  });
}
function show3(s) { // plate, watch, build
  stage = s; cancelAnimationFrame(raf); cancelAnimationFrame(moveRaf); $('panel').querySelectorAll('[data-stage]').forEach(b => b.setAttribute('aria-pressed', b.dataset.stage === s)); const wide = Math.max(kit.top * 2.7, 120) + 30;
  Object.assign(V, { clip: 1e6, head: null, shadow: 0, lines: s === 'build' ? 0 : .8, plain: s === 'watch' ? 1 : 0, yaw: -.35, pitch: s === 'build' ? .16 : .72, tz: s === 'build' ? kit.top * .6 : kit.top * .34, dist: s === 'build' ? wide : wide * 1.12 }); place(0); $('layers').hidden = s !== 'watch';
  if (s === 'plate') { $('tag').textContent = `${kit.pieces.length} ${kit.pieces.length === 1 ? 'piece' : 'pieces'} on the plate`; paint(); }
  if (s === 'watch') play();
  if (s === 'build') { const n = kit.pieces.length, T = 1500 * n, t0 = performance.now(), f = now => { if (view !== 'print' || stage !== 'build') return; const t = calm.matches ? n : clamp((now - t0) / T, 0, 1) * n, i = Math.min(n - 1, Math.floor(t)); place(t); $('tag').textContent = t >= n ? 'All together!' : i ? `Push in the ${kit.pieces[i].name}` : 'Start with the body'; paint(); if (t < n) moveRaf = requestAnimationFrame(f); }; moveRaf = requestAnimationFrame(f); }
}
function openPrint() {
  view = 'print'; dirty = false; busy = false; // a late redraw must not replace the plate
  hint(''); $('c2').hidden = true; $('c3').hidden = false; $('stage').classList.remove('day'); let facts, tri; const f = d();
  if (mode === 'flake') { out = flakeOutline(f, .25, letters); tri = extrude(out.loops.map(l => thin(l, .02)), out.top.map(l => thin(l, .02)), f.T, .8); V.setMesh(tri.flat()); const pth = out.loops.flatMap(l => l.filter((_, i) => i % 6 === 0)); P = { H: f.T + (out.top.length ? .8 : 0), at: () => pth }; }
  else { clearTimeout(fine); makeKit(.5); tri = kit.tris.flat(); const H = tri.reduce((a, p) => Math.max(a, p[2]), 0), N = 60, bands = Array.from({ length: N + 1 }, () => []); for (const p of kit.path) bands[Math.min(N, Math.floor(p[2] / H * N))].push(p); bands.forEach((b, i) => { b.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0])); if (!b.length) bands[i] = bands[i - 1] || [[0, 0]]; }); P = { H, at: z => bands[clamp(Math.floor(z / H * N), 0, N)] }; }
  const m = meshFacts(tri), g = mode === 'flake' ? 1.24e-3 * m.v : m.a * .985e-3, mins = Math.round((mode === 'flake' ? 6 + 3.8 * g : 24 + 2.6 * g) / 5) * 5, size = m.hi.map((x, k) => Math.round(x - m.lo[k])); P.layers = Math.max(1, Math.round(P.H / .2)); P.n = 0;
  Object.assign(V, { mono: f.color, plain: 1, lines: mode === 'flake' ? .4 : .8, bed: '#24506F', shadow: mode === 'flake' ? 12 : f.r[0] * f.scale, tz: P.H * .5, dist: mode === 'flake' ? 170 : P.H * 3.1 + 40, pitch: mode === 'flake' ? .75 : .3, yaw: -.5 });
  const list = checks(), good = list.every(c => c[0]);
  const man = mode === 'man', used = man ? [...new Set(kit.pieces.flatMap((p, i) => scene.parts[i].name === 'body' ? ['body', 'eyes', ...['mouth', 'scarf', 'buttons'].filter(k => f[k].k !== 'none')] : p.name === 'hat' ? ['hat', ...(f.hat.k ? ['band'] : [])] : p.name === 'nose' ? ['nose'] : ['arms', ...(f.arms.k === 'mitten' ? ['mitten'] : [])]))] : [], nameOf = c => (PAINTS.find(q => q[0] === c) || [, 'Your colour'])[1];
  const layers = [range('Layer', 0, P.layers, 1, '', () => P.n, v => { cancelAnimationFrame(raf); lay(v); }), { t: 'btn', l: 'Play again', s: play }];
  show([man ? { title: 'Your print plate', items: [{ t: 'raw', h: `<div class="tabs" id="stages"><button data-stage="plate">All the pieces</button><button data-stage="watch">Watch it print</button><button data-stage="build">Put it together</button></div>` }, { t: 'raw', h: '<div id="layers">' }, ...layers, { t: 'raw', h: '</div>' }] } : { title: 'Watch it print', items: layers },
    { title: good ? 'Ready to print' : 'Fix this first', items: [{ t: 'raw', h: list.map((c, i) => `<div class="check">${c[0] ? I.yes : I.no}<span><b>${c[1]}</b><small>${c[2]}</small></span>${c[0] ? '' : `<button data-fix="${i}">Fix it</button>`}</div>`).join('') + `<button class="go" id="save">Download my ${man ? 'snowman' : 'snowflake'}</button><p class="note" id="saved" aria-live="polite">About ${mins} minutes and ${Math.max(1, Math.round(g))} g of plastic${man ? `, ${Math.round(kit.top)} mm tall without its hat` : `, ${size.join(' × ')} mm`}. The file opens in Bambu Studio, ready to slice.</p><button class="wide" id="saveStl">Get STL for another printer</button>` }] },
    ...(man ? [{ title: 'Paint it like this', items: [{ t: 'raw', h: `<ul class="plan">${used.map(k => `<li><i style="background:${paintOf(f, k)}"></i>${PARTS[k]}<span>${nameOf(paintOf(f, k))}</span></li>`).join('')}</ul>` }] }] : [])]);
  if (man) { const sec = $('panel').querySelector('section'), box = $('layers'); [...sec.children].slice([...sec.children].indexOf(box) + 1).forEach(e => box.append(e)); $('panel').querySelectorAll('[data-stage]').forEach(b => b.onclick = () => show3(b.dataset.stage)); }
  const kL = controls.findIndex(c => c.l === 'Layer'); $('k' + kL).oninput = () => { cancelAnimationFrame(raf); lay(+$('k' + kL).value); }; $('k' + kL).onchange = null;
  $('panel').scrollTop = 0; $('panel').querySelectorAll('[data-fix]').forEach(b => b.onclick = () => { list[b.dataset.fix][3](); commit(); openPrint(); });
  $('save').onclick = () => save('3mf'); $('saveStl').onclick = () => save('stl'); buttons(); if (man) show3('plate'); else play();
}
function lay(n, spin) { if (mode === 'man') V.plain = 1; P.n = Math.round(n); const z = n / P.layers * P.H, done = n >= P.layers; V.clip = done ? 1e6 : z + .001; const pts = P.at(z); if (done || !pts.length) V.head = null; else { const p = pts[Math.floor((spin ?? 0) * pts.length) % pts.length]; V.head = [p[0], p[1], z + .1]; } $('tag').textContent = done ? 'Finished!' : `Layer ${P.n} of ${P.layers}`; sync(); paint(); }
function play() { cancelAnimationFrame(raf); if (calm.matches) return lay(P.layers); const t0 = performance.now(), T = mode === 'flake' ? 7000 : 10000; const f = t => { if (view !== 'print') return; const k = clamp((t - t0) / T, 0, 1); lay(k * P.layers, k * T / 900 % 1); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
function fileName() { const w = $('who').value.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''); return `${w || 'my'}-${mode === 'flake' ? 'snowflake' : 'snowman'}`; }
async function settings() { const z = Uint8Array.from(atob(BAMBU), c => c.charCodeAt(0)); return new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); }
async function save(kind) {
  if (busy) return; if (!$('who').value.trim()) { $('saved').textContent = 'First type your name at the top, so we know whose it is.'; $('who').focus(); return; } busy = true; const b = $('save'), t = b.textContent, name = fileName(), who = $('who').value.trim(); b.textContent = 'Making your file…'; await new Promise(r => setTimeout(r, 60));
  try {
    const f = d(), man = mode === 'man', pieces = man ? manPieces(f) : [{ name: 'snowflake', g: weld(flakeMesh(f, letters)) }], s = man ? f.scale : 1, at = man ? layout(pieces, s) : [[0, 0]]; let blob;
    if (kind === '3mf') { const cfg = (await settings()).replaceAll('#F4FAFF', f.color); blob = await threeMF(`${who} ${man ? 'snowman' : 'snowflake'}`, pieces.map((p, i) => ({ name: `${who} ${p.name}`, g: p.g, at: at[i] })), s, cfg); }
    else blob = new Blob([stl(pieces.flatMap((p, i) => triList(p.g, s).map(q => [q[0] + at[i][0], q[1] + at[i][1], q[2]])), 'Snow maker ' + mode)], { type: 'model/stl' });
    const file = `${name}.${kind}`, a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    $('saved').textContent = `${file} is in your downloads. Give it to your teacher to print.`;
  } catch (e) { console.error(e); $('saved').textContent = 'The file did not save. Press the button to try again.'; }
  b.textContent = t; busy = false;
}

// ---- surprise ----
const R = (a, b) => a + Math.random() * (b - a), one = a => a[Math.floor(Math.random() * a.length)];
function luck() {
  const c = d().color; if (mode === 'flake') { const n = 2 + Math.floor(R(0, 3)), ks = ['branch', 'branch', 'diamond', 'star', 'heart', 'ball', 'web']; D.flake = { ...copy(FLAKE0), color: c, ini: d().ini, R: Math.round(R(20, 28)), w: +R(2.4, 3.6).toFixed(1), T: 3, centre: one(['hex', 'ball', 'star']), cr: Math.round(R(4, 8)), parts: Array.from({ length: n }, (_, i) => { const k = i ? one(ks) : 'branch', p = .35 + .62 * i / (n - 1 || 1); return k === 'branch' ? { k, p: Math.min(p, .9), len: +R(5, 11).toFixed(1), ang: one([45, 60, 60, 60, 75]), w: 2.4, tip: one(['round', 'round', 'diamond', 'ball', 'star', 'heart']) } : k === 'web' ? { k, p: Math.min(p, .75), w: 2.2 } : { k, p, s: +R(3, 5).toFixed(1) }; }) }; }
  else { const a = R(14, 18); D.man = { ...copy(MAN0), color: c, scale: d().scale, paint: { hat: one(PAINTS)[0], band: one(PAINTS)[0], scarf: one(PAINTS.slice(2))[0], mitten: one(PAINTS.slice(2))[0] }, r: [a, a * R(.68, .85), a * R(.55, .7)].map(x => +x.toFixed(1)), hat: { k: one(['top', 'beanie', 'party', 'crown']), h: Math.round(R(8, 18)), w: +R(.85, 1.2).toFixed(2) }, nose: { k: one(['carrot', 'carrot', 'button']), len: Math.round(R(7, 12)) }, eyes: { s: +R(1.4, 2.4).toFixed(1), gap: Math.round(R(18, 30)) }, mouth: { k: one(['dots', 'smile']), w: Math.round(R(24, 40)) }, arms: { k: one(['twig', 'mitten']), len: Math.round(R(12, 20)), ang: Math.round(R(15, 55)) }, buttons: { k: one(['ball', 'star', 'heart']), n: 2 + Math.floor(R(0, 2)), s: +R(1.6, 2.4).toFixed(1) }, scarf: { k: one(['on', 'on', 'none']), tail: Math.round(R(40, 78)) } }; }
  sel = -1; tab = ''; commit(); refresh(true);
}

// ---- moving between screens ----
function open(m) { mode = m; view = 'edit'; store.set('place', m); keep(); sel = -1; tab = ''; cancelAnimationFrame(raf); cancelAnimationFrame(moveRaf); $('home').hidden = true; $('studio').hidden = false; $('c2').hidden = m !== 'flake'; $('c3').hidden = m === 'flake'; $('stage').classList.toggle('day', m === 'man'); if (m === 'man') { V.yaw = -.35; V.pitch = .12; V.dist = 180; V.tz = 30; } if (!last[m]) last[m] = JSON.stringify(d()); refresh(true); dirty = false; remodel(); $('panel').scrollTop = 0; hint(m === 'flake' ? 'Pull an orange dot, or grab any piece.' : 'Pull a snowball to make it grow. Drag the sky to turn.'); }
function home() { view = 'home'; store.set('place', null); cancelAnimationFrame(raf); $('studio').hidden = true; $('home').hidden = false; for (const [k, z] of [['flake', FLAKE0], ['man', MAN0]]) $(k === 'flake' ? 'uFlake' : 'uMan').textContent = JSON.stringify(D[k]) === JSON.stringify(z) ? 'Start designing' : 'Keep designing'; }
$('goFlake').onclick = () => open('flake'); $('goMan').onclick = () => open('man'); $('bHome').onclick = home;
$('bPrint').onclick = () => view === 'print' ? open(mode) : openPrint(); $('bUndo').onclick = () => step(hist, fut); $('bRedo').onclick = () => step(fut, hist); $('bLuck').onclick = luck;
$('bNew').onclick = () => { D[mode] = copy(mode === 'flake' ? FLAKE0 : MAN0); sel = -1; tab = ''; commit(); refresh(true); hint('Fresh start. Press Undo to get your old one back.'); };
$('who').value = store.get('who') || ''; $('who').oninput = () => store.set('who', $('who').value);
// ---- my saves: copies kept in this browser ----
const saves = () => store.get('saves') || [];
function thumb() { const src = mode === 'flake' ? c2 : c3, c = document.createElement('canvas'), k = Math.min(src.width, src.height); c.width = c.height = 132; const g = c.getContext('2d'); g.fillStyle = mode === 'flake' ? '#12304A' : '#BFE0F2'; g.fillRect(0, 0, 132, 132); if (view !== 'print' && k) { if (mode === 'man') V.draw(); g.drawImage(src, (src.width - k) / 2, (src.height - k) / 2, k, k, 0, 0, 132, 132); } return c.toDataURL('image/jpeg', .8); }
function listSaves(say) {
  const l = saves(); $('saveSay').textContent = say || (l.length ? 'These stay on this laptop, in this browser.' : 'Nothing here yet. Save a copy, then try something new.');
  $('saveList').innerHTML = l.map((s, i) => `<li><button data-open="${i}"><img src="${esc(s.pic)}" alt=""><b>${esc(s.name)}</b><small>${s.kind === 'flake' ? 'Snowflake' : 'Snowman'}, ${esc(s.when)}</small></button><button class="x" data-del="${i}">Delete</button></li>`).join('');
  $('saveList').querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const s = saves()[+b.dataset.open]; commit(); $('saves').close(); mode = s.kind; if (!last[mode]) last[mode] = JSON.stringify(d()); D[mode] = s.kind === 'man' ? whole({ ...copy(MAN0), ...copy(s.design) }) : copy(s.design); commit(); open(mode); hint('Opened. Press Undo to go back to the one before.'); });
  $('saveList').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (b.textContent === 'Delete') { b.textContent = 'Sure?'; return; } const l = saves(); l.splice(+b.dataset.del, 1); store.set('saves', l); listSaves(); });
}
$('bSaves').onclick = () => { commit(); listSaves(); $('saves').showModal(); }; $('saveClose').onclick = () => $('saves').close(); $('saves').onclick = e => { if (e.target === $('saves')) $('saves').close(); };
$('saveNow').onclick = () => { const l = saves(); if (l.length >= 24) return listSaves('The list is full. Delete one first.'); const n = l.filter(s => s.kind === mode).length + 1; l.unshift({ name: `${$('who').value.trim() || 'My'} ${mode === 'flake' ? 'snowflake' : 'snowman'} ${n}`, kind: mode, design: copy(d()), when: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), pic: thumb() }); listSaves(store.set('saves', l) ? 'Saved a copy.' : 'This browser is not letting us save. Download the file instead.'); };
addEventListener('pagehide', () => { if (view === 'edit') commit(); }); // closing or refreshing mid-change still saves
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && view === 'edit' && e.target.type !== 'text') { e.preventDefault(); e.shiftKey ? step(fut, hist) : step(hist, fut); } });
new ResizeObserver(() => paint()).observe($('stage'));

// ---- front page pictures come from the same engine ----
{
  const f = { ...copy(FLAKE0), R: 27, ring: false, cr: 7, centre: 'star', parts: [{ k: 'branch', p: .42, len: 6, ang: 60, w: 2.4, tip: 'round' }, { k: 'branch', p: .68, len: 9, ang: 60, w: 2.6, tip: 'diamond' }, { k: 'diamond', p: 1, s: 4.5 }] }, o = flakeOutline(f, .3), p = o.loops.map(l => 'M' + thin(l, .04).map(q => q[0].toFixed(2) + ' ' + (-q[1]).toFixed(2)).join('L') + 'Z').join('');
  $('artFlake').innerHTML = `<svg viewBox="-34 -34 68 68" aria-hidden="true"><path d="${p}" fill="#F4FAFF" fill-rule="evenodd"/></svg>`;
  if (!V.g) { $('goMan').disabled = true; $('uMan').textContent = 'Needs a newer browser'; $('bPrint').hidden = true; }
  else {
    const keep = D.man; mode = 'man'; D.man = { ...copy(MAN0), hat: { k: 'top', h: 13, w: 1 }, arms: { k: 'twig', len: 16, ang: 45 }, mouth: { k: 'dots', w: 34 }, buttons: { k: 'ball', n: 3, s: 1.8 }, scarf: { k: 'on', tail: 62 } }; build(.8);
    Object.assign(V, { dist: 172, tz: 34, yaw: -.35, pitch: .1, bed: null, mono: null }); c3.width = c3.height = 900; V.draw(); $('artMan').src = c3.toDataURL(); D.man = keep; mode = 'flake';
  }
  const place = store.get('place'); home(); if (place === 'flake' || (place === 'man' && V.g)) open(place); // a refresh comes back to the same design
  document.fonts?.load('700 40px Fredoka').then(() => { if (view === 'edit') refresh(); });
}
