// Seam matching + grid inference between rendered pattern pages.
// Hypothesis testing: every plausible (leading/trailing excluded pages, rows x cols, row/column-major) layout is scored by how well
// the lines crossing each adjacent pair's seam continue; the overlap width is searched per axis (0 .. maxOverlap, 0 = pages that abut).

function axisInfo(p, axis) { // axis 1 = H (A left of B), 0 = V (A above B)
  const { w, h } = p.pg, v = p.valid;
  return axis === 1
    ? { lo: v.x0, hi: v.x1, c0: v.y0, c1: v.y1, ink: (c, k) => p.ink[k * w + c], dil: (c, k) => p.dil2[k * w + c] }
    : { lo: v.y0, hi: v.y1, c0: v.x0, c1: v.x1, ink: (c, k) => p.ink[c * w + k], dil: (c, k) => p.dil2[c * w + k] };
}
// centres of ink runs on the outermost lines of the valid area ('hi' for the A side, 'lo' for the B side); runs longer than 28px
// (a line lying in the edge) are ignored
function edgeRuns(p, axis, side) {
  const a = axisInfo(p, axis), cA = side === 'hi' ? a.hi - 1 : a.lo, cB = side === 'hi' ? a.hi - 2 : a.lo + 1, out = []; let s = -1;
  for (let k = a.c0; k <= a.c1; k++) {
    const on = k < a.c1 && (a.ink(cA, k) || a.ink(cB, k));
    if (on) { if (s < 0) s = k; } else if (s >= 0) { if (k - s <= 28) out.push((s + k - 1) / 2); s = -1; }
  }
  return out;
}
function seamEval(A, B, axis, ow, dy, RA, RB) {
  const a = axisInfo(A, axis), b = axisInfo(B, axis);
  const colB = Math.min(b.hi - 1, b.lo + ow), colA = Math.max(a.lo, a.hi - 1 - ow);
  let nA = 0, hA = 0, nB = 0, hB = 0;
  for (const k of RA) { const kb = Math.round(k - dy); if (kb < b.c0 || kb >= b.c1) continue; nA++; if (b.dil(colB, kb)) hA++; }
  for (const k of RB) { const ka = Math.round(k + dy); if (ka < a.c0 || ka >= a.c1) continue; nB++; if (a.dil(colA, ka)) hB++; }
  return { nA, nB, hA, hB };
}
function contrib(e) {
  const n = e.nA + e.nB; if (n === 0) return { c: 0, f: null, n };
  const f = (e.hA + e.hB) / n;
  if (e.nA === 0 || e.nB === 0) { const m = Math.max(e.nA, e.nB); return { c: -0.25 * Math.min(m, 4) * (1 - f), f, n }; }
  return { c: (f - 0.5) * 2 * Math.min(Math.sqrt(n), 4), f, n };
}
function stripScore(A, B, axis, ow, dy) {
  const a = axisInfo(A, axis), b = axisInfo(B, axis); let nA = 0, hA = 0, nB = 0, hB = 0;
  for (let t = 0; t < ow; t++) {
    const ca = a.hi - ow + t, cb = b.lo + t;
    for (let k = a.c0; k < a.c1; k++) { const kb = k - dy; if (kb < b.c0 || kb >= b.c1) continue; if (a.ink(ca, k)) { nA++; if (b.dil(cb, kb)) hA++; } }
    for (let k = b.c0; k < b.c1; k++) { const ka = k + dy; if (ka < a.c0 || ka >= a.c1) continue; if (b.ink(cb, k)) { nB++; if (a.dil(ca, ka)) hB++; } }
  }
  return nA < 25 || nB < 25 ? null : (hA / nA + hB / nB) / 2;
}

class SeamCache {
  constructor(pages, maxOw, dyMax) { this.pages = pages; this.maxOw = maxOw; this.dyMax = dyMax; this.runs = new Map(); this.res = new Map(); }
  r(i, axis, side) { const k = `${i}:${axis}:${side}`; if (!this.runs.has(k)) this.runs.set(k, edgeRuns(this.pages[i], axis, side)); return this.runs.get(k); }
  // best over dy for a given ow (edge based)
  at(i, j, axis, ow) {
    const key = `${i}:${j}:${axis}:${ow}`; let v = this.res.get(key); if (v) return v;
    const RA = this.r(i, axis, 'hi'), RB = this.r(j, axis, 'lo'); let best = null;
    if (RA.length + RB.length === 0) best = { c: 0, f: null, n: 0, dy: 0 };
    else for (let dy = -this.dyMax; dy <= this.dyMax; dy++) { const e = seamEval(this.pages[i], this.pages[j], axis, ow, dy, RA, RB), c = contrib(e); if (!best || c.c > best.c) best = { ...c, dy }; }
    this.res.set(key, best); return best;
  }
}

