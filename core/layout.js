// Tiling / page layout engine (port of core/layout.cpp). mm, origin top-left, Y down.
const { } = {};
const kBoxPadMm = 2, kCapRatio = 0.75, kPtMm = 0.3528;
const PAPERS = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297], Letter: [215.9, 279.4] };
function paperByName(n) { const p = PAPERS[n]; if (!p) throw new Error('unknown paper: ' + n); return { name: n, w: p[0], h: p[1] }; }

function defaultParams() {
  return { paper: paperByName('A4'), orient: 'landscape', margin: 10, offX: 0, offY: 0, pageNumbers: true, calibBox: true, calibSize: 50,
    alignMarks: true, overview: false, skipEmpty: true, safeOuterMargin: true, lineWidth: 0.25, alignColor: [0.145, 0.388, 0.922],
    useOriginalColors: false, lineColor: [0, 0, 0], blankLabels: [], fileTag: '', singlePage: false, rasterDpi: 300,
    topMark: '好样纸样App 海量纸样 应用市场可下载', bottomMark: '打印时，打印比例请选择「按实际」或「100%」', overviewTitle: '拼接效果图',
    overviewNote: '本页为缩小示意图（非 1:1），无页码，仅用于查看拼接关系' };
}

function clipSegment(s, xmin, ymin, xmax, ymax) { // Liang-Barsky; s=[x1,y1,x2,y2] clipped in place
  const dx = s[2] - s[0], dy = s[3] - s[1]; let t0 = 0, t1 = 1;
  const p = [-dx, dx, -dy, dy], q = [s[0] - xmin, xmax - s[0], s[1] - ymin, ymax - s[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; }
    else { const r = q[i] / p[i]; if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } }
  }
  const x1 = s[0], y1 = s[1];
  s[0] = x1 + t0 * dx; s[1] = y1 + t0 * dy; s[2] = x1 + t1 * dx; s[3] = y1 + t1 * dy; return true;
}

function tileGeometry(p, w, h) {
  const portrait = p.orient === 'portrait';
  const g = { pageW: portrait ? p.paper.w : p.paper.h, pageH: portrait ? p.paper.h : p.paper.w, inset: p.margin, strip: p.margin, nx: 1, ny: 1 };
  g.fw = g.pageW - 2 * g.inset; g.fh = g.pageH - 2 * g.inset; g.ok = g.fw > 20 && g.fh > 20;
  if (g.ok) {
    const oa = p.safeOuterMargin ? 0 : 2 * g.strip;
    g.nx = Math.max(1, Math.ceil((p.offX + w - oa) / g.fw - 1e-9));
    g.ny = Math.max(1, Math.ceil((p.offY + h - oa) / g.fh - 1e-9));
  }
  return g;
}

