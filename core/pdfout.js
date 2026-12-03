// Raster PDF writer. Each page is rendered in horizontal bands through a Canvas2D context supplied by the host
// (@napi-rs/canvas in Node, OffscreenCanvas/canvas in the app webview), deflated, and embedded as image strips.
// Pure JS PDF assembly: no native deps besides the canvas factory and pako.
const pako = require('pako');
const { kPtMm, kCapRatio, kBoxPadMm } = require('./layout');

const onWhite = (c, a) => { a = Math.min(1, Math.max(0, a)); return [1 - a * (1 - c[0]), 1 - a * (1 - c[1]), 1 - a * (1 - c[2])]; };
const css = (c) => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
const FONT = '"Microsoft YaHei","PingFang SC","Noto Sans CJK SC","Noto Sans SC","WenQuanYi Micro Hei",sans-serif';

function drawPageContent(ctx, pg) {
  ctx.lineJoin = 'round';
  for (const pa of pg.paths) {
    const s = pa.style;
    ctx.strokeStyle = css([s.r, s.g, s.b]); ctx.lineWidth = s.widthMm;
    if (s.dashed && s.dashMm > 0) { ctx.lineCap = 'butt'; ctx.setLineDash([s.dashMm, s.gapMm]); } else if (s.dashed) { ctx.lineCap = 'butt'; ctx.setLineDash([4 * s.widthMm, 3 * s.widthMm]); } else { ctx.lineCap = 'round'; ctx.setLineDash([]); }
    ctx.beginPath(); ctx.moveTo(pa.pts[0].x, pa.pts[0].y);
    for (let i = 1; i < pa.pts.length; i++) ctx.lineTo(pa.pts[i].x, pa.pts[i].y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const t of pg.texts) {
    const sizeMm = t.sizePt * kPtMm;
    ctx.font = `${t.bold ? 'bold ' : ''}${sizeMm}px ${FONT}`;
    const col = onWhite([t.r, t.g, t.b], t.alpha ?? 1);
    const w = ctx.measureText(t.utf8).width;
    const x0 = t.center ? t.x - w / 2 : t.x;
    ctx.fillStyle = css(col); ctx.textBaseline = 'alphabetic'; ctx.fillText(t.utf8, x0, t.y);
    if (t.boxed) {
      const cap = kCapRatio * sizeMm, pad = kBoxPadMm;
      ctx.strokeStyle = css(col); ctx.lineWidth = 0.35; ctx.lineJoin = 'miter'; ctx.strokeRect(x0 - pad, t.y - cap - pad, w + 2 * pad, cap + 2 * pad); ctx.lineJoin = 'round';
    }
  }
}

class PdfBuilder {
  constructor() { this.chunks = []; this.len = 0; this.offsets = []; this.enc = new TextEncoder(); this.add('%PDF-1.6\n%\xE2\xE3\xCF\xD3\n'); }
  add(x) { const b = typeof x === 'string' ? this.latin(x) : x; this.chunks.push(b); this.len += b.length; }
  latin(s) { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; }
  newObj() { const id = this.offsets.length + 1; this.offsets.push(-1); return id; }
  beginObj(id, dict, stream) {
    this.offsets[id - 1] = this.len;
    if (stream) { this.add(`${id} 0 obj\n<< ${dict} /Length ${stream.length} >>\nstream\n`); this.add(stream); this.add('\nendstream\nendobj\n'); }
    else this.add(`${id} 0 obj\n${dict}\nendobj\n`);
  }
  finish(rootId) {
    const xref = this.len; let s = `xref\n0 ${this.offsets.length + 1}\n0000000000 65535 f \n`;
    for (const o of this.offsets) s += String(o).padStart(10, '0') + ' 00000 n \n';
    s += `trailer\n<< /Size ${this.offsets.length + 1} /Root ${rootId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    this.add(s);
    const out = new Uint8Array(this.len); let p = 0; for (const c of this.chunks) { out.set(c, p); p += c.length; } return out;
  }
}

/**
 * @param plan  layout plan
 * @param createCanvas (w,h)=>canvas with getContext('2d')
 * @param opts {bandPx=256, onProgress(i,n)->bool}
 */
async function writePdf(plan, createCanvas, opts = {}) {
  const dpi = plan.rasterDpi || 300, k = dpi / 25.4, bandPx = opts.bandPx || 256, pt = 72 / 25.4;
  const pdf = new PdfBuilder(); const catalog = pdf.newObj(), pagesObj = pdf.newObj(); const pageIds = [];
  const n = plan.pages.length;
  for (let pi = 0; pi < n; pi++) {
    const pg = plan.pages[pi];
    const pxW = Math.max(1, Math.ceil(pg.w * k)), pxH = Math.max(1, Math.ceil(pg.h * k));
    const xobjs = []; let ops = '';
    for (let y0 = 0; y0 < pxH; y0 += bandPx) {
      const bh = Math.min(bandPx, pxH - y0);
      const cv = createCanvas(pxW, bh), ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, pxW, bh);
      ctx.save(); ctx.translate(0, -y0); ctx.scale(k, k); drawPageContent(ctx, pg); ctx.restore();
      const rgba = ctx.getImageData(0, 0, pxW, bh).data; const rgb = new Uint8Array(pxW * bh * 3);
      for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) { rgb[j] = rgba[i]; rgb[j + 1] = rgba[i + 1]; rgb[j + 2] = rgba[i + 2]; }
      const z = pako.deflate(rgb, { level: 6 });
      const id = pdf.newObj(); pdf.beginObj(id, `/Type /XObject /Subtype /Image /Width ${pxW} /Height ${bh} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode`, z);
      xobjs.push(id);
      const wPt = pg.w * pt, hBandPt = bh / k * pt, yTopPt = pg.h * pt - (y0 / k) * pt;
      ops += `q ${(pxW / k * pt).toFixed(4)} 0 0 ${hBandPt.toFixed(4)} 0 ${(yTopPt - hBandPt).toFixed(4)} cm /Im${xobjs.length} Do Q\n`;
      await Promise.resolve();
    }
    const cid = pdf.newObj(); pdf.beginObj(cid, '', pdf.latin(ops)); // stream w/o filter
    const pid = pdf.newObj();
    pdf.beginObj(pid, `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${(pg.w * pt).toFixed(3)} ${(pg.h * pt).toFixed(3)}] /Resources << /XObject << ${xobjs.map((x, i) => `/Im${i + 1} ${x} 0 R`).join(' ')} >> >> /Contents ${cid} 0 R >>`);
    pageIds.push(pid);
    if (opts.onProgress && opts.onProgress(pi + 1, n) === false) throw new Error('已取消');
  }
  pdf.beginObj(pagesObj, `<< /Type /Pages /Kids [${pageIds.map(i => i + ' 0 R').join(' ')}] /Count ${pageIds.length} >>`);
  pdf.beginObj(catalog, `<< /Type /Catalog /Pages ${pagesObj} 0 R /ViewerPreferences << /PrintScaling /None >> >>`);
  return pdf.finish(catalog);
}
module.exports = { writePdf, drawPageContent };
