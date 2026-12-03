const dump=require('./pdfjs_dump');
(async()=>{const a=await dump(process.argv[2],150,'/tmp/w/d');a.forEach((p,i)=>console.log(i,p.w+'x'+p.h,JSON.stringify(p.texts.filter(t=>/^\s*\d+\s*[-–－]\s*\d+\s*$/.test(t.str)).map(t=>[t.str,Math.round(t.x),Math.round(t.y),Math.round(t.fs)])),p.texts.length))})()
