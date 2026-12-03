const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,acceptDownloads:true});const pg=await ctx.newPage();
const logs=[];pg.on('console',m=>{if(['error','warning'].includes(m.type()))logs.push(m.type()+': '+m.text())});pg.on('pageerror',e=>logs.push('PAGEERR '+e.message));
const plt=process.argv[2];
await pg.goto('http://localhost:8765/#/pages/plt2pdf/index');await pg.waitForTimeout(1500);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('.pick')]);await fc.setFiles(plt);await pg.waitForTimeout(2500);console.log(logs.join("\n"));
await pg.screenshot({path:'/tmp/shots/s1.png'});
// drag a selection
const box=await pg.locator('.canvas-wrap').boundingBox();
await pg.mouse.move(box.x+40,box.y+40);await pg.mouse.down();await pg.mouse.move(box.x+box.width*0.6,box.y+box.height*0.7,{steps:8});await pg.mouse.up();await pg.waitForTimeout(300);
await pg.screenshot({path:'/tmp/shots/s1b.png'});
await pg.locator('text=删除当前').click();await pg.waitForTimeout(200);
await pg.locator('text=下一步：排版').click();await pg.waitForTimeout(1500);await pg.screenshot({path:'/tmp/shots/s2.png',fullPage:true});
await pg.locator('.seg >> text=专业').click();await pg.waitForTimeout(800);await pg.screenshot({path:'/tmp/shots/s2pro.png',fullPage:true});
await pg.locator('text=查看分页预览').click();await pg.waitForTimeout(2500);await pg.screenshot({path:'/tmp/shots/s3.png',fullPage:true});
const dl=pg.waitForEvent('download',{timeout:120000});await pg.locator('text=生成 PDF').click();const d=await (await dl);await d.saveAs('/tmp/shots/out.pdf');await pg.waitForTimeout(800);await pg.screenshot({path:'/tmp/shots/s4.png',fullPage:true});
console.log('download',d.suggestedFilename(),fs.statSync('/tmp/shots/out.pdf').size);console.log(logs.slice(0,10).join('\n'));await br.close()})().catch(e=>{console.error('E2E FAIL',e.message);process.exit(1)});
