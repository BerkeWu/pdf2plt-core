const dump=require('./pdfjs_dump');const loadPdf=require('./loadpdf');
(async()=>{const f=process.argv[2];const a=(await dump(f,150,'/tmp/w/d'))[2],b=loadPdf(f,150)[2];
const mn=(p,x,y)=>{const k=(y*p.w+x)*3;return Math.min(p.rgb[k],p.rgb[k+1],p.rgb[k+2])};
for(const y of [800,900,1000]){let s1='',s2='';for(let x=360;x<640;x++){const A=mn(a,x,y),B=mn(b,x,y);if(A<235||B<235){s1+=x+':'+A+'/'+B+' '}}console.log(y,s1)}})();
