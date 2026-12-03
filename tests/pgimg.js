const dump=require('./pdfjs_dump');const {prepare}=require('../core/p2p');const fs=require('fs');
(async()=>{const all=await dump(process.argv[2],150,'/tmp/w/d');const i=+process.argv[3];const pr=prepare(all,{});const p=pr.pages[i];const {w,h}=p.pg;
console.log(w,h,'texts',JSON.stringify(p.pg.texts.map(t=>[t.str,Math.round(t.x),Math.round(t.y)])).slice(0,600));
// write PGM of raw ink vs cleaned: left=raw, right=cl
const out=Buffer.alloc(2*w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){out[y*2*w+x]=p.ink[y*w+x]?0:255;out[y*2*w+w+x]=p.cl[y*w+x]?0:255}
fs.writeFileSync('/tmp/z/pg.pgm',Buffer.concat([Buffer.from(`P5\n${2*w} ${h}\n255\n`),out]))})();