function hypotheses(n) {
  const out = [];
  for (let lead = 0; lead <= Math.min(3, n - 2); lead++) for (let trail = 0; trail <= Math.min(2, n - lead - 2); trail++) {
    const m = n - lead - trail;
    for (let r = 1; r <= m; r++) if (m % r === 0) { const c = m / r; for (const colMajor of [true, false]) { if (r === 1 || c === 1) { if (!colMajor) continue; } out.push({ lead, trail, rows: r, cols: c, colMajor }); } }
  }
  return out;
}
function cellsOf(h) {
  const cells = Array.from({ length: h.rows }, () => new Array(h.cols).fill(-1));
  for (let k = 0; k < h.rows * h.cols; k++) { const r = h.colMajor ? k % h.rows : Math.floor(k / h.cols), c = h.colMajor ? Math.floor(k / h.rows) : k % h.cols; cells[r][c] = h.lead + k; }
  return cells;
}

function evalHypothesis(cache, h, owRangeH, owRangeV) {
  const cells = cellsOf(h); const pairsH = [], pairsV = [];
  for (let r = 0; r < h.rows; r++) for (let c = 0; c < h.cols; c++) { if (c + 1 < h.cols) pairsH.push([cells[r][c], cells[r][c + 1]]); if (r + 1 < h.rows) pairsV.push([cells[r][c], cells[r + 1][c]]); }
  const best = (pairs, axis, range) => {
    if (!pairs.length) return { ow: 0, total: 0 };
    let b = null;
    for (const ow of range) { let t = 0; for (const [i, j] of pairs) t += cache.at(i, j, axis, ow).c; const tt = t - 0.01 * ow; if (!b || tt > b.total + 1e-9) b = { ow, total: tt, raw: t }; }
    return b;
  };
  const H = best(pairsH, 1, owRangeH), V = best(pairsV, 0, owRangeV);
  const info = (pairs, axis, ow) => pairs.map(([i, j]) => ({ i, j, axis, ow, ...cache.at(i, j, axis, ow) }));
  const seams = [...info(pairsH, 1, H.ow), ...info(pairsV, 0, V.ow)];
  const strong = seams.filter(s => s.f !== null && s.f >= 0.75).length, evid = seams.filter(s => s.n > 0).length, wrong = seams.filter(s => s.n > 0 && s.f < 0.5).length;
  return { h, cells, total: (H.raw ?? 0) + (V.raw ?? 0) - 0.4 * (h.lead + h.trail), owH: H.ow, owV: V.ow, seams, strong, evid, wrong, adj: seams.length };
}

/** Automatic recognition. */
function inferLayout(prepped, opts = {}) {
  const pages = prepped.pages, n = pages.length, mm = pages[0].pg.dpi / 25.4;
  const maxOw = Math.round((opts.maxOverlapMm || 25) * mm), dyMax = Math.round(1.0 * mm);
  const cache = new SeamCache(pages, maxOw, dyMax);
  const range = []; for (let o = 0; o <= maxOw; o++) range.push(o);
  const hyps = hypotheses(n);
  const evals = hyps.map(h => evalHypothesis(cache, h, range, range));
  evals.sort((a, b) => b.total - a.total);
  const best = evals[0], second = evals.find(e => !(e.h.rows === best.h.rows && e.h.cols === best.h.cols && e.h.colMajor === best.h.colMajor && e.h.lead === best.h.lead && e.h.trail === best.h.trail && e.total <= best.total) ) && evals[1];
  const margin = second ? (best.total - second.total) / Math.max(1e-6, Math.abs(best.total)) : 1;
  const ok = best.strong >= Math.max(2, 0.4 * best.adj) && best.wrong <= Math.max(0, Math.floor(0.1 * best.evid)) && margin > 0.1;
  const confidence = Math.max(0, Math.min(1, (best.strong / Math.max(1, best.adj)) * (1 - best.wrong / Math.max(1, best.evid)) * Math.min(1, margin * 4)));
  return { ok, confidence, margin, best, second, hyps: evals.slice(0, 5), grid: { rows: best.h.rows, cols: best.h.cols, cells: best.cells }, excluded: [...Array(best.h.lead).keys(), ...Array.from({ length: best.h.trail }, (_, k) => n - 1 - k)], overlapPx: { H: best.owH, V: best.owV }, cache };
}

