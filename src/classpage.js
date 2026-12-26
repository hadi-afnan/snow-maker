// ---------- Class plate page ----------
{
  const kids = [], cc = $('cc'), PX = 4; let most = 8, plates = [], at = 0, making = false;
  const clock = m => m < 58 ? `${Math.round(m / 5) * 5} minutes` : `${Math.floor((m + 2.5) / 60)} h ${String(Math.floor(((m + 2.5) % 60) / 5) * 5).padStart(2, '0')} min`;
  function picture(kid) { // the pieces seen from above
    const w = Math.ceil(kid.w * PX) + 4, h = Math.ceil(kid.d * PX) + 4, c = document.createElement('canvas'), Z = new Float32Array(w * h).fill(-1); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), q = kid.dots;
    for (let i = 0; i < q.length; i += 8) { // fill each upward triangle, highest wins
      const X = k => (q[i + k * 2] - kid.lo[0]) * PX + 2, Y = k => (kid.lo[1] + kid.d - q[i + k * 2 + 1]) * PX + 2, ax = X(0), ay = Y(0), bx = X(1), by = Y(1), cx = X(2), cy = Y(2), z = q[i + 6], l = clamp(q[i + 7], .5, 1), A = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay) || 1e-9, e = -.5 / Math.max(1, Math.sqrt(Math.abs(A)));
      for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(h - 1, Math.ceil(Math.max(ay, by, cy))); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
        const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / A, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / A, k = y * w + x; if (u < e || v < e || u + v > 1 - e || Z[k] >= z) continue; Z[k] = z; im.data.set([244 * l, 250 * l, 255 * l, 255], k * 4);
      }
    }
    g.putImageData(im, 0, 0); kid.dots = null; kid.pic = c;
  }
  function paintPlate(c, W, H, dpr) {
    c.width = W * dpr; c.height = H * dpr; const g = c.getContext('2d'), s = Math.min(W, H) * .94 / 256; g.setTransform(dpr, 0, 0, dpr, W * dpr / 2, H * dpr / 2); g.fillStyle = '#24506F'; g.beginPath(); g.roundRect(-128 * s, -128 * s, 256 * s, 256 * s, 10); g.fill(); g.fillStyle = '#FFFFFF16'; for (let i = -120; i <= 120; i += 10) { g.fillRect(i * s, -128 * s, 1, 256 * s); g.fillRect(-128 * s, i * s, 256 * s, 1); }
    const plate = plates[at]; if (!plate) return; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (const { kid, x, y } of plate) {
      g.drawImage(kid.pic, (x - 2 / PX) * s, (-y - 2 / PX) * s, kid.pic.width / PX * s, kid.pic.height / PX * s);
      const room = (kid.w + 4) * s - 10, font = f => { g.font = `600 ${f}px Fredoka, sans-serif`; return g.measureText(name).width; }; let name = kid.name, f = Math.max(12, 6.5 * s), n = font(f); if (n > room) n = font(f = Math.max(11, f * room / n)); while (n > room && name.length > 2) { name = name.replace(/.…?$/u, '…'); n = font(f); } // long names shrink, then shorten
      const X = (x + kid.w / 2) * s, Y = (-y + kid.d * (kid.kind === 'snowman' ? .2 : .55)) * s; g.fillStyle = '#FFD23F'; g.beginPath(); g.roundRect(X - n / 2 - 5, Y - f * 1.02, n + 10, f * 1.35, f * .6); g.fill(); g.fillStyle = '#0D2438'; g.fillText(name, X, Y);
    }
  }
  function draw() { if (!$('class').hidden) paintPlate(cc, cc.clientWidth, cc.clientHeight, Math.min(2, devicePixelRatio || 1)); }
  function update() {
    plates = packKids(kids, most); at = clamp(at, 0, Math.max(0, plates.length - 1)); const has = kids.length > 0, t = has ? plateTime(plates[at]) : null; $('most').value = most; $('most').style.setProperty('--f', (most - 1) / 19 * 100 + '%'); $('mostOut').textContent = most;
    $('kidCount').textContent = has ? `${kids.length} ${kids.length === 1 ? 'design' : 'designs'}` : 'No designs yet'; $('kids').innerHTML = kids.map((k, i) => `<li>${esc(k.name)}<span>${k.old ? 'old holes' : k.kind}</span><button data-off="${i}" aria-label="Take off ${esc(k.name)}">Remove</button></li>`).join(''); $('kids').querySelectorAll('[data-off]').forEach(b => b.onclick = () => { kids.splice(+b.dataset.off, 1); update(); });
    $('plates').hidden = plates.length < 2; $('plates').innerHTML = plates.map((p, i) => `<button data-p="${i}" aria-pressed="${i === at}">Plate ${i + 1}</button>`).join(''); $('plates').querySelectorAll('button').forEach(b => b.onclick = () => { at = +b.dataset.p; update(); });
    $('ctag').textContent = has ? `${plates.length > 1 ? `Plate ${at + 1}: ` : ''}${plates[at].length} on this plate` : 'Empty plate'; $('drop').hidden = has; $('classGo').hidden = !has; if (has) { $('cInfo').textContent = `About ${clock(t.min)} and ${Math.round(t.g)} g of plastic.`; $('cSave').textContent = plates.length > 1 ? `Download plate ${at + 1}` : 'Download the plate'; } draw();
  }
  async function add(files) {
    const bad = []; let n = 0, twice = 0; for (const f of files) { $('cSay').textContent = `Reading ${f.name}…`; await new Promise(r => setTimeout(r, 0)); try { const k = await readKid(await f.arrayBuffer()); if (k.w > 240 || k.d > 240) throw 0; if (kids.some(o => o.name === k.name && o.parts[0].mesh === k.parts[0].mesh)) { twice++; continue; } picture(k); kids.push(k); n++; } catch { bad.push(f.name); } }
    $('cSay').textContent = [n ? `Added ${n}.` : '', twice ? `Skipped ${twice} already here.` : '', kids.some(k => k.old) ? 'Some snowmen were made before every hole was the same size. Open them again and download a new file, or their pieces may not swap.' : '', bad.length ? `Could not read ${bad.join(', ')}. Use the 3MF files from this site.` : ''].filter(Boolean).join(' '); update();
  }
  const hand = b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b.blob); a.download = b.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };
  $('goClass').onclick = () => { $('home').hidden = true; $('class').hidden = false; view = 'class'; update(); }; $('cHome').onclick = () => { $('class').hidden = true; home(); };
  $('pickFiles').onchange = e => { add([...e.target.files]); e.target.value = ''; };
  $('most').oninput = () => { most = +$('most').value; update(); };
  $('class').ondragover = e => { e.preventDefault(); $('class').classList.add('over'); }; $('class').ondragleave = e => { if (!$('class').contains(e.relatedTarget)) $('class').classList.remove('over'); }; $('class').ondrop = e => { e.preventDefault(); $('class').classList.remove('over'); add([...e.dataTransfer.files]); };
  $('cSave').onclick = async () => {
    if (making) return; making = true; const b = $('cSave'), t = b.textContent, name = `class-plate-${at + 1}.3mf`, plate = plates[at]; b.textContent = 'Making the plate…'; await new Promise(r => setTimeout(r, 60));
    try { hand({ blob: await threeMF(`Class plate ${at + 1}`, plateParts(plate), 1, await settings()), name }); $('cSay').textContent = `${name} is in your downloads. Open it in Bambu Studio and press Slice.`; } catch (e) { console.error(e); $('cSay').textContent = 'The file did not save. Press the button to try again.'; } b.textContent = t; making = false;
  };
  $('cMap').onclick = () => { const c = document.createElement('canvas'); paintPlate(c, 1200, 1200, 1); c.toBlob(blob => { hand({ blob, name: `class-plate-${at + 1}-names.png` }); $('cSay').textContent = 'The name map is in your downloads. It shows whose is whose.'; }); };
  new ResizeObserver(draw).observe($('cstage'));
}
