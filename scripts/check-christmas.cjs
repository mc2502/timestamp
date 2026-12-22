// 크리스마스: 달력 미리보기 · 당일 · 축하 카드. 가짜 사진과 따로 떼어 둔 저장 공간만 쓴다.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err)return res.writeHead(404).end();res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'chrome',headless:true}),base=`http://127.0.0.1:${server.address().port}/`;
 if(out)fs.mkdirSync(out,{recursive:true});
 async function boot(now,width,height,reduced=false){
  const context=await browser.newContext({viewport:{width,height},timezoneId:'Asia/Seoul',deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()===404)errors.push(r.url())});
  await page.clock.setFixedTime(new Date(now));
  await page.route('**/js/db.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('export const put =','const basePut =')+'\nexport const put=async(...args)=>{if(window.failSave)throw new DOMException("fixture","QuotaExceededError");return basePut(...args)};'})});
  await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.qa={state,db,quickSave,renderAll,tick,startEdit,editorDone,get ed(){return ed}};'})});
  await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=c.height=300;const x=c.getContext('2d');x.fillStyle='#e5d9c7';x.fillRect(0,0,300,300);x.fillStyle='#fffaf0';x.beginPath();x.arc(150,150,100,0,Math.PI*2);x.fill();const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));window.photo=new File([blob],'fixture.jpg',{type:'image/jpeg',lastModified:Date.now()})});
  const shot=async name=>{await page.evaluate(()=>Promise.all([...document.images].filter(i=>i.src&&i.offsetParent).map(i=>i.decode().catch(()=>{}))));if(out){await page.waitForTimeout(350);await page.screenshot({path:path.join(out,`${name}-${width}.png`)})}};
  return{context,page,errors,shot,cell:page.locator('[data-day="2026-12-25"]'),card:page.locator('#festival-surprise'),
   save:(day,meal)=>page.evaluate(({day,meal})=>qa.quickSave(photo,{target:{day,meal,plain:true}}),{day,meal}),
   friend:who=>page.evaluate(f=>{qa.state.family=f;qa.renderAll()},who),
   end:async()=>{assert.deepEqual(errors,[]);await context.close()}};
 }
 const fits=(p)=>p.evaluate(()=>({side:document.documentElement.scrollWidth<=innerWidth}));
 const cases=[];
 for(const [width,height] of [[402,812],[320,568]])cases.push(async()=>{ // 미리보기 → 당일 → 지난 뒤
  const s=await boot('2026-12-22T16:00:00+09:00',width,height),{page,cell}=s;
  await page.locator('.tab[data-view="calendar"]').click();
  for(const d of ['2026-12-24','2026-12-26'])assert(await page.locator(`[data-day="${d}"]`).isDisabled());
  const height0=await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height);
  assert.match(await cell.getAttribute('aria-label'),/12월 25일, 크리스마스, 크리스마스 미리보기/);
  await cell.click();
  assert.match(await page.locator('#day-title').innerText(),/12월 25일\s*크리스마스/);assert.equal(await page.locator('#day-say').textContent(),'곧 만나요');
  assert.equal(await page.locator('[data-slot]:disabled').count(),4);assert.equal(await page.locator('#open-meal-transfer').isVisible(),false);
  for(const who of ['odung','perpeng','samgun']){
   await s.friend(who);
   assert.match(await page.locator('#day-char').getAttribute('src'),new RegExp(`/${who}-santa-v1.png$`));assert.match(await cell.locator('.day-face').getAttribute('src'),new RegExp(`/${who}-santa-v1.png$`));
   assert.equal(await page.evaluate(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('#day-say'));const t=r.getBoundingClientRect(),c=document.querySelector('#day-char').getBoundingClientRect();return t.left<c.right&&t.right>c.left&&t.top<c.bottom&&t.bottom>c.top}),false,'문구가 캐릭터에 닿지 않는다');
   assert(Math.abs(await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height)-height0)<1);await s.shot(`calendar-soon-${who}`);
  }
  assert.equal(await page.locator('#mon-sum').textContent(),'기록 없음');
  await page.clock.setFixedTime(new Date('2026-12-25T19:00:00+09:00'));await page.evaluate(()=>qa.tick());
  assert.equal(await page.locator('[data-slot]:disabled').count(),0);assert.equal(await page.locator('#day-say').textContent(),'메리 크리스마스');
  for(const m of ['breakfast','lunch','dinner']){await s.save('2026-12-25',m);if(m==='breakfast'){assert(await s.card.isVisible());await page.locator('.festival-thanks').click()}else assert(await s.card.isHidden())}
  assert.equal(await cell.locator('.is-miss').count(),0);assert.equal(await page.locator('#mon-sum').textContent(),'도장 1개');assert.equal(await page.locator('#open-meal-transfer').isVisible(),true);await s.shot('calendar-full');
  await page.clock.setFixedTime(new Date('2026-12-26T09:00:00+09:00'));await page.evaluate(()=>qa.tick());await page.locator('[data-day="2026-12-26"]').click();
  assert.equal(await page.locator('.meal-card.is-festive').count(),0);assert.equal(await page.locator('.meal-card.is-christmas').count(),0);assert.doesNotMatch(await page.locator('#day-char').getAttribute('src'),/santa/);
  await page.locator('[data-day="2026-12-11"]').click();assert.match(await page.locator('#day-title').innerText(),/일군이 생일/);assert.equal(await page.locator('.meal-card.is-christmas').count(),0);assert.match(await page.locator('#day-char').getAttribute('src'),/cake/);
  assert.deepEqual(await fits(page),{side:true});await s.end();console.log(`PASS ${width}px 달력 미리보기 · 당일 · 지난 뒤`);
 });
 for(const [width,height] of [[402,812],[320,568]])cases.push(async()=>{ // 축하 카드는 그날 첫 사진에 한 번만
  const s=await boot('2026-12-25T09:10:00+09:00',width,height),{page,card}=s;
  await s.save('2026-12-24','lunch');assert(await card.isHidden(),'지난날 채우기에는 나오지 않는다');
  await page.evaluate(()=>window.failSave=true);await s.save('2026-12-25','breakfast');assert(await card.isHidden(),'저장 실패에는 나오지 않는다');
  await page.evaluate(()=>window.failSave=false);await s.save('2026-12-25','snack');assert(await card.isVisible(),'간식이어도 첫 사진이면 나온다');
  assert.equal((await page.locator('#festival-title').innerText()).replace(/\s+/g,' '),'메리 크리스마스');assert.equal(await page.locator('#festival-date').textContent(),'12월 25일');
  assert.equal(await page.locator('#festival-friends img[src*="santa"]').count(),3);assert.equal(await page.locator('#festival-confetti i').count(),20);
  const b=await page.locator('.festival-card').evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom}});assert(b.x>=16&&b.y>=0&&b.right<=width-16&&b.bottom<=height,JSON.stringify(b));
  if(out){await page.waitForTimeout(500);await page.screenshot({path:path.join(out,`card-snow-${width}.png`)})}
  await page.locator('.festival-thanks').click();assert(await card.isHidden());
  await s.save('2026-12-25','breakfast');assert(await card.isHidden());
  await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);assert(await card.isHidden());
  await s.end();console.log(`PASS ${width}px 축하 카드 한 번만`);
 });
 cases.push(async()=>{ // 스탬프 화면으로 남길 때 · 움직임 줄이기
  const s=await boot('2026-12-25T12:10:00+09:00',402,812,true);
  await s.page.evaluate(async()=>{await qa.startEdit(photo);qa.ed.style='none';await qa.editorDone()});
  assert(await s.card.isVisible());assert.equal(await s.page.locator('#festival-confetti i').count(),0);await s.end();console.log('PASS 스탬프 화면 저장 뒤 · 움직임 줄이기');
 });
 try{await Promise.all(cases.map(c=>c()))}finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
