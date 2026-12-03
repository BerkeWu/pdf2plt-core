const {chromium}=require('playwright');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:844,height:390},deviceScaleFactor:1});const pg=await ctx.newPage();
const logs=[];pg.on('console',m=>{if(m.type()==='error')logs.push(m.text().slice(0,200))});pg.on('pageerror',e=>logs.push('PAGEERR '+e.message));
await pg.goto('http://localhost:8765/#/pages/projector/index');await pg.waitForTimeout(1200);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('text=选择文件')]);await fc.setFiles(process.argv[2]);await pg.waitForSelector('text=确认并投影',{timeout:60000});await pg.waitForTimeout(800);
await pg.screenshot({path:'/tmp/shots/j1.png'});
await pg.locator('text=确认并投影').click();await pg.waitForTimeout(600);await pg.screenshot({path:'/tmp/shots/j2.png'});
await pg.locator('.seg >> text=旋转').click();await pg.locator('text=+0.1°').click();await pg.locator('text=左右镜像').click();await pg.waitForTimeout(300);await pg.screenshot({path:'/tmp/shots/j3.png'});
console.log(logs.join('\n'));await br.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
