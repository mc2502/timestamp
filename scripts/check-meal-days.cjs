// 보낸 날 · 남은 날 표시와, 한 번 확인한 날을 다시 묻지 않는지. 가짜 연결과 합성 사진만 쓴다.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR;
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
const DAYS=['2026-12-02','2026-12-05','2026-12-08','2026-12-09','2026-12-17','2026-12-18','2026-12-20','2026-12-21','2026-12-22'];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true}),base=process.env.TEST_URL||`http://127.0.0.1:${server.address().port}/`;
 if(out)fs.mkdirSync(out,{recursive:true});
 async function boot(width,height,connected=true){ // 12월 22일 저녁 8시
  const context=await browser.newContext({viewport:{width,height},timezoneId:'Asia/Seoul',deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-22T20:00:00+09:00'));
  await page.addInitScript(connected=>{
   window.fake={done:['2026-12-02','2026-12-18'],open:['2026-12-17'],asked:[],offline:sessionStorage.offline==='1'};
   window.__fakeTransferApi={needsLogin:()=>!connected,connectionId:()=>connected?'test-a':null,account:async()=>connected?{id:'test-a',displayName:'테스트 A'}:null,
    inspect:async day=>{fake.asked.push(day);if(fake.offline)throw Error('network');return{accountId:'test-a',day,completed:fake.done.includes(day),conflicts:fake.open.includes(day)?['lunch']:[],requestId:null,items:['breakfast','lunch','dinner'].map(meal=>({meal,state:'empty'})),completedDays:[...fake.done],openDays:[...fake.open]}},
    send:async()=>{throw Error('no')},complete:async()=>{throw Error('no')},connect:async()=>null,disconnect:async()=>{}};
  },connected);
  await page.route('**/js/app.js?*',async r=>{const response=await r.fetch(),src=await response.text();assert(src.includes('api: createMealRelay()'));await r.fulfill({response,body:src.replace('api: createMealRelay()','api: window.__fakeTransferApi')+'\nwindow.qa={state,db,renderAll,tick};'})});
  await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  await page.evaluate(async days=>{const c=document.createElement('canvas');c.width=c.height=200;const x=c.getContext('2d');x.fillStyle='#e9b58a';x.fillRect(0,0,200,200);const f=await new Promise(r=>c.toBlob(r,'image/jpeg'));
   for(const day of days)for(const [i,meal] of ['breakfast','lunch','dinner'].entries())await qa.db.put({id:day+meal,day,meal,takenAt:+new Date(day+'T08:00:00+09:00')+i*1.5e7,createdAt:1,blob:f,thumb:f});await qa.db.put({id:'part',day:'2026-12-19',meal:'lunch',takenAt:+new Date('2026-12-19T12:00:00+09:00'),createdAt:1,blob:f,thumb:f});qa.state.records=await qa.db.all();qa.renderAll()},DAYS);
  await page.locator('.tab[data-view="calendar"]').click();
  return{context,page,errors,entry:page.locator('#open-meal-transfer'),
   mark:day=>page.locator(`[data-day="${day}"]`).evaluate(e=>Boolean(e.querySelector('.send-mark'))),
   asked:()=>page.evaluate(()=>fake.asked.length),pick:async day=>{await page.locator(`[data-day="${day}"]`).click();await page.waitForTimeout(80)}};
 }
 const cases=[402,320].map(width=>async()=>{
  const {context,page,errors,entry,mark,asked,pick}=await boot(width,width===320?568:812);
  await page.waitForFunction(()=>document.querySelector('.send-mark')&&document.querySelector('#open-meal-transfer').getAttribute('aria-busy')!=='true');
  assert.deepEqual(await Promise.all(DAYS.map(mark)),[false,false,false,true,false,false,true,true,true],'보낼 수 있는 날에만 표시');
  assert.match(await page.locator('[data-day="2026-12-20"]').getAttribute('aria-label'),/식단을 보낼 수 있음$/);
  assert.equal(await page.locator('[data-day="2026-12-19"]').getAttribute('data-tone'),'incomplete');assert.equal(await mark('2026-12-19'),false,'회색 미완성 도장에는 표시하지 않는다');
  const once=await asked();assert(once<=2,`한 번 읽어 모든 날을 안다 (${once})`);
  for(const [day,label] of [['2026-12-18','등록 완료'],['2026-12-02','등록 완료'],['2026-12-08','14일이 지나 보낼 수 없어요'],['2026-12-09','식단 보내기오늘까지'],['2026-12-20','식단 보내기11일 남음'],['2026-12-22','식단 보내기']]){
   await pick(day);assert.equal(await entry.textContent(),label,day);assert.equal(await entry.isDisabled(),!label.startsWith('식단'));if(out)await page.screenshot({path:path.join(out,`days-${width}-${day}.png`)});}
  await page.evaluate(()=>{for(let i=0;i<5;i++)qa.tick()});await page.waitForTimeout(80);assert.equal(await asked(),once,'아는 날은 다시 묻지 않는다');
  assert.deepEqual(await page.locator('.day:has(.send-mark)').evaluateAll(cells=>cells.filter(e=>{const box=x=>x.getBoundingClientRect(),m=box(e.querySelector('.send-mark')),a=box(e),f=box(e.querySelector('.day-seal'));return m.left<a.left-.5||m.bottom>a.bottom||m.top<box(e.querySelector('.num')).bottom||m.right>f.left+f.width*.45||m.top<f.top+f.height*.4}).map(e=>e.dataset.day)),[],'표시는 왼쪽 아래에만 있고 숫자와 엄지척을 가리지 않는다');
  // 최종 등록의 답이 끊긴 날은 기록을 믿지 않고 다시 확인한다
  await page.evaluate(()=>{localStorage.setItem('timestamp-meal-result:test-a:2026-12-21','registered');localStorage.setItem('timestamp-meal-doubt:test-a:2026-12-21','1')});
  await pick('2026-12-21');assert.equal(await asked(),once+1);assert.equal(await page.evaluate(()=>localStorage.getItem('timestamp-meal-doubt:test-a:2026-12-21')),null);
  await page.evaluate(()=>localStorage.removeItem('timestamp-meal-result:test-a:2026-12-21'));
  // PS.Fit에 직접 올린 사진이 있는 날은 그날만 확인한다
  await pick('2026-12-17');assert.equal(await entry.textContent(),'이미 등록된 식단이에요');assert.equal(await mark('2026-12-17'),false);
  // 다시 켜면 인터넷이 없어도 적어 둔 그대로 보인다
  await page.evaluate(()=>{sessionStorage.offline='1'});await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  if(await page.locator('#view-calendar').isHidden())await page.locator('.tab[data-view="calendar"]').click();
  await pick('2026-12-20');assert.equal(await mark('2026-12-18'),false);assert.equal(await mark('2026-12-20'),true);assert.equal(await entry.textContent(),'식단 보내기11일 남음');
  // 여섯 시간이 지나면 조용히 다시 읽는다. 실패해도 문구는 그대로이고 거듭 묻지 않는다
  let before=await asked();await page.clock.setFixedTime(new Date('2026-12-23T03:00:00+09:00'));for(let i=0;i<3;i++){await page.evaluate(()=>qa.tick());await page.waitForTimeout(60);}
  assert.equal(await asked(),before+1);assert.equal(await entry.textContent(),'식단 보내기10일 남음');
  await page.evaluate(()=>{fake.offline=false;fake.done.push('2026-12-20')});before=await asked();await pick('2026-12-21');await page.waitForFunction(()=>!document.querySelector('[data-day="2026-12-20"] .send-mark'));
  for(const day of DAYS.filter(d=>d!=='2026-12-17'))await pick(day);assert((await asked())<=before+1,'새로 읽은 뒤에는 다시 묻지 않는다');
  assert.deepEqual(errors,[]);await context.close();console.log(`PASS ${width}px 달력 표시 · 남은 날 · 한 번 확인한 날은 다시 묻지 않기`);
 });
 cases.push(async()=>{
  const s=await boot(402,812,false);await s.pick('2026-12-20');
  assert.equal(await s.page.locator('.send-mark').count(),0);assert.equal(await s.asked(),0);assert.equal(await s.entry.textContent(),'식단 보내기');
  assert.deepEqual(s.errors,[]);await s.context.close();console.log('PASS 연결하지 않으면 묻지도 표시하지도 않는다');
 });
 try{await Promise.all(cases.map(f=>f()));}finally{await browser.close();server.close();server.closeAllConnections();}
})().catch(e=>{console.error(e);process.exit(1)});
