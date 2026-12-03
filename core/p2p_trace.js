// Raster -> polylines: sparse Zhang-Suen thinning, chain walking, smoothing and Douglas-Peucker simplification.

function thin(bm, W, H) {
  // list of ink pixels (border pixels excluded: caller pads)
  let list = []; for (let i = 0; i < bm.length; i++) if (bm[i]) list.push(i);
  const nb = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1]; // P2..P9 clockwise from north
  let changed = true;
  while (changed) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      const del = [];
      for (let k = 0; k < list.length; k++) {
        const p = list[k]; if (!bm[p]) continue;
        const x = p % W, y = (p / W) | 0; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const P = [bm[p + nb[0]], bm[p + nb[1]], bm[p + nb[2]], bm[p + nb[3]], bm[p + nb[4]], bm[p + nb[5]], bm[p + nb[6]], bm[p + nb[7]]];
        const B = P[0] + P[1] + P[2] + P[3] + P[4] + P[5] + P[6] + P[7]; if (B < 2 || B > 6) continue;
        let A = 0; for (let i = 0; i < 8; i++) if (!P[i] && P[(i + 1) & 7]) A++; if (A !== 1) continue;
        if (pass === 0) { if (P[0] * P[2] * P[4] !== 0 || P[2] * P[4] * P[6] !== 0) continue; }
        else { if (P[0] * P[2] * P[6] !== 0 || P[0] * P[4] * P[6] !== 0) continue; }
        del.push(p);
      }
      if (del.length) { changed = true; for (const p of del) bm[p] = 0; }
      list = list.filter(p => bm[p]);
    }
  }
  return list;
}

// After thinning, staircase corners leave pixels with 3+ neighbours that chop a line into tiny chains. A pixel whose
// neighbours form ONE connected group is redundant for connectivity (removing it changes no topology): drop it.
// Real junctions (neighbours in >= 2 separate groups) and line ends / ordinary line pixels (<= 2 neighbours) are kept.
function cleanCorners(bm, W, list) {
  const n8 = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
  let changed = true;
  while (changed) { changed = false;
    for (const p of list) { if (!bm[p]) continue; const nb = []; for (let k = 0; k < 8; k++) if (bm[p + n8[k]]) nb.push(k); if (nb.length < 3) continue;
      // components among the 8 ring positions (ring adjacency: consecutive k, k+1 are 8-adjacent; k and k+2 are adjacent only if they are corner+side)
      const adj = (i, j) => { const a = n8[i], b = n8[j]; const ax = ((a + 2 * W) % W + W) % W, ay = 0; const xi = [0, 1, 1, 1, 0, -1, -1, -1][i], yi = [-1, -1, 0, 1, 1, 1, 0, -1][i], xj = [0, 1, 1, 1, 0, -1, -1, -1][j], yj = [-1, -1, 0, 1, 1, 1, 0, -1][j]; return Math.abs(xi - xj) <= 1 && Math.abs(yi - yj) <= 1; };
      const comp = nb.map((_, i) => i); const find = (i) => { while (comp[i] !== i) i = comp[i]; return i; };
      for (let i = 0; i < nb.length; i++) for (let j = i + 1; j < nb.length; j++) if (adj(nb[i], nb[j])) comp[find(i)] = find(j);
      const roots = new Set(nb.map((_, i) => find(i)));
      if (roots.size === 1) { bm[p] = 0; changed = true; } }
    if (changed) list = list.filter(p => bm[p]); }
  return list;
}

function walk(bm, W, list) {
  const n8 = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
  const deg = new Map(); for (const p of list) { let c = 0; for (const d of n8) if (bm[p + d]) c++; deg.set(p, c); }
  const visited = new Set(), lines = [];
  const nbrs = (p) => { const o = []; for (const d of n8) if (bm[p + d]) o.push(p + d); return o; };
  const follow = (start, first) => {
    const pts = [start]; let prev = start, cur = first;
    while (true) {
      pts.push(cur); visited.add(cur); if (deg.get(cur) !== 2) break;
      const nx = nbrs(cur).filter(q => q !== prev && !(visited.has(q) && deg.get(q) === 2)); if (!nx.length) break;
      // prefer 4-neighbour continuation to avoid corner cutting
      nx.sort((a, b) => (Math.abs(a - cur) === 1 || Math.abs(a - cur) === W ? 0 : 1) - (Math.abs(b - cur) === 1 || Math.abs(b - cur) === W ? 0 : 1));
      prev = cur; cur = nx[0];
    }
    return pts;
  };
  const nodes = list.filter(p => deg.get(p) !== 2);
  for (const s of nodes) for (const q of nbrs(s)) { const key = s * 4 + 0; if (visited.has(q) && deg.get(q) === 2) continue; if (deg.get(q) !== 2 && deg.get(s) !== 2 && q < s) continue; const pts = follow(s, q); if (pts.length >= 2) lines.push(pts); }
  for (const p of list) if (!visited.has(p) && deg.get(p) === 2) { // closed loops
    const nx = nbrs(p); const pts = follow(p, nx[0]); pts.push(p); lines.push(pts);
  }
  return lines.map(l => l.map(p => ({ x: p % W, y: (p / W) | 0 })));
}

function smooth(pts, r) {
  if (pts.length < 4 || r < 1) return pts;
  const closed = pts[0].x === pts[pts.length - 1].x && pts[0].y === pts[pts.length - 1].y;
  const out = pts.map((p, i) => { if (!closed && (i === 0 || i === pts.length - 1)) return p; let sx = 0, sy = 0, c = 0; for (let d = -r; d <= r; d++) { let j = i + d; if (j < 0 || j >= pts.length) { if (closed) j = (j + pts.length - 1) % (pts.length - 1); else continue; } sx += pts[j].x; sy += pts[j].y; c++; } return { x: sx / c, y: sy / c }; });
  return out;
}
function dp(pts, tol) {
  if (pts.length < 3) return pts; const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const ax = pts[a].x, ay = pts[a].y, bx = pts[b].x, by = pts[b].y, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i].x - ax) * dy - (pts[i].y - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi >= 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  return pts.filter((_, i) => keep[i]);
}

/** bitmap (Uint8Array W*H, 1 = ink) -> polylines in pixel coords */
function traceBitmap(bm, W, H, o = {}) {
  // pad so the thinning never reads outside
  const bmp = bm;
  let list = thin(bmp, W, H);
  list = cleanCorners(bmp, W, list);
  let lines = walk(bmp, W, list);
  const r = o.smooth ?? 2, tol = o.tolPx ?? 0.8, minLen = o.minLenPx ?? 3;
  const out = [];
  for (let l of lines) { l = smooth(l, r); l = dp(l, tol); let len = 0; for (let i = 1; i < l.length; i++) len += Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y); if (len >= minLen && l.length >= 2) out.push(l); }
  return out;
}
module.exports = { traceBitmap, thin, walk, dp, smooth };
