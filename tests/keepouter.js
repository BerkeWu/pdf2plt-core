const fs=require('fs');const loadPdf=require('./loadpdf');const {prepare,inferLayout,finish}=require('../core/p2p');
const f=process.argv[2],dpi=150;const pages=loadPdf(f,dpi);const prepped=prepare(pages,{});const L=inferLayout(prepped,{});
for(const k of [false,true]){const r=finish(prepped,L,{keepOuter:k});fs.writeFileSync(process.argv[3]+(k?'_on':'_off')+'.plt',r.plt);console.log(k,r.widthMm.toFixed(0),r.heightMm.toFixed(0),r.lines.length);}
