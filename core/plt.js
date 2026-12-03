// HP-GL/PLT parser (port of core/plt.cpp). Units: 40 plotter units = 1 mm. Pure JS, no platform deps.
const IGNORED = new Set(('IN PS NP PC PW LT PG SP DF IW RO VS FS LA CT TL XT YT SI SR DI DR SL CS CC SA SS AP BP CP DC EC DP OP OI OS OE NR OH OW ES PB TD WU RF AF FT GC SM UC LO IP SC PE PT SV').split(' '));

function parseNumbers(s) {
  const out = [];
  const re = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
  let m;
  while ((m = re.exec(s))) out.push(parseFloat(m[0]));
  return out;
}

class Bounds {
  constructor() { this.minX = Infinity; this.minY = Infinity; this.maxX = -Infinity; this.maxY = -Infinity; }
  add(x, y) { if (x < this.minX) this.minX = x; if (x > this.maxX) this.maxX = x; if (y < this.minY) this.minY = y; if (y > this.maxY) this.maxY = y; }
  get w() { return this.maxX > this.minX ? this.maxX - this.minX : 0; }
  get h() { return this.maxY > this.minY ? this.maxY - this.minY : 0; }
}

/** @param {Uint8Array|string} input  @returns {{lines:{pen:number,pts:{x:number,y:number}[]}[], bounds:Bounds, unitsPerMm:number, penColors:Map, totalLengthMm:number, segmentCount:number, warnings:string[]}} */
function parsePlt(input) {
  let data;
  if (typeof input === 'string') data = input;
  else { let s = ''; const CH = 1 << 15; for (let i = 0; i < input.length; i += CH) s += String.fromCharCode.apply(null, input.subarray(i, i + CH)); data = s; } // latin1: GBK bytes only appear in LB text
  const doc = { lines: [], bounds: new Bounds(), unitsPerMm: 40, penColors: new Map(), totalLengthMm: 0, segmentCount: 0, warnings: [], unsupported: {} };
  const out = [];
  let penDown = false, relative = false, pen = 1, cx = 0, cy = 0, open = null;
  const closeLine = () => { if (open && open.pts.length >= 2) out.push(open); open = null; };
  const moveTo = (x, y) => {
    if (penDown) {
      if (!open) open = { pen, pts: [{ x: cx, y: cy }] };
      const l = open.pts[open.pts.length - 1];
      if (l.x !== x || l.y !== y) open.pts.push({ x, y });
    } else closeLine();
    cx = x; cy = y;
  };
  const drawCircle = (r) => {
    const pts = []; for (let k = 0; k <= 72; k++) { const a = 2 * Math.PI * k / 72; pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }); }
    closeLine(); out.push({ pen, pts });
  };
  const drawArc = (ccx, ccy, sweep, chord) => {
    const r = Math.hypot(cx - ccx, cy - ccy);
    if (r < 1e-9 || sweep === 0) return;
    const a0 = Math.atan2(cy - ccy, cx - ccx);
    const stepDeg = chord > 0 ? Math.min(chord, 2) : 2;
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) / stepDeg));
    for (let k = 1; k <= steps; k++) { const a = a0 + sweep * k / steps * Math.PI / 180; moveTo(ccx + r * Math.cos(a), ccy + r * Math.sin(a)); }
  };
  const drawArc3 = (x1, y1, x2, y2, chord) => {
    const x0 = cx, y0 = cy;
    const d = 2 * (x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1));
    if (Math.abs(d) < 1e-9) { moveTo(x1, y1); moveTo(x2, y2); return; }
    const s0 = x0 * x0 + y0 * y0, s1 = x1 * x1 + y1 * y1, s2 = x2 * x2 + y2 * y2;
    const ccx = (s0 * (y1 - y2) + s1 * (y2 - y0) + s2 * (y0 - y1)) / d, ccy = (s0 * (x2 - x1) + s1 * (x0 - x2) + s2 * (x1 - x0)) / d;
    const a0 = Math.atan2(y0 - ccy, x0 - ccx), a2 = Math.atan2(y2 - ccy, x2 - ccx);
    const ccw = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0) > 0;
    let sweep = a2 - a0;
    if (ccw) { while (sweep <= 0) sweep += 2 * Math.PI; } else { while (sweep >= 0) sweep -= 2 * Math.PI; }
    drawArc(ccx, ccy, sweep * 180 / Math.PI, chord);
  };
  let crMin = [0, 0, 0], crMax = [255, 255, 255];
  const norm = (v, k) => { const d = crMax[k] - crMin[k]; return d === 0 ? 0 : Math.min(1, Math.max(0, (v - crMin[k]) / d)); };

  const n = data.length; let i = 0, anyCmd = false;
  while (i < n) {
    const c = data.charCodeAt(i);
    if (c === 59 || c <= 32) { i++; continue; }
    if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122))) { i++; continue; }
    if (i + 1 >= n) break;
    const mn = data.substr(i, 2).toUpperCase();
    i += 2; anyCmd = true;
    if (mn === 'LB') { while (i < n && data.charCodeAt(i) !== 3) i++; if (i < n) i++; continue; }
    let j = data.indexOf(';', i); if (j < 0) j = n;
    const a = parseNumbers(data.substring(i, j));
    i = j < n ? j + 1 : j;
    if (mn === 'IN') { closeLine(); penDown = false; relative = false; cx = 0; cy = 0; }
    else if (mn === 'SP') { closeLine(); pen = a.length ? Math.trunc(a[0]) : 1; if (pen === 0) pen = 1; }
    else if (mn === 'PU' || mn === 'PD' || mn === 'PA' || mn === 'PR') {
      if (mn === 'PU') { closeLine(); penDown = false; }
      if (mn === 'PD') penDown = true;
      if (mn === 'PA') relative = false;
      if (mn === 'PR') relative = true;
      for (let k = 0; k + 1 < a.length; k += 2) { let x = a[k], y = a[k + 1]; if (relative) { x += cx; y += cy; } moveTo(x, y); }
    } else if (mn === 'CI') { if (a.length) drawCircle(a[0]); }
    else if (mn === 'AA' || mn === 'AR') { if (a.length >= 3) { let x = a[0], y = a[1]; if (mn === 'AR') { x += cx; y += cy; } drawArc(x, y, a[2], a.length > 3 ? a[3] : 0); } }
    else if (mn === 'AT' || mn === 'RT') { if (a.length >= 4) { let x1 = a[0], y1 = a[1], x2 = a[2], y2 = a[3]; if (mn === 'RT') { x1 += cx; y1 += cy; x2 += cx; y2 += cy; } drawArc3(x1, y1, x2, y2, a.length > 4 ? a[4] : 0); } }
    else if (mn === 'EA' || mn === 'ER') { if (a.length >= 2) { const sx = cx, sy = cy; let ex = a[0], ey = a[1]; if (mn === 'ER') { ex += sx; ey += sy; } closeLine(); out.push({ pen, pts: [{ x: sx, y: sy }, { x: ex, y: sy }, { x: ex, y: ey }, { x: sx, y: ey }, { x: sx, y: sy }] }); } }
    else if (mn === 'CR') { if (a.length >= 6) for (let k = 0; k < 3; k++) { crMin[k] = a[2 * k]; crMax[k] = a[2 * k + 1]; } else { crMin = [0, 0, 0]; crMax = [255, 255, 255]; } }
    else if (mn === 'PC') {
      if (!a.length) doc.penColors.clear(); else if (a.length === 1) doc.penColors.delete(Math.trunc(a[0]));
      else if (a.length >= 4) doc.penColors.set(Math.trunc(a[0]), { r: norm(a[1], 0), g: norm(a[2], 1), b: norm(a[3], 2) });
    } else if (!IGNORED.has(mn)) doc.unsupported[mn] = (doc.unsupported[mn] || 0) + 1;
    if (mn === 'IP' || mn === 'SC') doc.warnings.push('IP/SC scaling command found; default 40 units/mm assumed');
  }
  closeLine();
  if (!anyCmd) throw new Error('not an HP-GL/PLT file (no commands found)');
  const u = doc.unitsPerMm;
  for (const pl of out) {
    for (const p of pl.pts) { p.x /= u; p.y /= u; doc.bounds.add(p.x, p.y); }
    for (let k = 1; k < pl.pts.length; k++) { doc.totalLengthMm += Math.hypot(pl.pts[k].x - pl.pts[k - 1].x, pl.pts[k].y - pl.pts[k - 1].y); doc.segmentCount++; }
  }
  doc.lines = out;
  if (!out.length) throw new Error('file contains no drawable lines');
  return doc;
}

