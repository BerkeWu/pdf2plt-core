const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,acceptDownloads:true});const pg=await ctx.newPage();
const logs=[];pg.on('console',m=>{if(m.type()==='error')logs.push(m.text().slice(0,200))});pg.on('pageerror',e=>logs.push('PAGEERR '+e.message));
await pg.goto('http://localhost:8765/#/pages/pdf2plt/index');await pg.waitForTimeout(1200);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('.pick')]);await fc.setFiles(process.argv[2]);
await pg.waitForSelector('text=拼接设置',{timeout:120000});await pg.waitForTimeout(3500);await pg.screenshot({path:'/tmp/shots/q1.png'});
console.log('imgs',await pg.locator('.timg').count(),'cells',await pg.locator('.cell').count());
console.log((await pg.locator('.hint,.warn').first().innerText()).slice(0,120));
if(await pg.locator('text=暂不应用').count())await pg.locator('text=暂不应用').click();
console.log('skip input', await pg.locator('.row:has-text("跳过第") input').inputValue());
await pg.locator('.chip >> text=自定义').click();await pg.waitForTimeout(2500);await pg.screenshot({path:'/tmp/shots/q2.png'});
const st=pg.locator('.oe .stage');const b=await st.boundingBox();console.log('stage',b);
// drag the orange line: find via screenshot guess -> just drag from centre horizontally
await pg.mouse.move(b.x+b.width/2,b.y+b.height/2);await pg.mouse.down();await pg.mouse.move(b.x+b.width/2-25,b.y+b.height/2,{steps:6});await pg.screenshot({path:'/tmp/shots/q3.png'});await pg.mouse.up();
console.log('val',await pg.locator('.oe .val').innerText());
await pg.locator('.oe .ok').click();await pg.waitForTimeout(400);
await pg.locator('text=预览完整纸样').click();await pg.waitForSelector('text=完整纸样预览',{timeout:180000});await pg.waitForTimeout(600);await pg.screenshot({path:'/tmp/shots/q4.png'});
await pg.locator('text=生成 PLT').click();await pg.waitForSelector('text=PLT 已生成');await pg.waitForTimeout(800);await pg.screenshot({path:'/tmp/shots/q5.png',fullPage:true});
console.log(logs.slice(0,5).join('\n'));await br.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
