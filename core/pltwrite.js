// polylines in mm (y down) -> HPGL text, 40 units/mm, y flipped to plotter space
function writePlt(lines, heightMm, opts = {}) {
  const u = 40, out = ['IN;', 'SP1;'];
  for (const l of lines) { if (l.length < 2) continue; const P = (p) => `${Math.round(p.x * u)},${Math.round((heightMm - p.y) * u)}`; out.push(`PU${P(l[0])};`); out.push('PD' + l.slice(1).map(P).join(',') + ';'); }
  out.push('PU;SP0;');
  return out.join('\n') + '\n';
}
module.exports = { writePlt };
