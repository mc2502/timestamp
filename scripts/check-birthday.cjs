// Isolated browser storage and synthetic photographs. No PS.Fit account or uploads.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err){res.writeHead(404).end();return}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=process.env.LIVE_URL||`http://127.0.0.1:${server.address().port}/`,engine=process.env.ENGINE||'chrome';
 const browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true,executablePath:process.env.WEBKIT_EXECUTABLE}:{channel:'chrome',headless:true});
 if(out)fs.mkdirSync(out,{recursive:true});const reports=[];
 try{
  for(const width of [390,320]){
   const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:2,hasTouch:true,timezoneId:'Asia/Seoul',serviceWorkers:'block'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.clock.setFixedTime(new Date('2026-12-01T16:00:00+09:00'));
   await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.birthdayQA={state,renderAll,renderDay,pickForSlot,rememberPlace,tick,mealsByDay,fullStreak};'});});
   await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&birthdayQA.state.loaded);
   const safeArea=`:root{--st:${width===320?20:47}px;--sb:${width===320?0:34}px}`;
   await page.addStyleTag({content:safeArea});
   const capture=async name=>{await page.locator('#view-calendar img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));if(out)await page.screenshot({path:path.join(out,`${engine}-${width}-${name}.png`)});};
   await page.locator('.tab[data-view="calendar"]').click();
   const original=await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height);
   assert.equal(await page.locator('[data-day="2026-12-10"]').isDisabled(),true);
   assert.equal(await page.locator('[data-day="2026-12-12"]').isDisabled(),true);
   assert.equal(await page.locator('[data-day="2026-12-11"]').isEnabled(),true);
   await page.locator('[data-day="2026-12-11"]').click();
   assert.match(await page.locator('#day-title').textContent(),/일군이 생일/);
   assert.equal(await page.locator('#day-say').textContent(),'미리 축하해요');
   assert.equal(await page.locator('[data-slot]:disabled').count(),4);
   assert.equal(await page.locator('#open-meal-transfer').isVisible(),false);
   assert.equal(await page.evaluate(()=>birthdayQA.state.records.length),0);
   assert.equal(await page.locator('#mon-sum').textContent(),'기록 없음');
   assert.equal(await page.locator('[data-day="2026-12-11"] .is-miss').evaluate(e=>getComputedStyle(e).filter),'grayscale(1)');
   await page.evaluate(()=>{window.pickers=0;document.querySelector('#input-photo').click=()=>pickers++;birthdayQA.pickForSlot(document.querySelector('[data-slot]'));});
   assert.equal(await page.evaluate(()=>pickers),0);
   const regularStamp=await page.locator('[data-day="2026-11-30"] img').count(); // not in the current month
   assert.equal(regularStamp,0);
   for(const family of ['odung','perpeng','samgun']){
    await page.evaluate(f=>{birthdayQA.state.family=f;birthdayQA.renderAll()},family);
    assert.match(await page.locator('#day-char').getAttribute('src'),new RegExp(`/birthday/${family}-cake-v1.png$`));
    assert.match(await page.locator('[data-day="2026-12-11"] .day-face').getAttribute('src'),new RegExp(`/birthday/${family}-stamp-v1.png$`));
    for(const meal of ['breakfast','lunch','dinner','snack'])assert.match(await page.locator(`[data-slot="${meal}"] img`).getAttribute('src'),new RegExp(`/birthday/slot-${meal}-v1.png$`));
    await capture(`${family}-preview`);
    const overlap=await page.evaluate(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('#day-say'));const text=r.getBoundingClientRect(),char=document.querySelector('#day-char').getBoundingClientRect();return text.left<char.right&&text.right>char.left&&text.top<char.bottom&&text.bottom>char.top});
    assert.equal(overlap,false,'birthday caption never overlaps the character');
    await page.locator('#day-slots').evaluate(e=>e.scrollLeft=e.scrollWidth);await page.waitForTimeout(200);
    await capture(`${family}-snack`);
    assert.ok(Math.abs(await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height)-original)<1,'birthday keeps card height');
   }
   // Real reload chooses the other birthday friend, ordinary incomplete stamps remain stable.
   await page.clock.setFixedTime(new Date('2026-12-02T16:00:00+09:00'));
   await page.evaluate(()=>{birthdayQA.state.family=localStorage.getItem('timestamp:family');birthdayQA.renderAll();birthdayQA.rememberPlace()});
   const birthdayBefore=await page.locator('[data-day="2026-12-11"] .day-face').getAttribute('src');
   const ordinaryBefore=await page.locator('[data-day="2026-12-01"] .day-face').getAttribute('src');
   await page.reload();await page.waitForFunction(()=>window.__tsBooted&&birthdayQA.state.loaded);
   await page.addStyleTag({content:safeArea});
   assert.notEqual(await page.locator('[data-day="2026-12-11"] .day-face').getAttribute('src'),birthdayBefore);
   assert.equal(await page.locator('[data-day="2026-12-01"] .day-face').getAttribute('src'),ordinaryBefore);
   assert.equal(await page.locator('[data-day="2026-12-11"]').getAttribute('aria-pressed'),'true');
   // On the actual birthday the normal meal opening times and upload rules return.
   await page.clock.setFixedTime(new Date('2026-12-11T16:00:00+09:00'));
   await page.evaluate(()=>birthdayQA.tick());
   assert.equal(await page.locator('[data-slot]:disabled').count(),0);
   assert.equal(await page.locator('#open-meal-transfer').isVisible(),true);
   assert.equal(await page.locator('#open-meal-transfer').isDisabled(),true);
   assert.equal(await page.locator('#day-say').textContent(),'생일 축하해요');
   await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d');x.fillStyle='#e9eedf';x.fillRect(0,0,160,160);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));
    window.birthdayFixtures=['breakfast','lunch','dinner','snack'].map((meal,i)=>({id:`birthday-${i}`,day:'2026-12-11',meal,takenAt:+new Date(`2026-12-11T${String([8,12,15,16][i]).padStart(2,'0')}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob,style:'none'}));
    birthdayQA.state.records=birthdayFixtures.slice(0,2);birthdayQA.renderAll();
   });
   assert.equal(await page.locator('#mon-sum').textContent(),'도장 0개');
   assert.equal(await page.locator('[data-day="2026-12-11"] .is-preview').count(),1);
   assert.equal(await page.locator('[data-day="2026-12-11"] .is-miss').evaluate(e=>getComputedStyle(e).filter),'grayscale(1)');
   await capture('partial');
   await page.evaluate(()=>{birthdayQA.state.records=birthdayFixtures;birthdayQA.renderAll()});
   assert.equal(await page.locator('#mon-sum').textContent(),'도장 1개');
   assert.equal(await page.locator('[data-day="2026-12-11"] .is-preview').count(),0);
   assert.equal(await page.locator('[data-day="2026-12-11"] .is-miss').count(),0);
   assert.equal(await page.evaluate(()=>birthdayQA.fullStreak(birthdayQA.mealsByDay())),1);
   for(const family of ['odung','perpeng','samgun']){await page.evaluate(f=>{birthdayQA.state.family=f;birthdayQA.renderAll()},family);await capture(`${family}-complete`);}
   // A past incomplete birthday is still incomplete, with quiet grey ink.
   await page.clock.setFixedTime(new Date('2026-12-12T16:00:00+09:00'));
   await page.evaluate(()=>{birthdayQA.state.records=[];birthdayQA.renderAll()});
   assert.equal(await page.locator('[data-day="2026-12-11"] .is-miss').count(),1);
   assert.equal(await page.locator('[data-day="2026-12-11"] .is-miss').evaluate(e=>getComputedStyle(e).filter),'grayscale(1)');
   await capture('missed');
   // Leaving the birthday restores every ordinary dish and caption.
   await page.locator('[data-day="2026-12-12"]').click();
   assert.equal(await page.locator('.meal-card.is-birthday').count(),0);
   assert.equal(await page.locator('#day-slots img[src*="/birthday/"]').count(),0);
   assert.doesNotMatch(await page.locator('#day-char').getAttribute('src'),/birthday/);
   const bounds=await page.evaluate(()=>({width:innerWidth,body:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,viewport:innerHeight,nav:document.querySelector('.tabs-in').getBoundingClientRect().top,send:document.querySelector('#open-meal-transfer').getBoundingClientRect().bottom}));
   assert.equal(bounds.width,bounds.body);assert.ok(bounds.height<=bounds.viewport+1,JSON.stringify(bounds));assert.ok(bounds.send+8<=bounds.nav,JSON.stringify(bounds));
   assert.deepEqual(errors,[]);reports.push({engine,width,preview:true,rotation:true,actualDay:true,complete:true,missed:true,bounds});await context.close();
  }
  console.log(JSON.stringify(reports,null,2));
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
