const { planFromLabels } = require('./p2p_labels');
const { preparePages, removeBoilerplate, removeOneOffs } = require('./p2p_prep');
const { inferLayout, SeamCache, refineOverlap, cellsOf } = require('./p2p_match');
const { traceBitmap } = require('./p2p_trace');
const { writePlt } = require('./pltwrite');

function originsFor(pages, grid, ow, cache, dys) {
  const dyOf = (a, i, axis) => { const m = dys && dys[axis]; if (m && m.has(a + ':' + i)) return m.get(a + ':' + i); const s = cache.at(a, i, axis, axis ? ow.H : ow.V); return s.n ? s.dy : 0; };
  const { rows, cols, cells } = grid, origin = new Array(pages.length).fill(null);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = cells[r][c]; if (i < 0) continue;
    const L = c > 0 ? cells[r][c - 1] : -1, T = r > 0 ? cells[r - 1][c] : -1;
    let x = 0, y = 0;
    const sh = L >= 0 && origin[L] ? { dy: dyOf(L, i, 1), n: 1 } : null, sv = T >= 0 && origin[T] ? { dy: dyOf(T, i, 0), n: 1 } : null;
    if (sh) { x = origin[L].x + pages[L].valid.x1 - ow.H - pages[i].valid.x0; y = origin[L].y + (sh.n ? sh.dy : 0); }
    if (sv) { y = origin[T].y + pages[T].valid.y1 - ow.V - pages[i].valid.y0; if (!sh) x = origin[T].x + (sv.n ? sv.dy : 0); }
    if (!sh && !sv) { // first cell or isolated: continue the stride of the row/col
      const prevRow = r > 0 ? cells[r - 1].find(k => k >= 0 && origin[k]) : -1, prevCol = c > 0 ? cells.map(rw => rw[c - 1]).find(k => k >= 0 && origin[k]) : -1;
      if (prevCol >= 0 && prevCol !== undefined) { x = origin[prevCol].x + pages[prevCol].valid.x1 - ow.H - pages[i].valid.x0; y = origin[prevCol].y; }
      if (prevRow >= 0 && prevRow !== undefined) { y = origin[prevRow].y + pages[prevRow].valid.y1 - ow.V - pages[i].valid.y0; if (prevCol === undefined || prevCol < 0) x = origin[prevRow].x; }
    }
    origin[i] = { x, y };
  }
  return origin;
}

