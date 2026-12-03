const P=require('../core/projection');let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m)}else console.log('ok',m)};
const corners={A:{x:1700,y:100},B:{x:1750,y:900},C:{x:150,y:880},D:{x:200,y:140}};
const H=P.calibrate(corners,210,297);
const m=(x,y)=>P.apply(H,x,y);
for(const [k,[x,y]] of Object.entries({A:[210,0],B:[210,297],C:[0,297],D:[0,0]})){const q=m(x,y);ok(Math.hypot(q.x-corners[k].x,q.y-corners[k].y)<1e-6,'corner '+k+' maps exactly')}
const Hi=P.invert(H);const q=m(105,148.5),r=P.apply(Hi,q.x,q.y);ok(Math.hypot(r.x-105,r.y-148.5)<1e-6,'inverse roundtrip');
// straight lines stay straight: collinear midpoints under projective map
const a=m(0,0),b=m(210,297),mid=m(105,148.5);const cross=(b.x-a.x)*(mid.y-a.y)-(b.y-a.y)*(mid.x-a.x);ok(Math.abs(cross)<1e-6,'diagonal midpoint stays on diagonal');
// pose: rotate 90 about centre, mirror
const Pm=P.poseMatrix({rot:90},100,50);const p=Pm(0,25);ok(Math.abs(p.x-50)<1e-9&&Math.abs(p.y-(-25))<1e-9||Math.abs(p.y-75)<1e-9,'rotate 90 keeps centre (got '+p.x.toFixed(1)+','+p.y.toFixed(1)+')');
const Mm=P.poseMatrix({mirrorX:true},100,50);const mp=Mm(10,10);ok(Math.abs(mp.x-90)<1e-9&&Math.abs(mp.y-10)<1e-9,'mirrorX');
// degenerate
try{P.calibrate({A:{x:0,y:0},B:{x:1,y:1},C:{x:2,y:2},D:{x:3,y:3}},210,297);ok(false,'degenerate should throw')}catch(e){ok(true,'degenerate corners rejected')}
process.exit(fail?1:0);
