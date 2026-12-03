const dump=require('./pdfjs_dump');const fs=require('fs');const {prepare,inferLayout,finish}=require('../core/p2p');
(async()=>{const pages=await dump(process.argv[2],150,'/tmp/w/d');const pr=prepare(pages,{});const L=inferLayout(pr,{});const r=finish(pr,L,{keepOuter:true});fs.writeFileSync(process.argv[3],r.plt);console.log(r.widthMm.toFixed(0),r.heightMm.toFixed(0),r.lines.length)})();
