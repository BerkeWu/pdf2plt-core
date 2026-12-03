const {chromium}=require('playwright');
(async()=>{const br=await chromium.launch();const ctx=await br.newContext({viewport:{width:390,height:844}});const pg=await ctx.newPage();
pg.on('console',m=>console.log(m.type(),m.text().slice(0,300)));pg.on('pageerror',e=>console.log('PAGEERR',e.message));
await pg.addInitScript(()=>{const o=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){console.log('input.click type='+this.type+' accept='+this.accept+' inDom='+document.contains(this));return o.apply(this,arguments)};});
await pg.addInitScript(()=>{document.addEventListener('change',e=>console.log('CHANGE on',e.target.tagName,e.target.files&&e.target.files.length),true);document.addEventListener('input',e=>console.log('INPUT on',e.target.tagName),true)});
await pg.goto('http://localhost:8765/#/pages/plt2pdf/index');await pg.waitForTimeout(1500);
const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('.pick')]);console.log('chooser multiple',fc.isMultiple());await fc.setFiles(process.argv[2]);await pg.waitForTimeout(1500);
console.log('inputs left',await pg.evaluate(()=>document.querySelectorAll('input[type=file]').length));
console.log('canvas',await pg.evaluate(()=>!!document.querySelector('.canvas-wrap')));await br.close()})();
