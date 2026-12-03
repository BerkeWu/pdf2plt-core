// dump pdf.js-rendered pages (raw RGB + text items) for cross-checking the C++ port: node tests/dump_pages.js in.pdf outDir [dpi]
const dump=require('./pdfjs_dump'),fs=require('fs');
(async()=>{const out=process.argv[3],dpi=+(process.argv[4]||150);fs.mkdirSync(out,{recursive:true});const pages=await dump(process.argv[2],dpi,out);
const meta=pages.map((p,i)=>{fs.writeFileSync(`${out}/p${i}.rgb`,Buffer.from(p.rgb));return{w:p.w,h:p.h,dpi:p.dpi,texts:p.texts}});
fs.writeFileSync(`${out}/meta.json`,JSON.stringify(meta));console.log('pages',pages.length,pages[0].w+'x'+pages[0].h)})();
