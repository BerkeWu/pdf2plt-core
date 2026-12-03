const dump=require('./pdfjs_dump');const loadPdf=require('./loadpdf');const fs=require('fs');const {toMasks}=require('../core/p2p_prep');
(async()=>{const f=process.argv[2];const A=(await dump(f,150,'/tmp/w/d'))[2],B=loadPdf(f,150)[2];
const x0=360,y0=700,w=300,h=300;const mk=(p)=>{const m=toMasks(p).ink;const buf=Buffer.alloc(w*h*3,255);for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(m[(y0+y)*p.w+x0+x]){const k=(y*w+x)*3;buf[k]=buf[k+1]=buf[k+2]=0}}return buf};
const a=mk(A),b=mk(B);const buf=Buffer.alloc((w*2+10)*h*3,200);for(let y=0;y<h;y++){a.copy(buf,y*(w*2+10)*3,y*w*3,(y+1)*w*3);b.copy(buf,(y*(w*2+10)+w+10)*3,y*w*3,(y+1)*w*3)}
fs.writeFileSync('/tmp/w/ink2.ppm',Buffer.concat([Buffer.from(`P6 ${w*2+10} ${h} 255\n`),buf]))})();
