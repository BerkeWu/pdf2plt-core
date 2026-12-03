const dump=require('./pdfjs_dump');const fs=require('fs');
const src=fs.readFileSync('../core/p2p_prep.js','utf8');const m={exports:{}};new Function('require','module','exports',src+';module.exports.components=components;')(require,m,m.exports);
const {prepare}=require('../core/p2p');
(async()=>{let all=await dump(process.argv[2],150,'/tmp/w/d');all=all.filter((_,i)=>!process.argv[3].split(',').includes(String(i)));const pr=prepare(all,{});const mm=150/25.4;
pr.pages.forEach((p,i)=>{for(const c of m.exports.components(p.ink,p.pg.w,p.pg.h)){const w=(c.x1-c.x0+1)/mm,h=(c.y1-c.y0+1)/mm;if(w>40&&w<60&&h>40&&h<60)console.log('page',i,'comp',c.x0,c.y0,w.toFixed(1),h.toFixed(1),'n',c.n)}})})();
