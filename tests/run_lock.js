const dump=require('./pdfjs_dump');const fs=require('fs');const {prepare,inferLayout,finish}=require('../core/p2p');
(async()=>{const all=await dump(process.argv[2],150,'/tmp/w/d');const ex=process.argv[4].split(',').filter(Boolean).map(Number);
const pages=all.filter((_,i)=>!ex.includes(i));const pr=prepare(pages,{});const L=inferLayout(pr,{});
const outs=[];for(const o of process.argv.slice(5)){const [H,V]=o.split('x').map(Number);const L2={...L,overlapPx:{H,V},lock:true,cache:undefined};const r=finish(pr,L2,{keepOuter:true});fs.writeFileSync(process.argv[3]+'_'+o+'.plt',r.plt);console.log(o,r.widthMm.toFixed(0)+'x'+r.heightMm.toFixed(0))}})();
