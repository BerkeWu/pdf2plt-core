const fs=require('fs'),cp=require('child_process'),os=require('os'),path=require('path');
function readPpm(f){const b=fs.readFileSync(f);let p=0;const tok=()=>{while(b[p]<=32)p++;let s=p;while(b[p]>32)p++;return b.toString('latin1',s,p)};tok();const w=+tok(),h=+tok();tok();p++;return{w,h,rgb:new Uint8Array(b.buffer,b.byteOffset+p,w*h*3)}}
module.exports=function loadPdf(file,dpi=150,first,last){const d=fs.mkdtempSync(path.join(os.tmpdir(),'pg'));const args=['-r',String(dpi)];if(first)args.push('-f',String(first));if(last)args.push('-l',String(last));cp.execFileSync('pdftoppm',[...args,file,d+'/p']);
const fs2=fs.readdirSync(d).sort();const pages=fs2.map(n=>{const o=readPpm(d+'/'+n);return{w:o.w,h:o.h,dpi,rgb:o.rgb,name:n}});return pages}
