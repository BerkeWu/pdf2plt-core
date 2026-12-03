const {chromium}=require('playwright');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:390,height:844},acceptDownloads:true});const pg=await ctx.newPage();await pg.addInitScript(()=>{const o=URL.createObjectURL;window.__bl=[];URL.createObjectURL=function(b){window.__bl.push(b);return o.call(URL,b)}});
await pg.goto('http://localhost:8767/#/pages/pdf2plt/index');await pg.waitForTimeout(1200);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('.pick')]);await fc.setFiles(process.argv[2]);
await pg.waitForSelector('text=预览完整纸样',{timeout:300000});await pg.screenshot({path:'/tmp/shots/q2.png'});
console.log((await pg.evaluate(()=>document.body.innerText)).slice(0,500));
await pg.locator('text=预览完整纸样').click();await pg.waitForSelector('text=完整纸样预览',{timeout:300000});
await pg.locator('text=生成 PLT').click();await pg.waitForSelector('text=PLT 已生成');
await pg.locator('text=发送文件').click();await pg.waitForTimeout(2500);const b64=await pg.evaluate(async()=>{const b=window.__bl.filter(x=>x.size>2000).pop();if(!b)return null;const u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)});if(!b64)throw new Error('no blob');require('fs').writeFileSync(process.argv[3],Buffer.from(b64,'base64'));await br.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
