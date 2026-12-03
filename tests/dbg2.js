const loadPdf=require('./loadpdf');const {prepare}=require('../core/p2p');
const pages=loadPdf(process.argv[2],150);const pr=prepare(pages,{});
for(const i of [0,1,6]){const p=pages[i],e=pr.pages[i];const prof=[];for(let x=0;x<14;x++){let n=0;for(let y=0;y<p.h;y++){const k=(y*p.w+x)*3;if(Math.min(p.rgb[k],p.rgb[k+1],p.rgb[k+2])<180)n++;}prof.push(n)}
const R=[];for(let x=p.w-14;x<p.w;x++){let n=0;for(let y=0;y<p.h;y++){const k=(y*p.w+x)*3;if(Math.min(p.rgb[k],p.rgb[k+1],p.rgb[k+2])<180)n++;}R.push(n)}
console.log(i,'left',prof.join(','),'right',R.join(','));
const T=[];for(let y=0;y<14;y++){let n=0;for(let x=0;x<p.w;x++){const k=(y*p.w+x)*3;if(Math.min(p.rgb[k],p.rgb[k+1],p.rgb[k+2])<180)n++;}T.push(n)}console.log(' top',T.join(','))}
