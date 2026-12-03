const dump=require('./pdfjs_dump');const {prepare,inferLayout}=require('../core/p2p');
(async()=>{let all=await dump(process.argv[2],150,'/tmp/w/d');all=all.filter((_,i)=>!process.argv[3].split(',').includes(String(i)));const pr=prepare(all,{});
console.log('removed',pr.removedBoilerplate);
pr.pages.forEach((e,i)=>{const {w,h}=e.pg;let n=0,n2=0;for(let y=60;y<140;y++)for(let x=55;x<200;x++)n+=e.ink[y*w+x];console.log(i,'label zone ink',n,'valid',JSON.stringify(e.valid))})})();
