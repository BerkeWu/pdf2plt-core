const loadPdf=require('./loadpdf');const {prepare}=require('../core/p2p');
const pages=loadPdf(process.argv[2],150);const pr=prepare(pages,{});
for(let i=0;i<pages.length;i++){const p=pages[i],e=pr.pages[i];let best=[];for(let x=0;x<80;x++){let n=0,m=0;for(let y=0;y<p.h;y++){const k=(y*p.w+x)*3;if(Math.min(p.rgb[k],p.rgb[k+1],p.rgb[k+2])<180)n++;if(e.ink[y*p.w+x])m++;}if(n>150)best.push(x+':'+n+'/'+m)}console.log(i,best.join(' '))}
