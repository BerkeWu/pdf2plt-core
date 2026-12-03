const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,acceptDownloads:true});const pg=await ctx.newPage();
const logs=[];pg.on('console',m=>{if(m.type()==='error')logs.push(m.text().slice(0,200))});pg.on('pageerror',e=>logs.push('PAGEERR '+e.message));
await pg.goto('http://localhost:8765/#/pages/plt2pdf/index');await pg.waitForTimeout(1500);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('.pick')]);await fc.setFiles(process.argv[2]);await pg.waitForTimeout(2000);
await pg.locator('text=下一步：排版').click();await pg.waitForTimeout(1500);await pg.screenshot({path:'/tmp/shots/n1.png'});
// custom -> auto switch to pro
await pg.locator('.chip >> text=自定义').first().click();await pg.waitForTimeout(500);
console.log('mode pro on?',await pg.locator('.seg .on').innerText());
await pg.locator('.row:has-text("宽度") input >> nth=0').fill('600');await pg.waitForTimeout(600);
console.log('info:',await pg.locator('.pinfo').innerText());
await pg.screenshot({path:'/tmp/shots/n2.png'});
// drag pattern on preview
const b=await pg.locator('.mini').boundingBox();const offBefore=await pg.locator('input.num').nth(0).inputValue().catch(()=>null);
await pg.mouse.move(b.x+b.width/2,b.y+100);await pg.mouse.down();await pg.mouse.move(b.x+b.width/2+30,b.y+120,{steps:5});await pg.mouse.up();await pg.waitForTimeout(500);
console.log('info after drag:',await pg.locator('.pinfo').innerText());
// scroll: pinned preview stays
await pg.evaluate(()=>window.scrollTo(0,600));await pg.waitForTimeout(300);const b2=await pg.locator('.mini').boundingBox();console.log('mini top after scroll',b2.y);await pg.screenshot({path:'/tmp/shots/n3.png'});
await pg.evaluate(()=>window.scrollTo(0,0));
await pg.locator('.chip >> text=单页输出').click();await pg.waitForTimeout(600);console.log('single info:',await pg.locator('.pinfo').innerText());await pg.screenshot({path:'/tmp/shots/n4.png'});
await pg.locator('.chip >> text=A3').click();await pg.waitForTimeout(600);console.log('A3 info:',await pg.locator('.pinfo').innerText());
// leave & re-enter
await pg.goto('http://localhost:8765/#/pages/index/index');await pg.waitForTimeout(500);await pg.goto('http://localhost:8765/#/pages/plt2pdf/index');await pg.waitForTimeout(1000);
console.log('reentry shows picker:',await pg.locator('.pick').count());
console.log(logs.join('\n'));await br.close()})().catch(e=>{console.error('E2E FAIL',e.message);process.exit(1)});
