const fs=require('fs');const {createCanvas}=require('@napi-rs/canvas');
const {parsePlt}=require('../core/plt');const L=require('../core/layout');const {writePdf}=require('../core/pdfout');
(async()=>{const f=process.argv[2],o=process.argv[3];const d=parsePlt(fs.readFileSync(f));const p=L.defaultParams();p.overview=true;
if(process.argv[4]==='single'){p.singlePage=true;p.margin=0;}else p.orient=L.chooseOrientation(d,p).best;
const plan=L.buildPlan(d,p);const t=Date.now();const pdf=await writePdf(plan,(w,h)=>createCanvas(w,h));fs.writeFileSync(o,pdf);console.log(plan.pages.length,'pages',(pdf.length/1e6).toFixed(2),'MB',Date.now()-t,'ms');})();
