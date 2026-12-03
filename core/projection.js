// Pattern projection maths: planar homography (4-point DLT) from real-world mm to screen px, plus pattern pose (rotate/mirror/shift).
function solve(A, b) { // gaussian elimination, A n x n
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) throw new Error('degenerate calibration (corners collinear)');
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n); for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
  return x;
}
/** src/dst: 4 points {x,y}. Returns 3x3 matrix (row-major array of 9) mapping src -> dst. */
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i], { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solve(A, b); return [...h, 1];
}
function apply(H, x, y) { const w = H[6] * x + H[7] * y + H[8]; return { x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w }; }
function invert(H) {
  const [a, b, c, d, e, f, g, h, i] = H, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}
const SHEETS = { A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4], A2: [420, 594] };
/** Calibration: the four screen points of the sheet corners; names as in the UI: A top-right, B bottom-right, C bottom-left, D top-left. */
function calibrate(corners, wMm, hMm) {
  const real = [{ x: wMm, y: 0 }, { x: wMm, y: hMm }, { x: 0, y: hMm }, { x: 0, y: 0 }];
  const dst = [corners.A, corners.B, corners.C, corners.D];
  return homography(real, dst);
}
/** pose: {rot (deg, ccw on screen), mirrorX, mirrorY, dx, dy (mm)}; pattern points are y-down mm relative to its bbox top-left. */
function poseMatrix(pose, w, h) {
  const cx = w / 2, cy = h / 2, a = (pose.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const sx = pose.mirrorX ? -1 : 1, sy = pose.mirrorY ? -1 : 1;
  return (x, y) => { let px = (x - cx) * sx, py = (y - cy) * sy; const rx = px * ca + py * sa, ry = -px * sa + py * ca; return { x: rx + cx + (pose.dx || 0), y: ry + cy + (pose.dy || 0) }; };
}
/** Project polylines (mm, y down) to screen px. */
function projectLines(lines, H, pose, w, h) {
  const P = poseMatrix(pose || {}, w, h), out = [];
  for (const l of lines) out.push(l.map(p => { const q = P(p.x, p.y); return apply(H, q.x, q.y); }));
  return out;
}
module.exports = { homography, apply, invert, calibrate, poseMatrix, projectLines, SHEETS };