// given a chosen grid (auto or manual) compute page origins in global px: seam offsets from best dy per seam, ow per axis
function layoutOrigins(prepped, grid, ow, cache) {
  const pages = prepped.pages, { rows, cols, cells } = grid; const origin = new Array(pages.length).fill(null);
  const stepOf = (i, axis, o) => axis === 1 ? pages[i].valid.x1 - o - pages[i + 0].valid.x0 : 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = cells[r][c]; if (i < 0) continue; let x, y;
    if (c === 0 && r === 0) { x = 0; y = 0; }
    else if (c > 0 && cells[r][c - 1] >= 0) { const a = cells[r][c - 1], A = origin[a], s = cache ? cache.at(a, i, 1, ow.H) : { dy: 0 }; x = A.x + pages[a].valid.x1 - ow.H - pages[i].valid.x0; y = A.y + (s.n ? s.dy : 0); if (r > 0 && cells[r - 1][c] >= 0 && origin[cells[r - 1][c]]) { /* keep horizontal-derived y but average with vertical */ } }
    else if (r > 0 && cells[r - 1][c] >= 0) { const a = cells[r - 1][c], A = origin[a], s = cache ? cache.at(a, i, 0, ow.V) : { dy: 0 }; y = A.y + pages[a].valid.y1 - ow.V - pages[i].valid.y0; x = A.x + (s.n ? s.dy : 0); }
    else { x = 0; y = 0; }
    // vertical seam refines x when the horizontal one had no evidence
    if (r > 0 && cells[r - 1][c] >= 0 && origin[cells[r - 1][c]]) { const a = cells[r - 1][c], A = origin[a]; y = A.y + pages[a].valid.y1 - ow.V - pages[i].valid.y0; if (c === 0 || !(cache && cache.at(cells[r][c - 1], i, 1, ow.H).n)) { const s = cache ? cache.at(a, i, 0, ow.V) : { dy: 0 }; x = A.x + (s.n ? s.dy : 0) + (c > 0 && cells[r][c - 1] >= 0 ? 0 : 0); } }
    origin[i] = { x, y };
  }
  return origin;
}

// Refine the per-axis overlap (and per-seam shift) with full strip comparison; also tests the "frames coincide" geometry.
function refineOverlap(prepped, grid, ow0, cache, axis) {
  const pages = prepped.pages, { rows, cols, cells } = grid, mm = pages[0].pg.dpi / 25.4, fr = prepped.frameConsensus;
  const pairs = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (axis === 1 && c + 1 < cols) pairs.push([cells[r][c], cells[r][c + 1]]); if (axis === 0 && r + 1 < rows) pairs.push([cells[r][c], cells[r + 1][c]]); }
  const P = pairs.filter(([a, b]) => a >= 0 && b >= 0); if (!P.length) return { ow: ow0, dys: new Map(), score: null };
  const p0 = pages[P[0][0]], v = p0.valid, pg = p0.pg;
  let coincide = null;
  if (axis === 1 && fr.left !== null && fr.right !== null) coincide = (v.x1 - v.x0) - (pg.w - 1) + fr.right + fr.left;
  if (axis === 0 && fr.top !== null && fr.bottom !== null) coincide = (v.y1 - v.y0) - (pg.h - 1) + fr.bottom + fr.top;
  const cands = new Set(); const lo = Math.max(0, Math.round(ow0 - 6 * mm)), hi = Math.round(ow0 + 6 * mm);
  for (let o = lo; o <= hi; o++) cands.add(o); if (coincide !== null && coincide >= 0) cands.add(Math.round(coincide));
  const evalOw = (ow) => { let sum = 0, cnt = 0; const dys = new Map();
    for (const [a, b] of P) { let best = null; for (let dy = -2; dy <= 2; dy++) { const s = ow >= 3 ? stripScore(pages[a], pages[b], axis, ow, dy) : null; if (s !== null && (!best || s > best.s)) best = { s, dy }; } if (best) { sum += best.s; cnt++; dys.set(a + ':' + b, best.dy); } }
    return { ow, mean: cnt ? sum / cnt : null, cnt, dys }; };
  let best = null, atCoin = null;
  for (const o of [...cands].sort((a, b) => a - b)) { const e = evalOw(o); if (e.mean === null) continue; if (!best || e.mean > best.mean + 1e-9) best = e; if (coincide !== null && o === Math.round(coincide)) atCoin = e; }
  if (!best) return { ow: coincide !== null && coincide >= 0 ? Math.round(coincide) : ow0, dys: new Map(), score: null, coincide };
  if (atCoin && atCoin.mean >= best.mean - 0.04) best = atCoin;
  return { ow: best.ow, dys: best.dys, score: best.mean, coincide, usedCoincide: best === atCoin };
}
module.exports = { refineOverlap, inferLayout, layoutOrigins, cellsOf, SeamCache, stripScore };
