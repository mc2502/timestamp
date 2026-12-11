// Isolated storage and synthetic photographs only. The surprise follows a successful local save.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR;
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'chrome',headless:true}),base=`http://127.0.0.1:${server.address().port}/`;
 if(out)fs.mkdirSync(out,{recursive:true});
 async function boot(width=402,height=874,reduced=false){
  const context=await browser.newContext({viewport:{width,height},timezoneId:'Asia/Seoul',deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'}),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-11T12:10:00+09:00'));
  await page.route('**/js/db.js?*',async r=>{const response=await r.fetch();let body=(await response.text()).replace('export const put =','const basePut =');body+='\nexport const put=async(...args)=>{if(window.failSave)throw new DOMException("fixture","QuotaExceededError");return basePut(...args)};';await r.fulfill({response,body})});
  await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.qa={state,settings,db,quickSave,startEdit,editorDone,editorSave,closeEditor,showBirthdaySurprise,get ed(){return ed}};'})});
  await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=c.height=300;const x=c.getContext('2d');x.fillStyle='#e5d9c7';x.fillRect(0,0,300,300);x.fillStyle='#fffaf0';x.beginPath();x.arc(150,150,100,0,Math.PI*2);x.fill();const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));window.fixturePhoto=new File([blob],'fixture.jpg',{type:'image/jpeg',lastModified:Date.now()})});
  return{context,page,errors};
 }
 try{
  for(const [width,height] of [[402,874],[320,568]]){
   const {context,page,errors}=await boot(width,height);
   const save=(day,meal)=>page.evaluate(async({day,meal})=>qa.quickSave(fixturePhoto,{target:{day,meal,plain:true}}),{day,meal});
   assert(await page.locator('#birthday-surprise').isHidden());
   await save('2026-12-11','breakfast');assert(await page.locator('#birthday-surprise').isHidden(),'breakfast is not the trigger');
   await save('2026-12-10','lunch');assert(await page.locator('#birthday-surprise').isHidden(),'backfilling another day is not the trigger');
   await page.evaluate(()=>window.failSave=true);await save('2026-12-11','lunch');
   assert(await page.locator('#birthday-surprise').isHidden(),'failed save must not celebrate');
   assert.equal(await page.evaluate(()=>localStorage.getItem('timestamp:birthday-lunch:2026-12-11')),null);
   await page.evaluate(()=>window.failSave=false);await save('2026-12-11','lunch');
   assert(await page.locator('#birthday-surprise').isVisible());
   assert.equal(await page.evaluate(async()=>(await qa.db.all()).filter(r=>r.day==='2026-12-11'&&r.meal==='lunch').length),1);
   assert.equal(await page.locator('#birthday-confetti i').count(),20);
   await page.locator('#birthday-friends img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
   assert.equal(await page.locator('#birthday-friends img').count(),3,'all three friends join the birthday');
   assert.match(await page.locator('#birthday-friends img').nth(2).getAttribute('src'),/samgun-surprise-v1/);
   assert.equal((await page.locator('#birthday-surprise-title').innerText()).replace(/\s+/g,' '),'일군이의 생일을 축하합니다');
   assert.equal(await page.locator('#birthday-surprise-note').innerText(),'맛점해라 닌겐');
   assert.equal(await page.locator('.birthday-thanks').innerText(),'확인');
   assert.equal(await page.locator('.birthday-thanks').evaluate(e=>getComputedStyle(e).textAlign),'center');
   await page.locator('.birthday-thanks').focus();await page.keyboard.press('Tab');assert(await page.locator('.birthday-close').evaluate(e=>e===document.activeElement));
   await page.keyboard.press('Shift+Tab');assert(await page.locator('.birthday-thanks').evaluate(e=>e===document.activeElement));
   const bounds=await page.locator('.birthday-card').evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth}});
   assert(bounds.x>=16&&bounds.y>=0&&bounds.right<=width-16&&bounds.bottom<=height&&!bounds.overflow,JSON.stringify(bounds));
   if(out){await page.waitForTimeout(350);await page.screenshot({path:path.join(out,`birthday-lunch-${width}.png`)})}
   await page.keyboard.press('Escape');assert(await page.locator('#birthday-surprise').isHidden());assert.equal(await page.locator('#app').evaluate(e=>e.inert),false);
   await save('2026-12-11','lunch');assert(await page.locator('#birthday-surprise').isHidden(),'replacement is not a second celebration');
   await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);assert(await page.locator('#birthday-surprise').isHidden(),'reload never triggers the card');
   await page.evaluate(()=>qa.showBirthdaySurprise({day:'2026-12-11',meal:'lunch'}));assert(await page.locator('#birthday-surprise').isHidden(),'seen flag survives reload');
   assert.deepEqual(errors,[]);await context.close();console.log(`PASS ${width}: calendar save, failure/retry, once-only, reload, focus and layout`);
  }
  const {context,page,errors}=await boot(402,874,true);
  await page.evaluate(async()=>{qa.settings.characters=['samgun'];await qa.startEdit(fixturePhoto);qa.ed.style='none';Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('cancelled','AbortError')}});await qa.editorSave()});
  assert(await page.locator('#birthday-surprise').isHidden());assert.equal(await page.evaluate(async()=>(await qa.db.all()).length),0,'cancelled share does not save or celebrate');
  await page.evaluate(async()=>{window.failSave=true;await qa.editorDone()});assert(await page.locator('#birthday-surprise').isHidden());assert(await page.locator('#editor').isVisible());
  await page.evaluate(async()=>{window.failSave=false;Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{}});await qa.editorSave()});
  assert(await page.locator('#birthday-surprise').isVisible());assert(await page.locator('#editor').isHidden());
  assert.equal(await page.locator('#birthday-confetti i').count(),0);assert.equal(await page.locator('.birthday-card').evaluate(e=>getComputedStyle(e).animationName),'none');
  assert.equal(await page.locator('#birthday-friends img').count(),3,'birthday cast stays complete with a single selected character');
  assert.match(await page.locator('#birthday-friends img').nth(2).getAttribute('src'),/samgun-surprise-v1/);
  await page.locator('.birthday-thanks').click();assert(await page.locator('#birthday-surprise').isHidden());
  await page.clock.setFixedTime(new Date('2026-12-12T12:10:00+09:00'));await page.evaluate(()=>qa.showBirthdaySurprise({day:'2026-12-12',meal:'lunch'}));assert(await page.locator('#birthday-surprise').isHidden());
  assert.deepEqual(errors,[]);await context.close();console.log('PASS editor share cancellation/failure/success, complete cast, reduced motion, ordinary dates');
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
