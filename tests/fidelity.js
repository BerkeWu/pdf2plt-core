// fidelity: ours.plt vs truth.plt. rasterise at 2 px/mm, compare with tolerance via dilation, best shift search around bbox alignment
const fs=require('fs');const {parsePlt}=require('../core/plt');
function raster(d,S,ox,oy,W,H){const bm=new Uint8Array(W*H);for(const l of d.lines)for(let i=1;i<l.pts.length;i++){let x0=(l.pts[i-1].x-d.bounds.minX)*S+ox,y0=(d.bounds.maxY-l.pts[i-1].y)*S+oy,x1=(l.pts[i].x-d.bounds.minX)*S+ox,y1=(d.bounds.maxY-l.pts[i].y)*S+oy;const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)));for(let k=0;k<=n;k++){const x=Math.round(x0+(x1-x0)*k/n),y=Math.round(y0+(y1-y0)*k/n);if(x>=0&&y>=0&&x<W&&y<H)bm[y*W+x]=1}}return bm}
function dil(bm,W,H,r){const o=new Uint8Array(bm.length);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(bm[y*W+x])for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<W&&yy<H)o[yy*W+xx]=1}return o}
const a=parsePlt(fs.readFileSync(process.argv[2])),b=parsePlt(fs.readFileSync(process.argv[3]));
const S=2,W=Math.ceil(Math.max(a.bounds.w,b.bounds.w)*S)+40,H=Math.ceil(Math.max(a.bounds.h,b.bounds.h)*S)+40;
console.log('ours',a.bounds.w.toFixed(1),'x',a.bounds.h.toFixed(1),'truth',b.bounds.w.toFixed(1),'x',b.bounds.h.toFixed(1),'len m',(a.totalLengthMm/1e3).toFixed(2),(b.totalLengthMm/1e3).toFixed(2));
const B=raster(b,S,20,20,W,H),Bd=dil(B,W,H,2);let best=null;
for(let sy=-16;sy<=16;sy+=1)for(let sx=-16;sx<=16;sx+=1){const A=raster(a,S,20+sx,20+sy,W,H);let hit=0,n=0;for(let i=0;i<A.length;i++)if(A[i]){n++;if(Bd[i])hit++}const sc=hit/Math.max(1,n);if(!best||sc>best.sc)best={sc,sx,sy}}
const A=raster(a,S,20+best.sx,20+best.sy,W,H),Ad=dil(A,W,H,2);let nb=0,hb=0,na=0,ha=0;for(let i=0;i<A.length;i++){if(A[i]){na++;if(Bd[i])ha++}if(B[i]){nb++;if(Ad[i])hb++}}
console.log('shift mm',(best.sx/S).toFixed(1),(best.sy/S).toFixed(1),'ours-on-truth(1mm tol)',(ha/na*100).toFixed(1)+'%','truth-covered-by-ours',(hb/nb*100).toFixed(1)+'%');
