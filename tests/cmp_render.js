const dump=require('./pdfjs_dump');const loadPdf=require('./loadpdf');
(async()=>{const f=process.argv[2],dpi=150;const a=await dump(f,dpi,'/tmp/w/d'),b=loadPdf(f,dpi);
for(const i of [1,2]){if(!a[i])continue;const cnt=(p,t)=>{let n=0;for(let k=0;k<p.w*p.h;k++){const m=Math.min(p.rgb[k*3],p.rgb[k*3+1],p.rgb[k*3+2]);if(m<t)n++}return n};
console.log('page',i,a[i].w,a[i].h,b[i].w,b[i].h,'ink<180 pdfjs',cnt(a[i],180),'poppler',cnt(b[i],180),' <235 pdfjs',cnt(a[i],235),'poppler',cnt(b[i],235))}})();
