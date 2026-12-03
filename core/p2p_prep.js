// Page preparation for PDF->PLT: ink mask, frame/marker removal, valid region. Pure typed-array code.
// A page bitmap is {w,h,dpi,rgb:Uint8Array(w*h*3)} (rendered by the host: pdf.js in the app, pdftoppm in tests).

function toMasks(pg, inkThr = 180) {
  const { w, h, rgb } = pg; const ink = new Uint8Array(w * h), col = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < w * h; i++, j += 3) {
    const r = rgb[j], g = rgb[j + 1], b = rgb[j + 2]; const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    if (mn < inkThr || (mx - mn > 60 && mx < 235)) { ink[i] = 1; if (mx - mn > 60) col[i] = 1; }
  }
  return { ink, col };
}

// Candidate frame line positions (mm from the page edge) per side: rows/cols within 30mm of an edge whose ink coverage is high
function frameCandidates(ink, w, h, dpi) {
  const mm = dpi / 25.4, lim = Math.round(30 * mm), out = { top: [], bottom: [], left: [], right: [] };
  const rowCov = (y) => { let c = 0, o = y * w; for (let x = 0; x < w; x++) c += ink[o + x]; return c / w; };
  const colCov = (x) => { let c = 0; for (let y = 0; y < h; y++) c += ink[y * w + x]; return c / h; };
  const group = (arr) => { // arr: [pos,cov] sorted -> centers of adjacent runs
    const g = []; let cur = null;
    for (const [p, c] of arr) { if (cur && p - cur.last <= 2) { cur.last = p; cur.sum += p * c; cur.w += c; cur.max = Math.max(cur.max, c); } else { if (cur) g.push(cur); cur = { first: p, last: p, sum: p * c, w: c, max: c }; } }
    if (cur) g.push(cur); return g.map(x => ({ pos: x.sum / x.w, thick: x.last - x.first + 1, cov: x.max }));
  };
  const T = 0.38;
  const top = [], bot = [], lef = [], rig = [];
  for (let y = 0; y < lim; y++) { const c = rowCov(y); if (c >= T) top.push([y, c]); const c2 = rowCov(h - 1 - y); if (c2 >= T) bot.push([y, c2]); }
  for (let x = 0; x < lim; x++) { const c = colCov(x); if (c >= T) lef.push([x, c]); const c2 = colCov(w - 1 - x); if (c2 >= T) rig.push([x, c2]); }
  out.top = group(top); out.bottom = group(bot); out.left = group(lef); out.right = group(rig);
  return out;
}

// Consensus frame: for each side the position (px from edge) found on >= half of the pages (+-2px)
function consensusFrame(allCands, dpi) {
  const res = {}, n = allCands.length;
  for (const side of ['top', 'bottom', 'left', 'right']) {
    const votes = new Map();
    for (const c of allCands) for (const g of c[side]) { const k = Math.round(g.pos); votes.set(k, (votes.get(k) || 0) + 1); }
    let best = null;
    for (const [k] of votes) { let cnt = 0; for (const c of allCands) if (c[side].some(g => Math.abs(g.pos - k) <= 2.5)) cnt++; if (cnt >= Math.max(1, n * 0.5) && (!best || cnt > best.cnt || (cnt === best.cnt && k < best.k))) best = { k, cnt }; }
    res[side] = best ? best.k : null;
  }
  let tk = []; for (const c of allCands) for (const side of ['top','bottom','left','right']) for (const g of c[side]) if (res[side] !== null && Math.abs(g.pos - res[side]) <= 2.5) tk.push(g.thick);
  tk.sort((a,b)=>a-b); res.thick = tk.length ? tk[tk.length >> 1] : 2;
  return res;
}

