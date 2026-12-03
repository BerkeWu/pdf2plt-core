// render a PDF with pdf.js (same lib/settings as the app) in headless chromium, save pages as raw rgb for the node pipeline
const {chromium}=require('playwright');const fs=require('fs');
const NM='/tmp/claude-0/uniapp/node_modules/pdfjs-dist/legacy/build/';
module.exports=async function(file,dpi,outDir){fs.mkdirSync(outDir,{recursive:true});
const br=await chromium.launch();const pg=await br.newPage();await pg.setContent('<html><body></body></html>');
await pg.addScriptTag({content:fs.readFileSync(NM+'pdf.js','utf8')});
await pg.evaluate((w)=>{window.__w=w},fs.readFileSync(NM+'pdf.worker.js','utf8'));
const b64=fs.readFileSync(file).toString('base64');
const n=await pg.evaluate(async({b64,dpi})=>{const wb=new Blob([window.__w],{type:'text/javascript'});pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(wb);
const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const doc=await pdfjsLib.getDocument({data:bin,verbosity:0,isEvalSupported:false}).promise;window.__doc=doc;return doc.numPages},{b64,dpi});
const pages=[];
for(let i=1;i<=n;i++){const r=await pg.evaluate(async({i,dpi})=>{const page=await window.__doc.getPage(i),vp=page.getViewport({scale:dpi/72});const cv=document.createElement('canvas');cv.width=Math.ceil(vp.width);cv.height=Math.ceil(vp.height);const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);await page.render({canvasContext:ctx,viewport:vp}).promise;const d=ctx.getImageData(0,0,cv.width,cv.height).data;const rgb=new Uint8Array(cv.width*cv.height*3);for(let a=0,b=0;a<d.length;a+=4,b+=3){rgb[b]=d[a];rgb[b+1]=d[a+1];rgb[b+2]=d[a+2]}let s='';const CH=0x8000;for(let k=0;k<rgb.length;k+=CH)s+=String.fromCharCode.apply(null,rgb.subarray(k,k+CH));const tc=await page.getTextContent();const texts=tc.items.map(it=>{const t=it.transform;const p=vp.convertToViewportPoint(t[4],t[5]);return{str:it.str,x:p[0],y:p[1],fs:Math.abs(t[3])*dpi/72}}).filter(t=>t.str.trim());return{w:cv.width,h:cv.height,s:btoa(s),texts}},{i,dpi});
pages.push({w:r.w,h:r.h,dpi,texts:r.texts,rgb:new Uint8Array(Buffer.from(r.s,'base64'))});}
await br.close();return pages};
