const dump=require('./pdfjs_dump');const fs=require('fs');const {prepare,inferLayout,finish}=require('../core/p2p');
(async()=>{const all=await dump(process.argv[2],150,'/tmp/w/d');
let pr=prepare(all,{keepBoilerplate:!!process.env.RAW});let L=inferLayout(pr,{});const ex=L.excluded||[];
let pages=all;if(ex.length){pages=all.filter((_,i)=>!ex.includes(i));pr=prepare(pages,{keepBoilerplate:!!process.env.RAW});L=inferLayout(pr,{});}
const r=finish(pr,L,{keepOuter:true});fs.writeFileSync(process.argv[3],r.plt);
console.log('excl',JSON.stringify(ex),'grid',L.grid.rows+'x'+L.grid.cols,'conf',(+L.confidence).toFixed(2),'ow',JSON.stringify(r.ow2),'lines',r.lines.length,r.widthMm.toFixed(0)+'x'+r.heightMm.toFixed(0))})();
