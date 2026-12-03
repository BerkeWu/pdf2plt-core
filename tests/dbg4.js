const loadPdf=require('./loadpdf');const {prepare}=require('../core/p2p');
const pages=loadPdf(process.argv[2],150);const pr=prepare(pages,{});
for(const i of [0,1,2]){const e=pr.pages[i],w=e.pg.w;let n=0;for(let y=60;y<170;y++)for(let x=60;x<230;x++)n+=e.ink[y*w+x];console.log(i,'ink in box zone',n)}
