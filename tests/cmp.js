const fs=require('fs');const {createCanvas}=require('@napi-rs/canvas');const {parsePlt}=require('../core/plt');
const files=process.argv.slice(3);const out=process.argv[2];const docs=files.map(f=>parsePlt(fs.readFileSync(f)));
for(let i=0;i<docs.length;i++){const d=docs[i];console.log(files[i].split('/').pop(),'w',d.bounds.w.toFixed(1),'h',d.bounds.h.toFixed(1),'lines',d.lines.length,'len m',(d.totalLengthMm/1000).toFixed(2))}
const H=1100,sc=Math.min(...docs.map(d=>(H-20)/d.bounds.h));const W=docs.reduce((s,d)=>s+d.bounds.w*sc+20,20);
const cv=createCanvas(Math.ceil(W),H),c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,W,H);c.strokeStyle='#000';c.lineWidth=1;
let x=10;for(const d of docs){for(const l of d.lines){c.beginPath();l.pts.forEach((p,k)=>{const X=x+(p.x-d.bounds.minX)*sc,Y=10+(d.bounds.maxY-p.y)*sc;k?c.lineTo(X,Y):c.moveTo(X,Y)});c.stroke()}x+=d.bounds.w*sc+20}
fs.writeFileSync(out,cv.toBuffer('image/png'));
