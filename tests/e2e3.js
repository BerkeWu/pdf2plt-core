const {chromium}=require('playwright');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,acceptDownloads:true});const pg=await ctx.newPage();
await pg.goto('http://localhost:8765/#/pages/plt2pdf/index');await pg.waitForTimeout(1200);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('.pick')]);await fc.setFiles('/tmp/banana.plt');await pg.waitForTimeout(1500);
await pg.locator('text=下一步：排版').click();await pg.waitForTimeout(1000);
await pg.locator('.chip >> text=自定义').first().click();await pg.locator('.row:has-text("宽度") input >> nth=0').fill('1200');await pg.waitForTimeout(500);
console.log(await pg.locator('.pinfo').innerText());
await pg.locator('text=查看分页预览').click();await pg.waitForTimeout(2000);
const dl=pg.waitForEvent('download',{timeout:120000});await pg.locator('text=生成 PDF').click();const d=await dl;await d.saveAs('/tmp/shots/strip.pdf');await br.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