// Erase the frame lines + corner marks; returns valid region (px). Modifies ink/col in place.
function removeFrame(pg, masks, fr, tmpl) {
  const { w, h, dpi } = pg, { ink, col } = masks, mm = dpi / 25.4, th = Math.max(1, Math.ceil((fr.thick || 2) / 2));
    const x0 = fr.left, x1 = fr.right !== null ? w - 1 - fr.right : null, y0 = fr.top, y1 = fr.bottom !== null ? h - 1 - fr.bottom : null;
  // Pattern lines lying exactly on the frame (pattern edge at the paper-margin line): the frame band is identical on all
  // sheets (template); ink in the band that is NOT in the template, forming a run, is pattern and must survive the erase.
  const keepRuns = (side, pos, len, get) => {
    const T = tmpl && tmpl[side]; if (!T || T.length !== len) return null;
    const patt = new Uint8Array(len); let any = 0;
    for (let t = 0; t < len; t++) if (get(t) && T[t] < 0.5) { patt[t] = 1; any++; }
    if (any < 6) return null;
    const G = Math.round(4 * mm), minRun = Math.round(5 * mm), closed = new Uint8Array(len); // close dash gaps, then keep long runs
    let last = -1e9; for (let t = 0; t < len; t++) if (patt[t]) { if (t - last <= G) for (let u = last + 1; u < t; u++) closed[u] = 1; closed[t] = 1; last = t; }
    const keep = new Uint8Array(len); let a = -1;
    for (let t = 0; t <= len; t++) { if (t < len && closed[t]) { if (a < 0) a = t; } else if (a >= 0) { let n = 0; for (let u = a; u < t; u++) n += patt[u]; if (t - a >= minRun && n >= 0.3 * (t - a)) keep.fill(1, a, t); a = -1; } }
    return keep;
  };
  const eraseRow = (y, side) => { const keep = keepRuns(side, y, w, (x) => { for (let d = -th; d <= th; d++) { const yy = y + d; if (yy >= 0 && yy < h && ink[yy * w + x]) return 1; } return 0; });
    for (let d = -th; d <= th; d++) { const yy = y + d; if (yy < 0 || yy >= h) continue; for (let x = 0; x < w; x++) if (!keep || !keep[x]) { ink[yy * w + x] = 0; col[yy * w + x] = 0; } } };
  const eraseCol = (x, side) => { const keep = keepRuns(side, x, h, (y) => { for (let d = -th; d <= th; d++) { const xx = x + d; if (xx >= 0 && xx < w && ink[y * w + xx]) return 1; } return 0; });
    for (let d = -th; d <= th; d++) { const xx = x + d; if (xx < 0 || xx >= w) continue; for (let y = 0; y < h; y++) if (!keep || !keep[y]) { ink[y * w + xx] = 0; col[y * w + xx] = 0; } } };
  // only erase where the band is mostly inked on this page (frame present here)
  const rowCov = (y) => { let c = 0; for (let x = 0; x < w; x++) c += ink[y * w + x]; return c / w; };
  const colCov = (x) => { let c = 0; for (let y = 0; y < h; y++) c += ink[y * w + x]; return c / h; };
  const present = {};
  if (y0 !== null) { let m = 0; for (let d = -2; d <= 2; d++) m = Math.max(m, y0 + d >= 0 ? rowCov(y0 + d) : 0); present.top = m > 0.3; }
  if (y1 !== null) { let m = 0; for (let d = -2; d <= 2; d++) m = Math.max(m, y1 + d < h ? rowCov(y1 + d) : 0); present.bottom = m > 0.3; }
  if (x0 !== null) { let m = 0; for (let d = -2; d <= 2; d++) m = Math.max(m, x0 + d >= 0 ? colCov(x0 + d) : 0); present.left = m > 0.3; }
  if (x1 !== null) { let m = 0; for (let d = -2; d <= 2; d++) m = Math.max(m, x1 + d < w ? colCov(x1 + d) : 0); present.right = m > 0.3; }
  // corner crosses (coloured ink within 4mm of frame corners) first, using coloured ink only
  const R = Math.round(4.5 * mm);
  for (const cx of [x0, x1]) for (const cy of [y0, y1]) if (cx !== null && cy !== null) for (let y = Math.max(0, cy - R); y <= Math.min(h - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(w - 1, cx + R); x++) if (col[y * w + x]) { ink[y * w + x] = 0; col[y * w + x] = 0; }
  if (present.top) eraseRow(y0, 'top'); if (present.bottom) eraseRow(y1, 'bottom'); if (present.left) eraseCol(x0, 'left'); if (present.right) eraseCol(x1, 'right');
  return { x0, x1, y0, y1, present };
}

// Decide the valid (trusted content) rectangle of a page: inside the frame when nothing is drawn outside it
function validRect(pg, masks, f) {
  const { w, h, dpi } = pg, ink = masks.ink, mm = dpi / 25.4, th = Math.max(1, Math.ceil((pg.frameThick || 2) / 2)) + 1;
  const full = { x0: Math.round(0.6 * mm), y0: Math.round(0.6 * mm), x1: w - Math.round(0.6 * mm), y1: h - Math.round(0.6 * mm) };
  const hasAll = f.present.top && f.present.bottom && f.present.left && f.present.right;
  if (!hasAll) return { ...full, framed: false };
  let outside = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (ink[y * w + x] && (x < f.x0 - th || x > f.x1 + th || y < f.y0 - th || y > f.y1 + th)) outside++; }
  if (outside < 40) return { x0: f.x0 + th, y0: f.y0 + th, x1: f.x1 - th + 1, y1: f.y1 - th + 1, framed: true };
  return { ...full, framed: false };
}

