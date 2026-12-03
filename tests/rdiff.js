const dump=require('./pdfjs_dump');const loadPdf=require('./loadpdf');const fs=require('fs');
(async()=>{const f=process.argv[2],pi=+process.argv[3];const a=(await dump(f,150,'/tmp/w/d'))[pi],b=loadPdf(f,150)[pi];
const mn=(p,k)=>Math.min(p.rgb[k*3],p.rgb[k*3+1],p.rgb[k*3+2]);
// histogram of min-channel for pixels that are ink in poppler (<180) but not in pdfjs(>=180)
const h=new Array(13).fill(0);let miss=0,tot=0;const out=Buffer.alloc(a.w*a.h*3,255);
for(let k=0;k<a.w*a.h;k++){const A=mn(a,k),B=mn(b,k);if(B<180){tot++;if(A>=180){miss++;h[Math.min(12,Math.floor((A-180)/6))]++;out[k*3]=255;out[k*3+1]=0;out[k*3+2]=0}else{out[k*3]=out[k*3+1]=out[k*3+2]=150}}else if(A<180){out[k*3]=0;out[k*3+1]=0;out[k*3+2]=255}}
console.log('poppler ink',tot,'missing in pdfjs',miss,'hist of pdfjs value',h.join(','));
fs.writeFileSync('/tmp/w/rd.ppm',Buffer.concat([Buffer.from(`P6 ${a.w} ${a.h} 255\n`),out]));
const fa=Buffer.alloc(a.w*a.h*3);for(let k=0;k<a.w*a.h*3;k++)fa[k]=a.rgb[k];fs.writeFileSync('/tmp/w/pj.ppm',Buffer.concat([Buffer.from(`P6 ${a.w} ${a.h} 255\n`),fa]));
})();
