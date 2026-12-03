const fs=require('fs');const loadPdf=require('./loadpdf');const P=require('../core/p2p');
const f="/mnt/user-data/uploads/享耳2024电子纸样/2420.儿童创意分割哈伦裤 所有纸样禁止私下传播/A4文件/2420.儿童创意分割哈伦裤-90cm.pdf";
const pages=loadPdf(f,100,2);const pr=P.preparePages(pages);P.removeBoilerplate(pr);const L=P.inferLayout(pr);
console.log('auto ok',L.ok,'conf',L.confidence.toFixed(2),'grid',L.grid.rows+'x'+L.grid.cols,'top',L.hyps.slice(0,4).map(e=>`${e.h.rows}x${e.h.cols}${e.h.colMajor?'c':'r'}=${e.total.toFixed(1)}`).join(' '));