function dilate(ink, w, h) { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!ink[y * w + x]) continue; for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx >= 0 && xx < w) o[yy * w + xx] = 1; } } } return o; }

// per side: fraction of sheets that have ink at each position along the frame band (before anything is erased)
function bandTemplates(prepped, cons) {
  const n = prepped.length; if (n < 3) return null; const { w, h } = prepped[0].pg;
  if (prepped.some(p => p.pg.w !== w || p.pg.h !== h)) return null;
  const th = Math.max(1, Math.ceil((cons.thick || 2) / 2)), T = {};
  const mk = (side, len, at) => { if (cons[side] === null) return; const a = new Float32Array(len);
    for (const p of prepped) for (let t = 0; t < len; t++) { let v = 0; for (let d = -th; d <= th && !v; d++) v = at(p.ink, t, d); if (v) a[t] += 1 / n; } T[side] = a; };
  mk('left', h, (ink, t, d) => { const x = cons.left + d; return x >= 0 && x < w ? ink[t * w + x] : 0; });
  mk('right', h, (ink, t, d) => { const x = w - 1 - cons.right + d; return x >= 0 && x < w ? ink[t * w + x] : 0; });
  mk('top', w, (ink, t, d) => { const y = cons.top + d; return y >= 0 && y < h ? ink[y * w + t] : 0; });
  mk('bottom', w, (ink, t, d) => { const y = h - 1 - cons.bottom + d; return y >= 0 && y < h ? ink[y * w + t] : 0; });
  return T;
}
function preparePages(pages) {
  // p.ink / p.col = everything printed (used for seam matching: frames and labels help the sheets line up).
  // p.cl / p.clcol = the cleaned copy (frame lines, corner marks, sheet furniture removed) that goes into the output.
  const prepped = pages.map(pg => ({ pg, ...toMasks(pg) }));
  const dpi = pages[0].dpi;
  const cands = prepped.map(p => frameCandidates(p.ink, p.pg.w, p.pg.h, dpi));
  const cons = consensusFrame(cands, dpi);
  const tmpl = bandTemplates(prepped, cons);
  for (const p of prepped) {
    p.pg.frameThick = cons.thick;
    p.cl = Uint8Array.from(p.ink); p.clcol = Uint8Array.from(p.col);
    const m = { ink: p.cl, col: p.clcol }, f = removeFrame(p.pg, m, cons, tmpl); p.frame = f; const vr = validRect(p.pg, m, f); p.validClean = vr; p.valid = { x0: 0, y0: 0, x1: p.pg.w, y1: p.pg.h, framed: vr.framed }; // matching uses the whole printed page (frames align sheets)
    p.dil = dilate(p.ink, p.pg.w, p.pg.h); p.dil2 = dilate(p.dil, p.pg.w, p.pg.h);
  }
  return { pages: prepped, frameConsensus: cons };
}
module.exports = { toMasks, preparePages, dilate };

// ---- boilerplate removal: things printed identically on many sheets (page-number boxes, watermark text, calibration square)
function components(ink, w, h) {
  const seen = new Uint8Array(w * h), out = [], st = [];
  for (let s = 0; s < ink.length; s++) {
    if (!ink[s] || seen[s]) continue; let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0; seen[s] = 1; st.length = 0; st.push(s);
    while (st.length) { const p = st.pop(); const x = p % w, y = (p / w) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const q = yy * w + xx; if (ink[q] && !seen[q]) { seen[q] = 1; st.push(q); } } } }
    out.push({ seed: s, x0, y0, x1, y1, n });
  }
  return out;
}
function eraseComp(ink, w, h, seed) { const st = [seed]; ink[seed] = 0; while (st.length) { const p = st.pop(); const x = p % w, y = (p / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const q = yy * w + xx; if (ink[q]) { ink[q] = 0; st.push(q); } } } }