const thin = (w, g, dashed = false) => ({ widthMm: w, r: g, g, b: g, dashed, dashMm: 0, gapMm: 0 });
function penStyle(p) { return { widthMm: p.lineWidth, r: p.lineColor[0], g: p.lineColor[1], b: p.lineColor[2], dashed: false, dashMm: 0, gapMm: 0 }; }
function penStyleFor(p, d, pen) {
  const s = penStyle(p); if (!p.useOriginalColors) return s;
  const c = d.penColors.get(pen); if (!c) return s;
  let { r, g, b } = c; if (0.299 * r + 0.587 * g + 0.114 * b > 0.9) r = g = b = 0.75;
  s.r = r; s.g = g; s.b = b; return s;
}
function clipPolyline(pts, xmin, ymin, xmax, ymax, ox, oy, st, out) {
  let cur = null;
  const flush = () => { if (cur && cur.pts.length >= 2) out.push(cur); cur = null; };
  const s = [0, 0, 0, 0];
  for (let i = 1; i < pts.length; i++) {
    s[0] = pts[i - 1].x; s[1] = pts[i - 1].y; s[2] = pts[i].x; s[3] = pts[i].y;
    if (!clipSegment(s, xmin, ymin, xmax, ymax)) { flush(); continue; }
    if (Math.hypot(s[2] - s[0], s[3] - s[1]) < 1e-6) continue;
    const ax = s[0] + ox, ay = s[1] + oy, bx = s[2] + ox, by = s[3] + oy;
    if (cur && (Math.abs(cur.pts[cur.pts.length - 1].x - ax) > 1e-7 || Math.abs(cur.pts[cur.pts.length - 1].y - ay) > 1e-7)) flush();
    if (!cur) cur = { style: st, pts: [{ x: ax, y: ay }] };
    cur.pts.push({ x: bx, y: by });
  }
  flush();
}
function pathsHitRect(paths, x0, y0, x1, y1) {
  const s = [0, 0, 0, 0];
  for (const pa of paths) for (let i = 1; i < pa.pts.length; i++) { s[0] = pa.pts[i - 1].x; s[1] = pa.pts[i - 1].y; s[2] = pa.pts[i].x; s[3] = pa.pts[i].y; if (clipSegment(s, x0, y0, x1, y1)) return true; }
  return false;
}
const kSafe = 4, kNumPt = 30, kNumAlpha = 0.8, kLift = 1.5;
const addText = (pg, s, x, y, size, center, g = 0.35) => pg.texts.push({ utf8: s, x, y, sizePt: size, center, r: g, g, b: g, bold: false, boxed: false, alpha: 1 });
const numberBoxW = (label) => label.length * 0.62 * kNumPt * kPtMm + 2 * kBoxPadMm;
const numberBoxH = () => kCapRatio * kNumPt * kPtMm + 2 * kBoxPadMm;
function numberBox(pg, p, portrait) {
  const ins = Math.max(p.margin, kSafe), w = numberBoxW(pg.label), h = numberBoxH();
  if (portrait) { const x0 = pg.w / 2 - w / 2, y1 = pg.h - ins - kLift - 4; return [x0, y1 - h, x0 + w, y1]; }
  const x0 = ins + 3.5, y0 = ins + 3.5; return [x0, y0, x0 + w, y0 + h];
}
function addMarks(pg, p, portrait, numberOnThisPage) {
  const ins = Math.max(p.margin, kSafe);
  addText(pg, p.topMark, pg.w / 2, ins + 4.2, 8, true);
  addText(pg, p.bottomMark, pg.w / 2, pg.h - ins - kLift, 7, true);
  if (numberOnThisPage && p.pageNumbers) {
    const [x0, y0, x1, y1] = numberBox(pg, p, portrait);
    pg.texts.push({ utf8: pg.label, sizePt: kNumPt, bold: true, boxed: true, alpha: kNumAlpha, center: portrait, x: portrait ? pg.w / 2 : x0 + kBoxPadMm, y: y1 - kBoxPadMm, r: .35, g: .35, b: .35 });
    if (p.fileTag) {
      const f = { utf8: p.fileTag, sizePt: 9, alpha: kNumAlpha, r: .2, g: .2, b: .2, bold: false, boxed: false };
      if (portrait) { f.center = true; f.x = pg.w / 2; f.y = y0 - 1.5; } else { f.center = false; f.x = x1 + 2.5; f.y = y1 - kBoxPadMm; }
      pg.texts.push(f);
    }
  }
}
function addAlignMarks(pg, p, f) {
  const m = p.margin, L = 3;
  const st = (dashed) => { const s = thin(0.2, 0, dashed); [s.r, s.g, s.b] = p.alignColor; if (dashed) { s.dashMm = 2; s.gapMm = 1.5; } return s; };
  const x0 = f, x1 = pg.w - f, y0 = f, y1 = pg.h - f;
  for (const y of [y0, y1]) pg.paths.push({ style: st(true), pts: [{ x: m, y }, { x: pg.w - m, y }] });
  for (const x of [x0, x1]) pg.paths.push({ style: st(true), pts: [{ x, y: m }, { x, y: pg.h - m }] });
  for (const x of [x0, x1]) for (const y of [y0, y1]) {
    pg.paths.push({ style: st(false), pts: [{ x: x - L, y }, { x: x + L, y }] });
    pg.paths.push({ style: st(false), pts: [{ x, y: y - L }, { x, y: y + L }] });
  }
}
const num = (v) => String(Math.round(v * 1e6) / 1e6);
function makeOverview(doc, p, plan) {
  const pg = { w: plan.pageW, h: plan.pageH, overview: true, label: '', row: -1, col: -1, empty: false, manual: false, paths: [], texts: [] };
  const gridW = plan.nx * plan.Wp + 2 * plan.strip, gridH = plan.ny * plan.Hp + 2 * plan.strip;
  const side = 10, top = 35, bottom = 16;
  const s = Math.min((pg.w - 2 * side) / gridW, (pg.h - top - bottom) / gridH);
  const ox = (pg.w - gridW * s) / 2, oy = top + ((pg.h - top - bottom) - gridH * s) / 2;
  for (let r = 0; r < plan.ny; r++) for (let c = 0; c < plan.nx; c++) {
    const x0 = ox + (plan.strip + c * plan.Wp) * s, y0 = oy + (plan.strip + r * plan.Hp) * s, x1 = x0 + plan.Wp * s, y1 = y0 + plan.Hp * s;
    pg.paths.push({ style: thin(0.15, 0.55, true), pts: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }, { x: x0, y: y0 }] });
    addText(pg, (r + 1) + '-' + (c + 1), (x0 + x1) / 2, y0 + 5, 7, true, 0.6);
  }
  const bx = doc.bounds.minX, by = doc.bounds.maxY, w = Math.max(0.1, p.lineWidth * 0.6);
  for (const pl of doc.lines) {
    const st = penStyleFor(p, doc, pl.pen); st.widthMm = w;
    pg.paths.push({ style: st, pts: pl.pts.map(q => ({ x: ox + (q.x - bx + p.offX) * s, y: oy + (by - q.y + p.offY) * s })) });
  }
  addText(pg, p.overviewTitle, pg.w / 2, 19, 16, true, 0);
  addText(pg, p.overviewNote, pg.w / 2, 24.5, 8, true, 0.35);
  addText(pg, `拼接框 ${num(Math.round(plan.Wp * 10) / 10)} x ${num(Math.round(plan.Hp * 10) / 10)} mm：打印后量一下蓝色虚线框，与此一致再裁拼`, pg.w / 2, 29.5, 8, true, 0.15);
  addMarks(pg, p, plan.pageW < plan.pageH, false);
  return pg;
}

