const dump=require('./pdfjs_dump');const fs=require('fs');
const src=fs.readFileSync('../core/p2p_prep.js','utf8');const m={exports:{}};new Function('require','module','exports',src+';module.exports.components=components;module.exports.toMasks=toMasks;module.exports.preparePages=preparePages;')(require,m,m.exports);
(async()=>{let all=await dump(process.argv[2],150,'/tmp/w/d');all=all.filter((_,i)=>!process.argv[3].split(',').includes(String(i)));
const pp=m.exports.preparePages(all);const P=pp.pages,n=P.length,{w,h}=P[0].pg,mm=150/25.4,z=Math.round(32*mm);
const cnt=new Uint8Array(w*h);for(const p of P)for(let y=0;y<h;y++){const ey=y<z||y>=h-z;for(let x=0;x<w;x++)if(p.ink[y*w+x]&&(ey||x<z||x>=w-z))cnt[y*w+x]++}
const need=Math.max(3,Math.ceil(.5*n));const tm=new Uint8Array(w*h);for(let i=0;i<tm.length;i++)if(cnt[i]>=need)tm[i]=1;
for(const c of m.exports.components(tm,w,h)){const cw=(c.x1-c.x0+1)/mm,ch=(c.y1-c.y0+1)/mm;if(c.n>=12)console.log('tm comp',c.x0,c.y0,'size mm',cw.toFixed(1),ch.toFixed(1),'n',c.n,'boxlike',cw>=6&&ch>=3&&cw<=80&&ch<=40&&c.n<2.6*((c.x1-c.x0+1)+(c.y1-c.y0+1))+40)}})();
