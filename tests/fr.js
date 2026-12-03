const dump=require('./pdfjs_dump');const {prepare}=require('../core/p2p');
(async()=>{let all=await dump(process.argv[2],150,'/tmp/w/d');const ex=process.argv[3].split(',').filter(Boolean).map(Number);all=all.filter((_,i)=>!ex.includes(i));const pr=prepare(all,{});
console.log(JSON.stringify(pr.frameConsensus));const e=pr.pages[1];console.log('page1 frame',JSON.stringify(e.frame),'valid',JSON.stringify(e.valid),all[0].w,all[0].h)})();