/** Compose the pages into one bitmap (1 = ink). Returns {bm,W,H,dpi} in global px. */
function compose(prepped, grid, ow, cache, dys, copts = {}) {
  const pages = prepped.pages, { rows, cols, cells } = grid, dpi = pages[0].pg.dpi;
  const origin = originsFor(pages, grid, ow, cache, dys);
  const G = (i) => ({ x0: origin[i].x + pages[i].valid.x0, y0: origin[i].y + pages[i].valid.y0, x1: origin[i].x + pages[i].valid.x1, y1: origin[i].y + pages[i].valid.y1 });
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9; const rect = {}, rectOut = {};
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = cells[r][c]; if (i < 0) continue; const g = G(i); rect[i] = g; }
  // keepOuter: the outermost ring of paper margin (outside the frame) is kept on the outer sides of the assembled pattern
  const has = (r, c) => r >= 0 && c >= 0 && r < rows && c < cols && cells[r][c] >= 0, edge = Math.round(0.6 * dpi / 25.4);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = cells[r][c]; if (i < 0) continue; const g = { ...rect[i] }, o = origin[i], p = pages[i];
    if ((copts.keepOuter || copts.keepAll) && p.valid.framed) { if (!has(r, c - 1)) g.x0 = o.x + edge; if (!has(r, c + 1)) g.x1 = o.x + p.pg.w - edge; if (!has(r - 1, c)) g.y0 = o.y + edge; if (!has(r + 1, c)) g.y1 = o.y + p.pg.h - edge; }
    rectOut[i] = g; minX = Math.min(minX, g.x0); minY = Math.min(minY, g.y0); maxX = Math.max(maxX, g.x1); maxY = Math.max(maxY, g.y1); }
  const W = Math.ceil(maxX - minX) + 4, H = Math.ceil(maxY - minY) + 4, bm = new Uint8Array(W * H), offX = 2 - minX, offY = 2 - minY;
  const gaps = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = cells[r][c]; if (i < 0) continue; const g = rect[i], go = rectOut[i]; let ox0 = go.x0, ox1 = go.x1, oy0 = go.y0, oy1 = go.y1;
    const Lr = c > 0 && cells[r][c - 1] >= 0 ? rect[cells[r][c - 1]] : null, Rr = c + 1 < cols && cells[r][c + 1] >= 0 ? rect[cells[r][c + 1]] : null;
    const Tr = r > 0 && cells[r - 1][c] >= 0 ? rect[cells[r - 1][c]] : null, Br = r + 1 < rows && cells[r + 1][c] >= 0 ? rect[cells[r + 1][c]] : null;
    if (Lr) ox0 = (Lr.x1 + g.x0) / 2; if (Rr) ox1 = (g.x1 + Rr.x0) / 2; if (Tr) oy0 = (Tr.y1 + g.y0) / 2; if (Br) oy1 = (g.y1 + Br.y0) / 2;
    const p = pages[i], src = copts.keepAll ? p.ink : p.cl, w = p.pg.w, X0 = Math.round(ox0), X1 = Math.round(ox1), Y0 = Math.round(oy0), Y1 = Math.round(oy1);
    for (let gy = Y0; gy < Y1; gy++) { const py = gy - origin[i].y; if (py < 0 || py >= p.pg.h) continue; const by = Math.round(gy + offY);
      for (let gx = X0; gx < X1; gx++) { const px = gx - origin[i].x; if (px < 0 || px >= w) continue; if (src[Math.round(py) * w + Math.round(px)]) bm[by * W + Math.round(gx + offX)] = 1; } }
    // bridge gaps (frame band removed between abutting pages): connect ink on both sides of a seam
    const bridge = (A, B, horiz) => { if (!A || !B) return; };
  }
  // seam gaps: pages whose valid rects do not touch leave a thin empty band; connect ink across it
  const connect = (a, b, horiz) => {
    const A = rect[a], B = rect[b]; const gap = horiz ? B.x0 - A.x1 : B.y0 - A.y1; if (gap <= 0 || gap > 12) return;
    const x0 = horiz ? Math.round(A.x1 - 1 + offX) : 0, x1 = horiz ? Math.round(B.x0 + offX) : 0, y0 = horiz ? 0 : Math.round(A.y1 - 1 + offY), y1 = horiz ? 0 : Math.round(B.y0 + offY);
    const lo = horiz ? Math.round(Math.max(A.y0, B.y0) + offY) : Math.round(Math.max(A.x0, B.x0) + offX), hi = horiz ? Math.round(Math.min(A.y1, B.y1) + offY) : Math.round(Math.min(A.x1, B.x1) + offX);
    const at = (u, v) => horiz ? bm[v * W + u] : bm[u * W + v]; // u along seam axis? helper below
    for (let t = lo; t < hi; t++) {
      const ia = horiz ? bm[t * W + x0] : bm[y0 * W + t], ib = horiz ? bm[t * W + x1] : bm[y1 * W + t];
      if (!ia) continue; // find partner within +-3px on the far side
      for (let d = 0; d <= 3; d++) for (const s of d ? [-d, d] : [0]) { const tt = t + s; if (tt < lo || tt >= hi) continue; const v = horiz ? bm[tt * W + x1] : bm[y1 * W + tt]; if (v) {
        const n = Math.max(horiz ? x1 - x0 : y1 - y0, 1); for (let k = 0; k <= n; k++) { const u = k / n; if (horiz) bm[Math.round(t + (tt - t) * u) * W + Math.round(x0 + (x1 - x0) * u)] = 1; else bm[Math.round(y0 + (y1 - y0) * u) * W + Math.round(t + (tt - t) * u)] = 1; }
        d = 99; break; } }
    }
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = cells[r][c]; if (i < 0) continue; if (c + 1 < cols && cells[r][c + 1] >= 0) connect(i, cells[r][c + 1], true); if (r + 1 < rows && cells[r + 1][c] >= 0) connect(i, cells[r + 1][c], false); }
  return { bm, W, H, dpi, origin };
}

function removeSpecks(bm, W, H, minPx) { // drop connected components smaller than minPx
  const seen = new Uint8Array(bm.length), st = [];
  for (let s = 0; s < bm.length; s++) { if (!bm[s] || seen[s]) continue; const comp = [s]; seen[s] = 1; st.length = 0; st.push(s);
    while (st.length) { const p = st.pop(); const x = p % W, y = (p / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (bm[q] && !seen[q]) { seen[q] = 1; comp.push(q); st.push(q); } } }
    if (comp.length < minPx) for (const q of comp) bm[q] = 0; }
}

