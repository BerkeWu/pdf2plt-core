const fs=require('fs');const loadPdf=require('./loadpdf');const {convert}=require('../core/p2p');
const f=process.argv[2],out=process.argv[3],dpi=+process.argv[4]||150,first=process.argv[5]?+process.argv[5]:undefined;
const pages=loadPdf(f,dpi,first);let t=Date.now();const r=convert(pages);
const L=r.layout;console.log('ok',L.ok,'conf',L.confidence.toFixed(2),'grid',L.grid.rows+'x'+L.grid.cols,'ow mm',(r.ow2.H*25.4/dpi).toFixed(2),(r.ow2.V*25.4/dpi).toFixed(2),'refine score',L.refined.H.score&&L.refined.H.score.toFixed(2),L.refined.V.score&&L.refined.V.score.toFixed(2),'coin',L.refined.H.usedCoincide,L.refined.V.usedCoincide,'size mm',r.widthMm.toFixed(0),r.heightMm.toFixed(0),'lines',r.lines.length,'time',Date.now()-t,'ms');
fs.writeFileSync(out,r.plt);
