const dump=require('./pdfjs_dump');const fs=require('fs');const {prepare,finish,labelLayout,planFromLabels,inferLayout}=require('../core/p2p');
(async()=>{const all=await dump(process.argv[2],150,'/tmp/w/d');const keepAll=process.argv[4]==='all';
const plan=planFromLabels(all);let pr,L;
if(plan){const pages=plan.keep.map(i=>all[i]);pr=prepare(pages,{});L=labelLayout(pr,plan.cells);console.log('labels',plan.rows+'x'+plan.cols,'pad',plan.padded,'excl',JSON.stringify(plan.excluded),'ow',JSON.stringify(L.overlapPx))}
else{pr=prepare(all,{});L=inferLayout(pr,{});console.log('no labels')}
const r=finish(pr,L,{keepOuter:true,keepAll});fs.writeFileSync(process.argv[3],r.plt);console.log('ow2',JSON.stringify(r.ow2),'lines',r.lines.length,r.widthMm.toFixed(0)+'x'+r.heightMm.toFixed(0))})();