function prepare(pages, opts = {}) {
  const prepped = preparePages(pages);
  prepped.removedBoilerplate = opts.keepBoilerplate ? 0 : removeBoilerplate(prepped) + removeOneOffs(prepped);
  return prepped;
}
function widen(bm, W, H) {
  const src = Uint8Array.from(bm);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!bm[i] && (src[i - 1] || src[i + 1] || src[i - W] || src[i + W])) bm[i] = 1; }
}
function finish(prepped, layout, opts = {}) {
  const pages = prepped.pages, dpi = pages[0].pg.dpi, mm = dpi / 25.4, grid = layout.grid, ow = layout.overlapPx;
  const cache = layout.cache || new SeamCache(pages, Math.round(25 * mm), Math.round(mm));
  const rh = layout.lock ? { ow: ow.H, dys: null } : refineOverlap(prepped, grid, ow.H, cache, 1), rv = layout.lock ? { ow: ow.V, dys: null } : refineOverlap(prepped, grid, ow.V, cache, 0);
  const ow2 = { H: rh.ow, V: rv.ow }; layout.refined = { H: rh, V: rv };
  const comp = compose(prepped, grid, ow2, cache, { 1: rh.dys, 0: rv.dys }, { keepOuter: !!opts.keepOuter, keepAll: !!opts.keepAll });
  if (!opts.keepAll) removeSpecks(comp.bm, comp.W, comp.H, 2);
  // 1px-wide anti-aliased lines (pdf.js renders hairlines that way) have a staircase of 3-neighbour pixels that cuts them into
  // sub-minimum pieces during chain walking: give every line a 4-neighbour halo first (thinning gives it back)
  if (opts.widen) widen(comp.bm, comp.W, comp.H);
  const lines = traceBitmap(comp.bm, comp.W, comp.H, { smooth: 2, tolPx: 0.9 * mm / 3.94, minLenPx: 0.8 * mm });
  const lmm = lines.map(l => l.map(p => ({ x: p.x / mm, y: p.y / mm })));
  const heightMm = comp.H / mm;
  return { layout, ow2, lines: lmm, plt: writePlt(lmm, heightMm), widthMm: comp.W / mm, heightMm, comp };
}
function convert(pages, opts = {}) {
  const prepped = prepare(pages, opts);
  const layout = opts.layout || inferLayout(prepped, opts);
  return finish(prepped, layout, opts);
}

// Manual layout ("自动预划分" dialog): rows/cols/order/leading excluded pages + overlap between sheets in mm
function manualLayout(prepped, o) {
  const pages = prepped.pages, mm = pages[0].pg.dpi / 25.4, pg = pages[0].pg, v = pages[0].valid;
  const h = { lead: o.lead || 0, trail: o.trail || 0, rows: o.rows, cols: o.cols, colMajor: !!o.colMajor };
  const grid = { rows: h.rows, cols: h.cols, cells: cellsOf(h) };
  const toValid = (sheetMm, axis) => Math.max(0, Math.round(sheetMm * mm - (axis === 1 ? pg.w - (v.x1 - v.x0) : pg.h - (v.y1 - v.y0))));
  const cache = new SeamCache(pages, Math.round(25 * mm), Math.round(mm));
  return { ok: true, manual: true, lock: !!o.lock, confidence: 1, grid, overlapPx: { H: toValid(o.overlapHMm ?? 0, 1), V: toValid(o.overlapVMm ?? 0, 0) }, cache, excluded: [] };
}
// Layout from printed page labels: cells = grid of indexes into prepped.pages (-1 = blank sheet added by the system)
function labelLayout(prepped, cells, opts = {}) {
  const pages = prepped.pages, mm = pages[0].pg.dpi / 25.4, maxOw = Math.round((opts.maxOverlapMm || 25) * mm);
  const rows = cells.length, cols = cells[0].length, cache = new SeamCache(pages, maxOw, Math.round(1.0 * mm));
  const pairsH = [], pairsV = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = cells[r][c]; if (a < 0) continue; if (c + 1 < cols && cells[r][c + 1] >= 0) pairsH.push([a, cells[r][c + 1]]); if (r + 1 < rows && cells[r + 1][c] >= 0) pairsV.push([a, cells[r + 1][c]]); }
  const best = (pairs, axis) => { let b = null; for (let ow = 0; ow <= maxOw; ow++) { let t = 0; for (const [i, j] of pairs) t += cache.at(i, j, axis, ow).c; t -= 0.01 * ow; if (!b || t > b.t + 1e-9) b = { ow, t }; } return b ? b.ow : 0; };
  return { ok: true, labelled: true, confidence: 1, grid: { rows, cols, cells }, overlapPx: { H: best(pairsH, 1), V: best(pairsV, 0) }, cache, excluded: [] };
}
module.exports = { labelLayout, planFromLabels, convert, prepare, finish, compose, originsFor, manualLayout, preparePages, removeBoilerplate, inferLayout };