function recompute(d) {
  d.bounds = new Bounds(); d.segmentCount = 0; d.totalLengthMm = 0;
  for (const pl of d.lines) for (let k = 0; k < pl.pts.length; k++) {
    d.bounds.add(pl.pts[k].x, pl.pts[k].y);
    if (k) { d.totalLengthMm += Math.hypot(pl.pts[k].x - pl.pts[k - 1].x, pl.pts[k].y - pl.pts[k - 1].y); d.segmentCount++; }
  }
}
function axisRect(pts, tol) {
  if (pts.length < 5 || pts.length > 6) return null;
  if (Math.abs(pts[0].x - pts[pts.length - 1].x) > tol || Math.abs(pts[0].y - pts[pts.length - 1].y) > tol) return null;
  const b = new Bounds();
  for (let k = 0; k < pts.length; k++) { b.add(pts[k].x, pts[k].y); if (k && Math.abs(pts[k].x - pts[k - 1].x) > tol && Math.abs(pts[k].y - pts[k - 1].y) > tol) return null; }
  return b;
}
function findFrame(d) {
  const bboxArea = d.bounds.w * d.bounds.h; let best = -1, bestArea = 0;
  d.lines.forEach((l, i) => { const b = axisRect(l.pts, 0.05); if (!b) return; const a = b.w * b.h; if (a >= 0.7 * bboxArea && a > bestArea) { best = i; bestArea = a; } });
  return best;
}
function stripFrame(d) {
  const idx = findFrame(d); if (idx < 0 || d.lines.length < 2) return 0;
  const fb = new Bounds(); for (const p of d.lines[idx].pts) fb.add(p.x, p.y);
  const dup = (l) => { const b = axisRect(l.pts, 0.05); return b && Math.abs(b.minX - fb.minX) < .5 && Math.abs(b.maxX - fb.maxX) < .5 && Math.abs(b.minY - fb.minY) < .5 && Math.abs(b.maxY - fb.maxY) < .5; };
  const kept = d.lines.filter(l => !dup(l)); if (!kept.length) return 0;
  const removed = d.lines.length - kept.length; d.lines = kept; recompute(d); return removed;
}
module.exports = { parsePlt, stripFrame, findFrame, Bounds, recompute };
