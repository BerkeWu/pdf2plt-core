// Page labels "row-col" printed on each sheet (好样-style PDFs). Gives the exact grid, including rows with fewer sheets
// (the missing sheets are padded as blank cells automatically), and tells overview / cover pages apart.
const RE = /^\s*(\d{1,2})\s*[-–－]\s*(\d{1,2})\s*$/;
function pageLabels(pg) {
  const t = (pg.texts || []).filter(x => RE.test(x.str));
  return t.map(x => { const m = RE.exec(x.str); return { r: +m[1], c: +m[2], x: x.x, y: x.y, fs: x.fs }; });
}
// pages: [{texts:[{str,x,y,fs}]}] -> { keep:[page idx in grid order of use], cells:[[idx in keep or -1]], excluded:[...] } | null
function planFromLabels(pages) {
  const n = pages.length; if (n < 2) return null;
  const labs = pages.map(pageLabels);
  const own = labs.map(l => l.length === 1 ? l[0] : null);
  const labelled = own.filter(Boolean);
  if (labelled.length < Math.max(2, 0.6 * n)) return null;
  const fs = labelled.map(l => l.fs).sort((a, b) => a - b), med = fs[fs.length >> 1];
  const seen = new Map(), keep = [], pos = [], excluded = [];
  for (let i = 0; i < n; i++) {
    const l = own[i];
    if (!l || l.fs < 0.6 * med) { excluded.push(i); continue; } // cover, overview (many labels) or unlabeled page
    const k = l.r + '-' + l.c;
    if (seen.has(k)) return null; // ambiguous: duplicated label
    seen.set(k, keep.length); keep.push(i); pos.push(l);
  }
  if (keep.length < 2) return null;
  const rows = Math.max(...pos.map(p => p.r)), cols = Math.max(...pos.map(p => p.c));
  if (rows * cols > 4 * keep.length + 8) return null;
  const cells = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  pos.forEach((p, k) => { cells[p.r - 1][p.c - 1] = k; });
  return { keep, cells, excluded, rows, cols, padded: rows * cols - keep.length };
}
module.exports = { planFromLabels, pageLabels };
