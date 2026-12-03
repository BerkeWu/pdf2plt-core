const {chromium}=require('playwright');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:844,height:390},deviceScaleFactor:1});const pg=await ctx.newPage();
const logs=[];pg.on('console',m=>{if(m.type()==='error')logs.push(m.text().slice(0,200))});pg.on('pageerror',e=>logs.push('PAGEERR '+e.message));
pg.on('dialog',d=>d.accept());
await pg.goto('http://localhost:8765/#/pages/projector/index');await pg.waitForTimeout(1200);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('text=选择文件')]);await fc.setFiles(process.argv[2]);await pg.waitForSelector('text=确认并投影',{timeout:60000});await pg.waitForTimeout(800);
// drag frame from inside
const st=await pg.locator('.stage').boundingBox();const cx=st.x+st.width/2,cy=st.y+st.height/2;
await pg.screenshot({path:'/tmp/shots/k1.png'});
await pg.mouse.move(cx,cy);await pg.mouse.down();await pg.mouse.move(cx+120,cy-30,{steps:6});await pg.mouse.up();await pg.waitForTimeout(300);await pg.screenshot({path:'/tmp/shots/k2.png'});
// save scheme via modal (uni.showModal editable) -> try
await pg.locator('text=保存方案').click();await pg.waitForTimeout(500);await pg.screenshot({path:'/tmp/shots/k3.png'});
const inp=pg.locator('.uni-modal input, .uni-modal textarea');if(await inp.count()){await inp.first().fill('方案甲');await pg.locator('.uni-modal__btn_primary').click();await pg.waitForTimeout(400);}
await pg.locator('text=全部方案').click();await pg.waitForTimeout(300);
await pg.locator('.sch >> text=方案甲').click();await pg.waitForTimeout(800);await pg.screenshot({path:'/tmp/shots/k4.png'});
console.log('stage now show?',await pg.locator('text=重新校准').count());
await pg.locator('.cc >> text=星空蓝').click();await pg.locator('text=10cm 辅助网格').click();await pg.waitForTimeout(400);await pg.screenshot({path:'/tmp/shots/k5.png'});
// slider drag
const sl=await pg.locator('.ns').first().boundingBox();await pg.mouse.move(sl.x+10,sl.y+sl.height/2);await pg.mouse.down();await pg.mouse.move(sl.x+sl.width*0.8,sl.y+sl.height/2,{steps:5});await pg.mouse.up();
console.log('slider text',await pg.locator('.ns').first().innerText());
await pg.locator('.cc >> text=黑色').click();await pg.waitForTimeout(300);await pg.screenshot({path:'/tmp/shots/k6.png'});
console.log(logs.join('\n'));await br.close()})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
