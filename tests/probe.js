const fs=require('fs');
(async()=>{
const pdfjs=require('pdfjs-dist/legacy/build/pdf.js');
const data=new Uint8Array(fs.readFileSync(process.argv[2]));
const doc=await pdfjs.getDocument({data,useSystemFonts:false,verbosity:0}).promise;
const OPS=pdfjs.OPS;const names=Object.fromEntries(Object.entries(OPS).map(([k,v])=>[v,k]));
for(let pn=+process.argv[3]||2;pn<=(+process.argv[3]||2);pn++){
const page=await doc.getPage(pn);const vp=page.getViewport({scale:1});const ol=await page.getOperatorList();
const cnt={};for(const f of ol.fnArray){cnt[names[f]]=(cnt[names[f]]||0)+1}
console.log('page',pn,vp.width,vp.height,JSON.stringify(cnt));
let shown=0;for(let i=0;i<ol.fnArray.length&&shown<40;i++){const n=names[ol.fnArray[i]];if(['constructPath','setStrokeRGBColor','setLineWidth','setDash','stroke','fill','setFillRGBColor','transform','save','restore','closeStroke','rectangle'].includes(n)){let a=ol.argsArray[i];console.log(n,JSON.stringify(a).slice(0,160));shown++;}}
}})();
