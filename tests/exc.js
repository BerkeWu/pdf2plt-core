const loadPdf=require('./loadpdf');const {prepare,inferLayout}=require('../core/p2p');
const pages=loadPdf(process.argv[2],100);const pr=prepare(pages,{});const L=inferLayout(pr,{});console.log(process.argv[2],'pages',pages.length,'excluded',JSON.stringify(L.excluded),'grid',L.grid&&L.grid.rows+'x'+L.grid.cols,'conf',(+L.confidence).toFixed(2));