function removeBoilerplate(prepped) {
  const P = prepped.pages, n = P.length, mm = P[0].pg.dpi / 25.4, zone = 32 * mm; let removed = 0;
  const snap = n >= 3 ? P.map(p => p.ink) : null; // the repeat template is built from the untouched sheets
  const comps = P.map(p => components(p.cl, p.pg.w, p.pg.h));
  const periph = (c, w, h) => c.x0 < zone || c.y0 < zone || c.x1 > w - zone || c.y1 > h - zone;
  const q = 1.5 * mm, key = (c) => `${Math.round(c.x0 / q)}|${Math.round(c.y0 / q)}|${Math.round((c.x1 - c.x0) / q)}|${Math.round((c.y1 - c.y0) / q)}`;
  const buckets = new Map();
  comps.forEach((cs, pi) => cs.forEach(c => { if (c.n < 4 || !periph(c, P[pi].pg.w, P[pi].pg.h) || Math.max(c.x1 - c.x0, c.y1 - c.y0) > 120 * mm) return; const k = key(c); let b = buckets.get(k); if (!b) buckets.set(k, b = new Set()); b.add(pi); }));
  const minPages = Math.max(3, Math.ceil(0.5 * n));
  const boxes = [];
  comps.forEach((cs, pi) => cs.forEach(c => {
    if (c.n < 4 || !periph(c, P[pi].pg.w, P[pi].pg.h) || Math.max(c.x1 - c.x0, c.y1 - c.y0) > 120 * mm) return;
    const [a, b, d, e] = key(c).split('|').map(Number); let cnt = 0;
    for (const da of [-1, 0, 1]) for (const db of [-1, 0, 1]) for (const dd of [-1, 0, 1]) for (const de of [-1, 0, 1]) { const bk = buckets.get(`${a + da}|${b + db}|${d + dd}|${e + de}`); if (bk) cnt += bk.has(pi) ? 0 : 0; }
    const s = new Set(); for (const da of [-1, 0, 1]) for (const db of [-1, 0, 1]) { const bk = buckets.get(`${a + da}|${b + db}|${d}|${e}`); if (bk) for (const x of bk) s.add(x); }
    if (s.size >= minPages) { eraseComp(P[pi].cl, P[pi].pg.w, P[pi].pg.h, c.seed); boxes.push([pi, c]); removed++; }
  }));
  // anything inside a removed box (the page-number digits) goes too
  for (const [pi, bx] of boxes) { if (bx.x1 - bx.x0 < 6 * mm) continue; const p = P[pi], { w, h } = p.pg; for (const c of comps[pi]) if (c !== bx && c.x0 >= bx.x0 && c.x1 <= bx.x1 && c.y0 >= bx.y0 && c.y1 <= bx.y1 && p.cl[c.seed]) { eraseComp(p.cl, w, h, c.seed); removed++; } }
  // 5 x 5 cm calibration square (+ its label) on any page
  for (let pi = 0; pi < n; pi++) for (const c of comps[pi]) { const w = (c.x1 - c.x0 + 1) / mm, h = (c.y1 - c.y0 + 1) / mm; if (Math.abs(w - 50) < 1.6 && Math.abs(h - 50) < 1.6 && c.n < 3 * 4 * 50 * mm * 0.5 + 400 * mm && P[pi].cl[c.seed]) { // hollow square: centre empty
      const p = P[pi]; const cx = Math.round((c.x0 + c.x1) / 2), cy = Math.round((c.y0 + c.y1) / 2); let inner = 0; for (let dy = -3; dy <= 3; dy++) inner += p.cl[(cy + dy) * p.pg.w + cx] ? 1 : 0;
      if (inner < 7) { for (const c2 of comps[pi]) if (c2.x0 >= c.x0 && c2.x1 <= c.x1 && c2.y0 >= c.y0 && c2.y1 <= c.y1 && p.cl[c2.seed]) eraseComp(p.cl, p.pg.w, p.pg.h, c2.seed); removed++; } } }
  // pixel template: sheet furniture printed at the same place on most sheets (page-number boxes whose digits differ, headers).
  // Hollow boxes of the template take everything inside them (the digits) with them.
  if (n >= 3) { const { w, h } = P[0].pg; if (P.every(p => p.pg.w === w && p.pg.h === h)) {
    const cnt = new Uint8Array(w * h), need = Math.max(3, Math.ceil(0.5 * n)), z = Math.round(32 * mm);
    for (let pi = 0; pi < n; pi++) { const sk = snap[pi]; for (let y = 0; y < h; y++) { const edgeY = y < z || y >= h - z; for (let x = 0; x < w; x++) if (sk[y * w + x] && (edgeY || x < z || x >= w - z)) cnt[y * w + x]++; } }
    const tm = new Uint8Array(w * h); let any = 0; for (let i = 0; i < tm.length; i++) if (cnt[i] >= need) { tm[i] = 1; any++; }
    if (any) {
      const tc = components(tm, w, h);
      for (const c of tc) { const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1; if (c.n < 12) continue;
        const box = cw >= 6 * mm && ch >= 3 * mm && cw <= 80 * mm && ch <= 40 * mm && c.n < 0.3 * cw * ch; // hollow outline (thick strokes included), not a filled blob
        for (const p of P) { if (box) { for (let y = Math.max(0, c.y0 - 2); y <= Math.min(h - 1, c.y1 + 2); y++) for (let x = Math.max(0, c.x0 - 2); x <= Math.min(w - 1, c.x1 + 2); x++) if (p.cl[y * w + x]) { p.cl[y * w + x] = 0; removed++; } } } }
      for (const p of P) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (p.cl[i] && (tm[i] || tm[i - 1] || tm[i + 1] || tm[i - w] || tm[i + w])) { p.cl[i] = 0; removed++; } }
      // labels whose characters differ per sheet ("第 3 页"): cluster the repeated pixels, then clear the whole cluster area
      const R = Math.max(2, Math.round(2.5 * mm)), dm = new Uint8Array(w * h), rowRun = new Int32Array(w * h);
      for (let y = 0; y < h; y++) { let last = -1e9; for (let x = 0; x < w; x++) { if (tm[y * w + x]) last = x; if (x - last <= R) rowRun[y * w + x] = 1; } last = 1e9; for (let x = w - 1; x >= 0; x--) { if (tm[y * w + x]) last = x; if (last - x <= R) rowRun[y * w + x] = 1; } }
      for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { if (rowRun[y * w + x]) last = y; if (y - last <= R) dm[y * w + x] = 1; } last = 1e9; for (let y = h - 1; y >= 0; y--) { if (rowRun[y * w + x]) last = y; if (last - y <= R) dm[y * w + x] = 1; } }
      for (const c of components(dm, w, h)) { const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1; if (cw > 70 * mm || ch > 25 * mm || cw < 4 * mm) continue;
        let tn = 0; for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) tn += tm[y * w + x]; if (tn < 40) continue;
        const pad = Math.round(1.2 * mm);
        for (const p of P) for (let y = Math.max(0, c.y0 + R - pad); y <= Math.min(h - 1, c.y1 - R + pad); y++) for (let x = Math.max(0, c.x0 + R - pad); x <= Math.min(w - 1, c.x1 - R + pad); x++) if (p.cl[y * w + x]) { p.cl[y * w + x] = 0; removed++; } }
    } } }
  return removed;
}
module.exports.removeBoilerplate = removeBoilerplate;

