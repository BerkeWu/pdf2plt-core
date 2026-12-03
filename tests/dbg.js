const loadPdf=require('./loadpdf');const {prepare}=require('../core/p2p');
const pages=loadPdf(process.argv[2],150);const pr=prepare(pages,{});
pr.pages.forEach((e,i)=>console.log(i,e.pg.w,e.pg.h,JSON.stringify(e.valid),Object.keys(e).join(',')));
