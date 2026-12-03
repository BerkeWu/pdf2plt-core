const dump=require('./pdfjs_dump');const fs=require('fs');const {prepare,inferLayout,finish}=require('../core/p2p');
(async()=>{const all=await dump(process.argv[2],150,'/tmp/w/d');const rowsSpec=JSON.parse(process.argv[4]);const n=all.length-1;const pages=all.slice(0,n);
const pr=prepare(pages,{keepBoilerplate:!!process.env.RAW});const cols=Math.max(...rowsSpec.map(r=>r.length));
// rowsSpec: array of arrays of column positions (0-based) for each row, pages consumed in order
let k=0;const cells=rowsSpec.map(r=>{const row=new Array(cols).fill(-1);for(const c of r)row[c]=k++;return row});
const H=+process.argv[5],V=+process.argv[6];
const L={ok:true,grid:{rows:cells.length,cols,cells},overlapPx:{H,V},confidence:1,excluded:[],lock:false};
const r=finish(pr,L,{keepOuter:true});fs.writeFileSync(process.argv[3],r.plt);console.log('ow2',JSON.stringify(r.ow2),r.widthMm.toFixed(0)+'x'+r.heightMm.toFixed(0),'lines',r.lines.length)})();
