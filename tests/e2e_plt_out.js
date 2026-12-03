const {chromium}=require('playwright');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:390,height:844},acceptDownloads:true});const pg=await ctx.newPage();
await pg.goto('http://localhost:8765/#/pages/pdf2plt/index');await pg.waitForTimeout(1200);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('.pick')]);await fc.setFiles(process.argv[2]);
await pg.waitForSelector('text=拼接设置',{timeout:240000});await pg.waitForTimeout(500);
console.log((await pg.locator('.hint,.warn').first().innerText()).slice(0,100));
await pg.locator('text=预览完整纸样').click();await pg.waitForSelector('text=完整纸样预览',{timeout:300000});
const dl=pg.waitForEvent('download');await pg.locator('text=生成 PLT').click();const d=await dl;await d.saveAs(process.argv[3]);await br.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