function buildPlan(doc, p) {
  const plan = { rasterDpi: p.rasterDpi, pages: [], blankPages: 0, effectivePages: 0, calibCollision: false, recoverable: [] };
  const single = p.singlePage, w = doc.bounds.w, h = doc.bounds.h;
  const offX = single ? 0 : p.offX, offY = single ? 0 : p.offY;
  let portrait = p.orient === 'portrait';
  if (single) {
    plan.pageW = Math.max(w + 2 * p.margin, 20); plan.pageH = Math.max(h + 2 * p.margin, 20);
    if (plan.pageW > 5000 || plan.pageH > 5000) throw new Error('单页尺寸超过 PDF 单页上限（约 5000mm），请改用分页输出');
    plan.Wp = plan.pageW - 2 * p.margin; plan.Hp = plan.pageH - 2 * p.margin; plan.inset = p.margin; plan.strip = 0; plan.nx = plan.ny = 1;
    portrait = plan.pageW < plan.pageH;
  } else {
    const g = tileGeometry(p, w, h); if (!g.ok) throw new Error('margin too large for this paper');
    Object.assign(plan, { pageW: g.pageW, pageH: g.pageH, Wp: g.fw, Hp: g.fh, inset: g.inset, strip: g.strip, nx: g.nx, ny: g.ny });
  }
  plan.gridPages = plan.nx * plan.ny;
  const bx = doc.bounds.minX, by = doc.bounds.maxY;
  const L = doc.lines.map(pl => pl.pts.map(pt => ({ x: pt.x - bx + offX, y: by - pt.y + offY })));
  const LS = doc.lines.map(pl => penStyleFor(p, doc, pl.pen));
  const grid = [];
  for (let r = 0; r < plan.ny; r++) for (let c = 0; c < plan.nx; c++) {
    const pg = { w: plan.pageW, h: plan.pageH, row: r, col: c, label: (r + 1) + '-' + (c + 1), overview: false, empty: false, manual: false, paths: [], texts: [] };
    const u0 = c * plan.Wp, v0 = r * plan.Hp, eps = single ? 1e-6 : 0, outer = p.safeOuterMargin && !single;
    const extL = (outer && c === 0) ? 0 : plan.strip, extR = (outer && c === plan.nx - 1) ? 0 : plan.strip;
    const extT = (outer && r === 0) ? 0 : plan.strip, extB = (outer && r === plan.ny - 1) ? 0 : plan.strip;
    for (let li = 0; li < L.length; li++) clipPolyline(L[li], u0 - extL, v0 - extT, u0 + plan.Wp + extR + eps, v0 + plan.Hp + extB + eps, p.margin - u0, p.margin - v0, LS[li], pg.paths);
    const tx0 = c === 0 ? p.margin : plan.inset, tx1 = c === plan.nx - 1 ? plan.pageW - p.margin : plan.pageW - plan.inset;
    const ty0 = r === 0 ? p.margin : plan.inset, ty1 = r === plan.ny - 1 ? plan.pageH - p.margin : plan.pageH - plan.inset;
    pg.empty = !pathsHitRect(pg.paths, tx0, ty0, tx1, ty1);
    if (!single && p.blankLabels.includes(pg.label)) { if (!pg.empty) { pg.paths = []; pg.empty = true; } else pg.empty = pg.paths.length === 0; pg.manual = true; }
    grid.push(pg);
  }
  for (const pg of grid) {
    const first = pg.row === 0 && pg.col === 0;
    if (pg.empty && !pg.manual && !(first && p.calibBox) && p.skipEmpty) { if (pg.paths.length) plan.recoverable.push([pg.row, pg.col]); plan.blankPages++; continue; }
    if (pg.empty) plan.blankPages++; else plan.effectivePages++;
    if (p.alignMarks && !single) addAlignMarks(pg, p, plan.inset);
    addMarks(pg, p, portrait, !single);
    if (first && p.calibBox) {
      const S = p.calibSize, gap = 8, f = plan.inset;
      const xr = plan.pageW - f - gap - S, xl = f + gap, yb = plan.pageH - f - gap - S, yt = f + gap;
      const cand = [[xr, yb], [xl, yb], [xr, yt], [xl, yt]]; let pick = -1;
      const hasNumber = p.pageNumbers && !single; const nb = hasNumber ? numberBox(pg, p, portrait) : null;
      for (let k = 0; k < 4 && pick < 0; k++) {
        const cx0 = cand[k][0] - 2, cy0 = cand[k][1] - 2, cx1 = cand[k][0] + S + 2, cy1 = cand[k][1] + S + 2;
        const onNumber = hasNumber && cx0 < nb[2] && cx1 > nb[0] && cy0 < nb[3] && cy1 > nb[1];
        if (!onNumber && !pathsHitRect(pg.paths, cx0, cy0, cx1, cy1)) pick = k;
      }
      if (pick < 0) { pick = 0; plan.calibCollision = true; }
      const [x, y] = cand[pick];
      pg.paths.push({ style: thin(0.3, 0), pts: [{ x, y }, { x: x + S, y }, { x: x + S, y: y + S }, { x, y: y + S }, { x, y }] });
      addText(pg, `${num(S / 10)} x ${num(S / 10)} cm`, x + S / 2, y + S / 2 + 1.2, 9, true, 0);
    }
    plan.pages.push(pg);
  }
  if (p.overview && !single) plan.pages.push(makeOverview(doc, p, plan));
  return plan;
}

