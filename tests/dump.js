const fs=require('fs');const {parsePlt}=require('../core/plt');const L=require('../core/layout');
const f=process.argv[2];const d=parsePlt(fs.readFileSync(f));const p=L.defaultParams();if(process.argv[3])p.paper=L.paperByName(process.argv[3]);
p.overview=false;p.orient=L.chooseOrientation(d,p).best;const plan=L.buildPlan(d,p);
console.log(d.bounds.w.toFixed(3),d.bounds.h.toFixed(3),d.lines.length,plan.nx,plan.ny,plan.effectivePages,plan.pages.length);
for(const pg of plan.pages){let l=0;for(const pa of pg.paths)for(let i=1;i<pa.pts.length;i++)l+=Math.hypot(pa.pts[i].x-pa.pts[i-1].x,pa.pts[i].y-pa.pts[i-1].y);console.log(pg.label,pg.paths.length,l.toFixed(2));}