// ---- one-off furniture: the 5 x 5 cm test box (dashed outline, so found on a slightly dilated copy) and "页码: r-c" cards
function removeOneOffs(prepped) {
  const P = prepped.pages, mm = P[0].pg.dpi / 25.4; let removed = 0;
  const clearBox = (p, x0, y0, x1, y1) => { const { w, h } = p.pg; for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) if (p.cl[y * w + x]) { p.cl[y * w + x] = 0; removed++; } };
  for (const p of P) {
    const { w, h } = p.pg;
    // 1. dashed 5cm test box: dilated components (gap of a dash <= ~2mm) of 50 +- 3mm each way with sparse interior
    const d = new Uint8Array(w * h), r = Math.max(2, Math.round(1.5 * mm));
    const src = p.cl; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (src[y * w + x]) { for (let dy = -r; dy <= r; dy += 1) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -r; dx <= r; dx += 1) { const xx = x + dx; if (xx >= 0 && xx < w) d[yy * w + xx] = 1; } } }
    for (const c of components(d, w, h)) { const cw = (c.x1 - c.x0 + 1 - 2 * r) / mm, ch = (c.y1 - c.y0 + 1 - 2 * r) / mm;
      if (Math.abs(cw - 50) > 3 || Math.abs(ch - 50) > 3) continue;
      // outline only: the middle band of the box (outside text) must be empty on the sides, and the box must be at the page margin region
      let n = 0, area = 0; for (let y = c.y0 + r; y <= c.y1 - r; y++) for (let x = c.x0 + r; x <= c.x1 - r; x++) { area++; n += src[y * w + x]; }
      if (n < 0.25 * area && n > 20) clearBox(p, c.x0 + r - 2, c.y0 + r - 2, c.x1 - r + 2, c.y1 - r + 2); }
    // 2. "页码: r-c" card (title, page number, account lines) placed relative to the page-number text
    for (const t of p.pg.texts || []) if (/^页码\s*[:：]/.test(t.str) || /^页码$/.test(t.str)) {
      const sc = p.pg.dpi / 150; clearBox(p, Math.round(t.x - 56 * mm), Math.round(t.y - 11 * mm), Math.round(t.x + 30 * mm), Math.round(t.y + 26 * mm)); }
  }
  return removed;
}
module.exports.removeOneOffs = removeOneOffs;