function chooseOrientation(doc, p0) {
  const p = { ...p0, blankLabels: [], overview: false, calibBox: false };
  const a = buildPlan(doc, { ...p, orient: 'portrait' }), b = buildPlan(doc, { ...p, orient: 'landscape' });
  const seams = (x) => (x.nx - 1) + (x.ny - 1), waste = (x) => x.effectivePages * x.pageW * x.pageH;
  let best = 'portrait';
  if (b.effectivePages !== a.effectivePages) best = b.effectivePages < a.effectivePages ? 'landscape' : 'portrait';
  else if (seams(b) !== seams(a)) best = seams(b) < seams(a) ? 'landscape' : 'portrait';
  else if (Math.abs(waste(b) - waste(a)) > 1e-6) best = waste(b) < waste(a) ? 'landscape' : 'portrait';
  return { best, portraitPages: a.effectivePages, landscapePages: b.effectivePages };
}
function autoOffset(doc, p0) {
  const best = { x: 0, y: 0, pages: 0 }; if (p0.singlePage) return best;
  const p = { ...p0, blankLabels: [], overview: false, calibBox: false, offX: 0, offY: 0 };
  const w = doc.bounds.w, h = doc.bounds.h, g = tileGeometry(p, w, h); if (!g.ok) return best;
  const gridW = g.nx * g.fw + 2 * g.strip, gridH = g.ny * g.fh + 2 * g.strip;
  const xs = [0, Math.max(0, (gridW - w) / 2), Math.max(0, gridW - w)], ys = [0, Math.max(0, (gridH - h) / 2), Math.max(0, gridH - h)];
  best.pages = -1;
  for (const y of ys) for (const x of xs) { const n = buildPlan(doc, { ...p, offX: x, offY: y }).effectivePages; if (best.pages < 0 || n < best.pages) { best.x = x; best.y = y; best.pages = n; } }
  return best;
}
module.exports = { paperByName, defaultParams, tileGeometry, buildPlan, chooseOrientation, autoOffset, clipSegment, kPtMm, kCapRatio, kBoxPadMm, PAPERS };
