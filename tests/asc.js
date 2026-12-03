const dump=require('./pdfjs_dump');const {prepare}=require('../core/p2p');
(async()=>{let all=await dump(process.argv[2],150,'/tmp/w/d');all=all.filter((_,i)=>!process.argv[3].split(',').includes(String(i)));const pr=prepare(all,{});
const e=pr.pages[+process.argv[4]],w=e.pg.w;for(let y=40;y<150;y+=3){let s='';for(let x=40;x<260;x+=2)s+=e.ink[y*w+x]?'#':'.';console.log(s)}})();
