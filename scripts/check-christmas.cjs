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
  await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.qa={state,settings,db,quickSave,renderAll,tick,startEdit,editorDone,offerReady(){mealTransfer={...mealTransfer,canOffer:()=>true}},get ed(){return ed}};'})});
  await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=c.height=300;const x=c.getContext('2d');x.fillStyle='#e5d9c7';x.fillRect(0,0,300,300);x.fillStyle='#fffaf0';x.beginPath();x.arc(150,150,100,0,Math.PI*2);x.fill();const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));window.photo=new File([blob],'fixture.jpg',{type:'image/jpeg',lastModified:Date.now()})});
  const shot=async name=>{await page.evaluate(()=>Promise.all([...document.images].filter(i=>i.src&&i.offsetParent).map(i=>i.decode().catch(()=>{}))));if(out){await page.waitForTimeout(350);await page.screenshot({path:path.join(out,`${name}-${width}.png`)})}};
  return{context,page,errors,shot,cell:page.locator('[data-day="2026-12-25"]'),card:page.locator('#festival-surprise'),
   save:(day,meal)=>page.evaluate(({day,meal})=>qa.quickSave(photo,{target:{day,meal,plain:true}}),{day,meal}),
   unwrap:async(by='.festival-thanks')=>{const sheet=page.locator('#festival-surprise');assert(await sheet.isVisible());assert.equal(await sheet.getAttribute('data-phase'),'gift');await page.locator(by).click();await page.waitForFunction(()=>document.querySelector('#festival-surprise').dataset.phase==='open');assert(await page.locator('#festival-gift').isHidden());assert(await sheet.isVisible())},
   friend:who=>page.evaluate(f=>{qa.state.family=f;qa.renderAll()},who),
   end:async()=>{assert.deepEqual(errors,[]);await context.close()}};
 }
 const fits=(p)=>p.evaluate(()=>({side:document.documentElement.scrollWidth<=innerWidth}));
 const XMAS=/variants\/(odung|perpeng|samgun)-santa-v1|christmas\/(breakfast|lunch|dinner)-(odung|perpeng|samgun)-v1/,cases=[];
 for(const [width,height] of [[402,812],[320,568]])cases.push(async()=>{ // 미리보기 → 당일 → 지난 뒤
  const s=await boot('2026-12-22T16:00:00+09:00',width,height),{page,cell}=s;
  await page.locator('.tab[data-view="calendar"]').click();
  for(const d of ['2026-12-23','2026-12-26'])assert(await page.locator(`[data-day="${d}"]`).isDisabled());
  const height0=await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height);
  assert.match(await cell.getAttribute('aria-label'),/12월 25일, 크리스마스, 크리스마스 미리보기/);
  await cell.click();
  assert.match(await page.locator('#day-title').innerText(),/12월 25일\s*크리스마스/);assert.equal(await page.locator('#day-say').textContent(),'산타 오는 중');
  assert.equal(await page.locator('[data-slot]:disabled').count(),4);assert.equal(await page.locator('#open-meal-transfer').isVisible(),false);
  for(const who of ['odung','perpeng','samgun']){
   await s.friend(who);
   assert.match(await page.locator('#day-char').getAttribute('src'),XMAS);assert.match(await cell.locator('.day-face').getAttribute('src'),new RegExp(`/christmas/${who}-stamp-v1.png$`));for(const m of ['breakfast','lunch','dinner','snack'])assert.match(await page.locator(`[data-slot="${m}"] img`).getAttribute('src'),new RegExp(`/christmas/slot-${m}-v1.png$`));
   assert.equal(await page.evaluate(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('#day-say'));const t=r.getBoundingClientRect(),c=document.querySelector('#day-char').getBoundingClientRect();return t.left<c.right&&t.right>c.left&&t.top<c.bottom&&t.bottom>c.top}),false,'문구가 캐릭터에 닿지 않는다');
   assert(Math.abs(await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height)-height0)<1);await s.shot(`calendar-soon-${who}`);
  }
  assert.match(await cell.locator('.festival-mark').getAttribute('src'),/tree-mark-v1.png$/);assert.match(await page.locator('[data-day="2026-12-24"] .festival-mark').getAttribute('src'),/tree-mark-eve-v1.png$/);
  await page.locator('[data-day="2026-12-24"]').click();assert.match(await page.locator('#day-title').innerText(),/12월 24일\s*크리스마스 이브/);assert.equal(await page.locator('#day-say').textContent(),'양말 준비해라 닌겐');assert.match(await page.locator('#day-char').getAttribute('src'),XMAS);
  assert.equal(await page.evaluate(()=>{const box=q=>{const r=document.createRange();r.selectNodeContents(document.querySelector(q));return r.getBoundingClientRect()},s=box('#day-say'),t=box('#day-title'),c=document.querySelector('#day-char').getBoundingClientRect(),hit=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;return hit(s,t)||hit(s,c)}),false,'이브 문구가 제목이나 캐릭터에 닿지 않는다');
  assert(Math.abs(await page.locator('.meal-card').evaluate(e=>e.getBoundingClientRect().height)-height0)<1);await s.shot('calendar-eve');await cell.click();
  assert.equal(await page.locator('#mon-sum').textContent(),'기록 없음');
  await page.clock.setFixedTime(new Date('2026-12-25T19:00:00+09:00'));await page.evaluate(()=>qa.tick());
  assert.equal(await page.locator('[data-slot]:disabled').count(),0);assert.equal(await page.locator('#day-say').textContent(),'메리 크리스마스');
  for(const m of ['breakfast','lunch','dinner']){await s.save('2026-12-25',m);await s.unwrap();await page.locator('.festival-thanks').click();assert(await s.card.isHidden())}
  assert.equal(await cell.locator('.is-miss').count(),0);assert.equal(await page.locator('#mon-sum').textContent(),'도장 1개');assert.equal(await page.locator('#open-meal-transfer').isVisible(),true);await s.shot('calendar-full');
  await page.clock.setFixedTime(new Date('2026-12-26T09:00:00+09:00'));await page.evaluate(()=>qa.tick());await page.locator('[data-day="2026-12-26"]').click();
  assert.equal(await page.locator('.meal-card.is-festive').count(),0);assert.equal(await page.locator('.meal-card.is-christmas').count(),0);assert.doesNotMatch(await page.locator('#day-char').getAttribute('src'),XMAS);
  await page.locator('[data-day="2026-12-11"]').click();assert.match(await page.locator('#day-title').innerText(),/일군이 생일/);assert.equal(await page.locator('.meal-card.is-christmas').count(),0);assert.match(await page.locator('#day-char').getAttribute('src'),/cake/);
  assert.deepEqual(await fits(page),{side:true});await s.end();console.log(`PASS ${width}px 달력 미리보기 · 당일 · 지난 뒤`);
 });
 for(const [width,height] of [[402,812],[320,568]])for(const date of ['24','25'])cases.push(async()=>{ // 이브 · 당일: 끼니마다 다른 카드가 한 번씩
  const day=`2026-12-${date}`,s=await boot(`${day}T19:10:00+09:00`,width,height),{page,card}=s,titles=new Set();
  await s.save('2026-12-23','lunch');assert(await card.isHidden(),'지난날 채우기에는 나오지 않는다');
  await s.save(day,'snack');assert(await card.isHidden(),'간식에는 나오지 않는다');
  await page.evaluate(()=>window.failSave=true);await s.save(day,'breakfast');assert(await card.isHidden(),'저장 실패에는 나오지 않는다');await page.evaluate(()=>window.failSave=false);
  for(const meal of ['breakfast','lunch','dinner']){
   await s.save(day,meal);assert(await card.isVisible(),`${day} ${meal}`);
   assert.match(await page.locator('#festival-gift img').getAttribute('src'),new RegExp(`/gift-${meal}-v1.png$`));assert.equal(await page.locator('#festival-friends').evaluate(e=>getComputedStyle(e).visibility),'hidden');assert.equal(await page.locator('#festival-confetti i').count(),0);
   const h=()=>page.locator('.festival-card').evaluate(e=>e.offsetHeight),closed=await h();if(out){await page.waitForTimeout(1000);await page.screenshot({path:path.join(out,`gift-${date}-${meal}-${width}.png`)})}
   await s.unwrap(meal==='lunch'?'.festival-thanks':'#festival-gift');assert.equal(await h(),closed,'상자를 열어도 카드 크기가 그대로다');for(const who of ['odung','samgun','perpeng'])assert.equal(await page.locator(`#festival-friends img[src$="/${meal}-${who}-v1.png"]`).count(),1);
   titles.add(await page.locator('#festival-title').innerText());assert.equal(await page.locator('#festival-date').textContent(),`12월 ${date}일`);
   assert.equal(await page.locator('#festival-friends img').count(),3);assert.equal(await page.locator('#festival-confetti i').count(),20);
   const b=await page.locator('.festival-card').evaluate(e=>{const r=e.getBoundingClientRect(),lines=q=>{const t=document.createRange();t.selectNodeContents(document.querySelector(q));return new Set([...t.getClientRects()].map(x=>Math.round(x.top))).size};return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,scroll:e.scrollHeight>e.clientHeight+1,title:lines('#festival-title'),note:lines('#festival-note')}});
   assert(b.x>=16&&b.y>=0&&b.right<=width-16&&b.bottom<=height&&!b.scroll,JSON.stringify(b));assert.equal(b.title,2);assert.equal(b.note,1,'한 줄 멘트');
   if(out){await page.waitForTimeout(500);await page.screenshot({path:path.join(out,`card-${date}-${meal}-${width}.png`)})}
   await page.locator('.festival-thanks').click();assert(await card.isHidden());await s.save(day,meal);assert(await card.isHidden(),'다시 올려도 또 나오지 않는다');
  }
  assert.equal(titles.size,3);await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);assert(await card.isHidden());
  await s.end();console.log(`PASS ${width}px 12월 ${date}일 끼니별 카드`);
 });
 cases.push(async()=>{ // 네 끼가 다 찬 순간: 축하 카드를 닫으면 식단 보내기 권하기로 이어진다
  const s=await boot('2026-12-24T19:10:00+09:00',402,812),{page,card}=s;
  await page.evaluate(()=>qa.offerReady());
  for(const m of ['breakfast','lunch','snack']){await s.save('2026-12-24',m);if(m!=='snack')await s.unwrap();if(m!=='snack')await page.locator('.festival-thanks').click();assert(await page.locator('#day-complete').isHidden())}
  await s.save('2026-12-24','dinner');assert(await card.isVisible());assert(await page.locator('#day-complete').isHidden());
  await page.waitForFunction(()=>document.activeElement?.id==='festival-ok',null,{timeout:4000}).catch(async()=>{throw new Error('focus: '+await page.evaluate(()=>document.activeElement.outerHTML.slice(0,200)))});
  await page.keyboard.press('Escape');await page.waitForTimeout(400);assert(await card.isHidden(),'열지 않고 닫아도 된다');assert(await page.locator('#day-complete').isVisible());await s.end();console.log('PASS 축하 카드 다음에 식단 보내기 권하기');
 });
 cases.push(async()=>{ // 대기 그림: 고른 친구들의 크리스마스 그림이 빠짐없이 섞여 나온다
  const s=await boot('2026-12-24T12:10:00+09:00',402,812),{page}=s,src=q=>page.locator(q).getAttribute('src');
  await s.save('2026-12-24','snack');assert.match(await src('.today-hero'),XMAS);
  const back=()=>page.evaluate(()=>{for(const hidden of [true,false]){Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});document.dispatchEvent(new Event('visibilitychange'))}});
  const today=new Set();for(let i=0;i<8;i++){today.add(await src('.today-hero'));await back()}assert.equal(today.size,8,'앱으로 돌아올 때마다 다른 그림');
  await page.locator('.tab[data-view="calendar"]').click();
  const seen=[];for(let i=0;i<16;i++){await page.locator(`[data-day="2026-12-${i%2?'24':'25'}"]`).click();const now=await src('#day-char');await page.evaluate(()=>{qa.renderAll();qa.tick()});assert.equal(await src('#day-char'),now,'다시 그리기에는 그대로');seen.push(now);if(out&&i<8)await s.shot(`day-${i}`)}
  assert.equal(new Set(seen).size,8);assert(seen.every((v,i)=>!i||v!==seen[i-1]),'연달아 같은 그림은 없다');assert(seen.every(v=>!/samgun/.test(v)),'고르지 않은 친구는 나오지 않는다');
  await page.locator('.tab[data-view="album"]').click();await page.locator('.tab[data-view="calendar"]').click();assert.notEqual(await src('#day-char'),seen.at(-1),'달력을 다시 열면 바뀐다');
  await page.evaluate(()=>{qa.settings.characters=['samgun']});const solo=new Set();for(let i=0;i<4;i++){await page.locator('[data-day="2026-12-24"]').click();solo.add(await src('#day-char'))}assert.equal(solo.size,4);assert([...solo].every(v=>/samgun/.test(v)));
  await page.clock.setFixedTime(new Date('2026-12-26T09:00:00+09:00'));await page.evaluate(()=>qa.tick());assert.doesNotMatch(await src('.today-hero'),/christmas\//);
  await s.end();console.log('PASS 대기 그림이 섞여 나온다');
 });
 cases.push(async()=>{ // 스탬프 화면으로 남길 때 · 움직임 줄이기
  const s=await boot('2026-12-25T12:10:00+09:00',402,812,true);
  await s.page.evaluate(async()=>{await qa.startEdit(photo);qa.ed.style='none';await qa.editorDone()});
  await s.unwrap();assert.equal(await s.page.locator('#festival-confetti i').count(),0);await s.end();console.log('PASS 스탬프 화면 저장 뒤 · 움직임 줄이기');
 });
 try{await Promise.all(cases.map(c=>c()))}finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
