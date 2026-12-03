const dump=require('./pdfjs_dump');const fs=require('fs');const {prepare,inferLayout,finish}=require('../core/p2p');
(async()=>{const all=await dump(process.argv[2],150,'/tmp/w/d');
let pr=prepare(all,{keepBoilerplate:!!process.env.KB});let L=inferLayout(pr,{});const ex=L.excluded||[];
let pages=all;if(ex.length){pages=all.filter((_,i)=>!ex.includes(i));pr=prepare(pages,{keepBoilerplate:!!process.env.KB});L=inferLayout(pr,{});}
const keepAll=process.argv[4]==='all';
const r=finish(pr,L,{keepOuter:true,keepAll});fs.writeFileSync(process.argv[3],r.plt);
const f=(m)=>m?[...m.entries()].map(([k,v])=>k+':'+v).join(' '):'none';
console.log('excl',JSON.stringify(ex),'conf',(+L.confidence).toFixed(2),'ow',JSON.stringify(r.ow2),'lines',r.lines.length,r.widthMm.toFixed(0)+'x'+r.heightMm.toFixed(0));
console.log('Vdys',f(L.refined.V.dys));console.log('Hdys',f(L.refined.H.dys))})();
