const dump=require('./pdfjs_dump');const loadPdf=require('./loadpdf');const {prepare}=require('../core/p2p');
(async()=>{const f=process.argv[2];const A=await dump(f,150,'/tmp/w/d'),B=loadPdf(f,150);
const pa=prepare(A,{}),pb=prepare(B,{});
for(const i of [2,3]){const a=pa.pages[i],b=pb.pages[i];const w=a.pg.w;const cnt=(p,x0,y0,x1,y1)=>{let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)n+=p.ink[y*w+x];return n};
console.log('page',i,'diag region ink pdfjs',cnt(a,360,680,650,1240),'poppler',cnt(b,360,680,650,1240),' all',cnt(a,0,0,w,a.pg.h),cnt(b,0,0,w,b.pg.h),'valid',JSON.stringify(a.valid),JSON.stringify(b.valid),'frame',JSON.stringify(pa.frameConsensus),JSON.stringify(pb.frameConsensus))}})();
