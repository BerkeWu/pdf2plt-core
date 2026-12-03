const dump=require('./pdfjs_dump');
(async()=>{const a=await dump(process.argv[2],150,'/tmp/w/d');a.forEach((p,i)=>console.log(i,JSON.stringify(p.texts.filter(t=>/页码|SNOW|Snow|9927|5cm/.test(t.str)).map(t=>[t.str,Math.round(t.x),Math.round(t.y)]))))})()
