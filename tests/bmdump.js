const dump=require('./pdfjs_dump');const fs=require('fs');const {prepare,inferLayout,finish}=require('../core/p2p');
(async()=>{const pages=await dump(process.argv[2],150,'/tmp/w/d');const pr=prepare(pages,{});const L=inferLayout(pr,{});const r=finish(pr,L,{keepOuter:true});const c=r.comp;
const x0=+process.argv[4],y0=+process.argv[5],w=600,h=700;let out='';
const buf=Buffer.alloc(w*h*3,255);for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(c.bm[(y0+y)*c.W+x0+x]){const k=(y*w+x)*3;buf[k]=buf[k+1]=buf[k+2]=0}}
fs.writeFileSync(process.argv[3],Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`),buf]));console.log(c.W,c.H)})();
