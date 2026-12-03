const dump=require('./pdfjs_dump');const fs=require('fs');const {prepare,inferLayout,finish}=require('../core/p2p');
(async()=>{const pages=await dump(process.argv[2],150,'/tmp/w/d');const pr=prepare(pages,{});const L=inferLayout(pr,{});
console.log('auto',JSON.stringify(L.overlapPx));
const H=+process.argv[4],V=+process.argv[5];if(H){L.overlapPx={H,V};L.lock=true;L.cache=undefined}
const r=finish(pr,L,{keepOuter:true});fs.writeFileSync(process.argv[3],r.plt);console.log('ow2',JSON.stringify(r.ow2),r.lines.length)})();
