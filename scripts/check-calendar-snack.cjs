// Isolated local records and synthetic photographs only. No real account or upload.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR;
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err){res.writeHead(404).end();return}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const engine=process.env.ENGINE||'chrome';
 const browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true,executablePath:process.env.WEBKIT_EXECUTABLE}:{channel:'chrome',headless:true});
 const reports=[];if(out)fs.mkdirSync(out,{recursive:true});
 try{
  for(const width of[402,320]){
   const context=await browser.newContext({viewport:{width,height:874},deviceScaleFactor:2,hasTouch:true,timezoneId:'Asia/Seoul',serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await page.clock.setFixedTime(new Date('2026-12-01T16:00:00+09:00'));
   await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.snackQA={state,db,renderAll,renderDay,showView,quickSave,slotOpensAt,mealsByDay,fullStreak,readyToKeep,closeEditor,get ed(){return ed},get active(){return activeWork}};'});});
   await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.__tsBooted&&snackQA.state.loaded);
   await page.addStyleTag({content:':root{--st:62px;--sb:34px}'});
   await page.locator('.tab[data-view="calendar"]').click();
   assert.equal(await page.locator('[data-slot]').count(),4);assert.equal(await page.locator('[data-slot="snack"]').count(),1);
   if(out&&width===402)await page.screenshot({path:path.join(out,`${engine}-calendar-start.png`)});
   const originalHeight=await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height);
   const tile=await page.locator('[data-slot="lunch"]').evaluate(e=>e.getBoundingClientRect().width);
   assert.ok(Math.abs(tile-((width-40-32-84-16)/3))<1,'keep the original three-column tile size');
   await page.evaluate(async()=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=180;const x=canvas.getContext('2d');x.fillStyle='#dfedcf';x.fillRect(0,0,180,180);window.photoBlob=await new Promise(r=>canvas.toBlob(r,'image/jpeg'));
    window.testPhoto=new File([photoBlob],'snack.jpg',{type:'image/jpeg',lastModified:Date.now()});window.pickerCalls=0;window.autoPhoto=false;
    const input=document.querySelector('#input-photo');input.click=()=>{window.pickerCalls++;if(!autoPhoto){input.dispatchEvent(new Event('cancel'));return}const data=new DataTransfer();data.items.add(testPhoto);input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}))};
   });
   if(engine!=='webkit'){
    const cdp=await context.newCDPSession(page),box=await page.locator('#day-slots').boundingBox(),x=box.x+box.width-20,y=box.y+32;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let n=1;n<=8;n++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-n*15,y:y+n*2}]});await page.waitForTimeout(20)}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(500);
    assert.ok(await page.locator('#day-slots').evaluate(s=>s.scrollLeft>0),'native horizontal swipe moves the row');
    assert.equal(await page.evaluate(()=>pickerCalls),0,'swiping never opens the picker');
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.refreshState||null),null,'horizontal swipe does not start pull refresh');
   }
   const end=async()=>{await page.locator('#day-slots').evaluate(s=>s.scrollLeft=s.scrollWidth);await page.waitForTimeout(220)};await end();
   if(out&&width===402)await page.screenshot({path:path.join(out,`${engine}-calendar-snack-end.png`)});
   // A real tap still works after dragging. Each snack gets its own slot, followed by one empty slot.
   const emptySnack='[data-slot="snack"]:not([data-photo])',dish=()=>page.locator(emptySnack+' .slot-dish').getAttribute('src');
   const snackLabels=()=>page.locator('[data-slot="snack"]').evaluateAll(b=>b.map(e=>e.closest('.slot').querySelector('.slot-lb').textContent.trim()));
   assert.deepEqual(await snackLabels(),['간식'],'a lone snack slot is just 간식');
   assert.match(await dish(),/slot\/snack\.png$/);
   await page.evaluate(()=>autoPhoto=true);
   await page.locator(emptySnack).tap();await page.waitForFunction(()=>snackQA.state.records.length===1&&!snackQA.active);
   const firstId=await page.evaluate(()=>snackQA.state.records[0].id);
   assert.equal(await page.locator('[data-slot="snack"]').count(),2);assert.equal(await page.locator(emptySnack).count(),1);
   assert.match(await dish(),/slot\/snack-2\.png$/,'the next empty snack slot shows the other dish');
   assert.deepEqual(await snackLabels(),['간식 1','간식 2'],'two or more snack slots are numbered');
   await page.waitForTimeout(240);await page.locator(emptySnack).tap();await page.waitForFunction(()=>snackQA.state.records.length===2&&!snackQA.active);
   assert.ok(await page.evaluate(id=>snackQA.state.records.some(r=>r.id===id),firstId));
   // Two snacks fill both snack slots: no third empty slot.
   assert.equal(await page.locator('[data-slot="snack"]').count(),2);assert.equal(await page.locator(emptySnack).count(),0);assert.equal(await page.locator('#day-slots .slot-more').count(),0);
   assert.deepEqual(await snackLabels(),['간식 1','간식 2']);
   // A third snack from instant save opens the stamp screen instead, and keeping it there is refused.
   await page.evaluate(()=>snackQA.quickSave(testPhoto));await page.waitForFunction(()=>snackQA.ed?.ready&&!snackQA.active);
   assert.equal(await page.evaluate(()=>snackQA.ed.meal),'snack');assert.match(await page.locator('#ed-feedback').textContent(),/간식\s*사진이\s*두\s*장/);
   assert.equal(await page.evaluate(()=>snackQA.readyToKeep(snackQA.ed)),false);assert.equal(await page.evaluate(()=>snackQA.state.records.length),2);
   await page.evaluate(()=>snackQA.closeEditor());await page.waitForSelector('#editor',{state:'hidden'});
   // Labels stay inside their own tile, even on the narrowest screen.
   const fits=await page.locator('#day-slots .slot').evaluateAll(slots=>slots.map(slot=>{const t=slot.getBoundingClientRect(),l=slot.querySelector('.slot-lb'),r=document.createRange();r.selectNodeContents(l);const b=r.getBoundingClientRect();return b.left>=t.left-0.5&&b.right<=t.right+0.5}));
   assert.ok(fits.every(Boolean),'every slot label fits its tile: '+JSON.stringify(fits));
   assert.match(await page.locator(`[data-photo="${firstId}"]`).getAttribute('aria-label'),/지우거나 바꾸기/);
   // A photo slot opens the photo viewer instead of the picker; replacing from there stays stamp-free and in place.
   const calls=await page.evaluate(()=>pickerCalls);
   await page.waitForTimeout(240);await page.locator(`[data-photo="${firstId}"]`).tap();await page.waitForSelector('#viewer',{state:'visible'});
   assert.equal(await page.evaluate(()=>pickerCalls),calls,'tapping a photo slot does not open the picker');
   assert.equal(await page.locator('#vw-del').isVisible(),true);assert.equal(await page.locator('#vw-replace').isVisible(),true);
   if(out&&width===402)await page.screenshot({path:path.join(out,`${engine}-snack-viewer.png`)});
   await page.locator('#vw-replace').click();await page.waitForFunction(id=>!snackQA.active&&!snackQA.state.records.some(r=>r.id===id),firstId);
   assert.equal(await page.evaluate(()=>snackQA.state.records.length),2);
   assert.deepEqual(await page.evaluate(()=>snackQA.state.records.map(r=>[r.meal,r.style])),[['snack','none'],['snack','none']]);
   assert.equal(await page.locator('#editor').isVisible(),false,'calendar replacement does not open the stamp screen');
   assert.equal(await page.locator('[data-day="2026-12-01"] .day-dots i.on').count(),0);
   assert.equal(await page.locator('[data-day="2026-12-01"] .day-seal').count(),0);
   assert.equal(await page.locator('#open-meal-transfer').isDisabled(),true);
   assert.equal(await page.evaluate(()=>snackQA.fullStreak(snackQA.mealsByDay())),0);
   assert.ok(Math.abs((await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height))-originalHeight)<1,'saving snacks does not grow the card');
   for(const family of['odung','perpeng','samgun']){await page.evaluate(f=>{snackQA.state.family=f;snackQA.renderDay()},family);await page.locator('#day-char').evaluate(i=>i.decode());assert.match(await page.locator('#day-char').getAttribute('src'),new RegExp(family+'-snack.png'));if(out&&width===402)await page.screenshot({path:path.join(out,`${engine}-${family}-snack.png`)});}
   const before=await page.locator('#day-slots').evaluate(s=>s.scrollLeft);await page.evaluate(()=>snackQA.renderAll());assert.equal(await page.locator('#day-slots').evaluate(s=>s.scrollLeft),before);
   await page.locator('.tab[data-view="album"]').click();await page.locator('.tab[data-view="calendar"]').click();assert.equal(await page.locator('#day-slots').evaluate(s=>s.scrollLeft),before);
   await page.evaluate(async()=>{for(const[i,meal]of['breakfast','lunch','dinner'].entries())await snackQA.db.put({id:'main-'+meal,day:'2026-12-01',meal,takenAt:+new Date('2026-12-01T'+String([8,12,15][i]).padStart(2,'0')+':00:00+09:00'),createdAt:Date.now(),blob:photoBlob,thumb:photoBlob});snackQA.state.records=await snackQA.db.all();snackQA.renderAll()});
   await page.waitForFunction(()=>document.querySelector('#open-meal-transfer').textContent==='식단 보내기');
   assert.equal(await page.locator('#open-meal-transfer').isDisabled(),false);assert.match(await page.locator('#day-char').getAttribute('src'),/full.png$/);
   assert.equal(await page.locator('[data-day="2026-12-01"] .day-seal').count(),1);
   const payload=await page.evaluate(async()=>{const{selectMeals}=await import('./js/meal-transfer-model.js?v='+document.querySelector('script[src*="app.js"]').src.split('?v=')[1]);return selectMeals(snackQA.state.records,'2026-12-01').map(r=>r.meal)});assert.deepEqual(payload,['breakfast','lunch','dinner','snack','snack']);
   // Main-meal photo slots also open the viewer; deleting there removes just that photo.
   await page.locator('[data-slot="lunch"]').scrollIntoViewIfNeeded();await page.waitForTimeout(240);await page.locator('[data-slot="lunch"]').tap();await page.waitForSelector('#viewer',{state:'visible'});assert.match(await page.locator('#vw-t').textContent(),/점심/);
   await page.locator('#viewer [data-close]').click();await page.waitForSelector('#viewer',{state:'hidden'});
   const lastSnack=await page.evaluate(()=>snackQA.state.records.filter(r=>r.meal==='snack').at(-1).id);
   await page.locator(`[data-photo="${lastSnack}"]`).scrollIntoViewIfNeeded();await page.waitForTimeout(240);await page.locator(`[data-photo="${lastSnack}"]`).tap();await page.waitForSelector('#viewer',{state:'visible'});await page.locator('#vw-del').click();await page.waitForSelector('#viewer',{state:'hidden'});
   assert.equal(await page.evaluate(()=>snackQA.state.records.filter(r=>r.meal==='snack').length),1);assert.equal(await page.locator('[data-slot="snack"]').count(),2);
   await page.locator('#mon-prev').click();await page.locator('[data-day="2026-11-30"]').click();assert.equal(await page.locator('#day-slots').evaluate(s=>s.scrollLeft),0,'new day starts at breakfast');await end();
   await page.locator('[data-slot="snack"]').tap();await page.waitForFunction(()=>snackQA.state.records.some(r=>r.day==='2026-11-30')&&!snackQA.active);
   assert.equal(await page.evaluate(()=>new Date(snackQA.state.records.find(r=>r.day==='2026-11-30').takenAt).toISOString()),'2026-11-30T06:30:00.000Z');
   await page.clock.setFixedTime(new Date('2026-12-01T00:30:00+09:00'));assert.equal(await page.evaluate(()=>snackQA.slotOpensAt('2026-12-01','snack')),null);
   // May 2027 has six calendar rows: no page overflow or overlap with navigation.
   await page.clock.setFixedTime(new Date('2027-05-20T16:00:00+09:00'));
   await page.evaluate(()=>{snackQA.state.month=new Date(2027,4,1);snackQA.state.selectedDay='2027-05-20';snackQA.renderAll()});
   const bounds=await page.evaluate(()=>{let s=document.querySelector('#day-slots'),card=document.querySelector('.meal-card'),button=document.querySelector('#open-meal-transfer'),tabs=document.querySelector('.tabs-in');return{width:innerWidth,body:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,viewport:innerHeight,cardHeight:card.getBoundingClientRect().height,sendBottom:button.getBoundingClientRect().bottom,tabsTop:tabs.getBoundingClientRect().top,slots:s.scrollWidth>s.clientWidth}});
   if(out)await page.screenshot({path:path.join(out,`${engine}-six-weeks-${width}.png`)});
   assert.equal(bounds.body,width);assert.ok(bounds.height<=bounds.viewport+1,'calendar fits vertically: '+JSON.stringify(bounds));assert.ok(bounds.sendBottom+8<=bounds.tabsTop,'send button has breathing room above navigation: '+JSON.stringify(bounds));
   await end();const right=await page.locator('[data-slot="snack"]').evaluate(e=>{const r=e.getBoundingClientRect(),s=e.closest('#day-slots').getBoundingClientRect();return{right:r.right,left:r.left,viewportRight:s.right,viewportLeft:s.left}});assert.ok(right.right<=right.viewportRight&&right.left>=right.viewportLeft);
   assert.deepEqual(errors,[]);reports.push({engine,width,snackSlots:true,photoSlotViewer:true,mainMealsOnly:true,scrollStable:true,bounds});await context.close();
  }
  console.log(JSON.stringify(reports,null,2));
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
