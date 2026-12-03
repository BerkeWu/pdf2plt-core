const dump=require('./pdfjs_dump');const loadPdf=require('./loadpdf');const {prepare,inferLayout}=require('../core/p2p');
(async()=>{const f=process.argv[2];const A=await dump(f,150,'/tmp/w/d'),B=loadPdf(f,150);
for(const [n,P] of [['pdfjs',A],['poppler',B]]){const pr=prepare(P,{});const L=inferLayout(pr,{});console.log(n,JSON.stringify(L.overlapPx),L.confidence,L.excluded);}})();
