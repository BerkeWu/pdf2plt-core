const dump=require('./pdfjs_dump');const {prepare,inferLayout,finish}=require('../core/p2p');
(async()=>{const all=await dump(process.argv[2],150,'/tmp/w/d');const ex=process.argv[3].split(',').filter(Boolean).map(Number);
const pages=all.filter((_,i)=>!ex.includes(i));const pr=prepare(pages,{});const L=inferLayout(pr,{});const r=finish(pr,L,{keepOuter:true});
const f=(m)=>m?[...m.entries()].map(([k,v])=>k+':'+v).join(' '):'none';
console.log('grid',JSON.stringify(L.grid.cells));console.log('H dys',f(L.refined.H.dys));console.log('V dys',f(L.refined.V.dys));console.log('ow',JSON.stringify(r.ow2))})();
