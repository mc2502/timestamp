// 네 끼를 다 담은 순간 식단 보내기를 권하는 창. 가짜 연결과 합성 사진만 쓰고 실제로 보내지 않는다.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR;
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true}),base=process.env.TEST_URL||`http://127.0.0.1:${server.address().port}/`;
 if(out)fs.mkdirSync(out,{recursive:true});
 async function boot(width,height,connected=true){
  const context=await browser.newContext({viewport:{width,height},timezoneId:'Asia/Seoul',deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-22T20:00:00+09:00'));
  await page.addInitScript(connected=>{window.sent=0;window.__fakeTransferApi={needsLogin:()=>!connected,connectionId:()=>connected?'test-a':null,
   account:async()=>connected?{id:'test-a',displayName:'테스트 A'}:null,
   inspect:async day=>({accountId:'test-a',day,completed:false,conflicts:[],requestId:null,items:['breakfast','lunch','dinner'].map(meal=>({meal,state:'empty'}))}),
   send:async()=>{sent++;throw Error('no')},complete:async()=>{sent++;throw Error('no')},connect:async()=>null,disconnect:async()=>{}};},connected);
  await page.route('**/js/app.js?*',async r=>{const response=await r.fetch(),src=await response.text();assert(src.includes('api: createMealRelay()'));await r.fulfill({response,body:src.replace('api: createMealRelay()','api: window.__fakeTransferApi')+'\nwindow.qa={state,settings,db,quickSave,startEdit,editorDone,get ed(){return ed}};'})});
  await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  await page.evaluate(()=>{window.shot=async(iso,color)=>{const c=document.createElement('canvas');c.width=c.height=300;const x=c.getContext('2d');x.fillStyle=color||'#e9b58a';x.fillRect(0,0,300,300);x.fillStyle='#fffaf0';x.beginPath();x.arc(150,150,100,0,7);x.fill();const b=await new Promise(r=>c.toBlob(r,'image/jpeg'));return new File([b],'f.jpg',{type:'image/jpeg',lastModified:+new Date(iso)})}});
  const save=(day,meal)=>page.evaluate(async({day,meal})=>qa.quickSave(await shot(`${day}T${({breakfast:'08',lunch:'12',snack:'15',dinner:'18'})[meal]}:00:00+09:00`,({breakfast:'#f2d16b',lunch:'#e9967a',snack:'#a8d5a2',dinner:'#9cc3e6'})[meal]),{target:{day,meal,plain:true}}),{day,meal});
  return{context,page,errors,save,offer:page.locator('#day-complete')};
 }
 const cases=[402,320].map(width=>async()=>{
  const {context,page,errors,save,offer}=await boot(width,width===320?568:874),day='2026-12-22';
  for(const meal of ['breakfast','lunch','dinner']){await save(day,meal);assert(await offer.isHidden(),`${meal}까지는 권하지 않는다`);}
  await save(day,'snack');assert(await offer.isVisible(),'네 끼가 모이면 권한다');
  assert.equal(await page.locator('#day-complete-t').innerText(),'오늘 식단을 다 채웠어요');
  assert.deepEqual(await page.locator('#day-complete-meals span').allInnerTexts(),['아침','점심','저녁','간식']);
  await page.locator('#day-complete img').evaluateAll(a=>Promise.all(a.map(i=>i.decode())));
  const fit=await page.locator('#day-complete-send').evaluate(e=>{const r=e.getBoundingClientRect(),l=document.querySelector('.day-complete-later').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&l.bottom<=innerHeight&&document.querySelector('.day-complete-in').getBoundingClientRect().top>=0});assert(fit,'작은 화면에도 버튼이 다 보인다');
  if(out)await page.screenshot({path:path.join(out,`offer-${width}.png`)});
  await page.locator('#day-complete-send').click();
  assert(await offer.isHidden());assert(await page.locator('#meal-transfer').isVisible(),'보내기 화면으로 이어진다');
  await page.waitForFunction(()=>document.querySelector('.transfer-primary').textContent.trim()&&!document.querySelector('.transfer-primary').disabled);
  if(out)await page.screenshot({path:path.join(out,`transfer-${width}.png`)});
  await page.locator('.transfer-close').click();
  assert.equal(await page.locator('#app').evaluate(e=>e.inert),false);assert(await page.locator('#view-calendar').isVisible());
  assert.equal(await page.evaluate(()=>sent),0,'저절로 보내지 않는다');
  await save(day,'snack');assert(await offer.isHidden(),'같은 날은 한 번만');
  // 지난날: 그 날짜로 권하고, 나중에를 누르면 다시 묻지 않는다
  for(const meal of ['breakfast','lunch','snack','dinner'])await save('2026-12-20',meal);
  assert.equal(await page.locator('#day-complete-t').innerText(),'12월 20일 식단을 다 채웠어요');
  await page.locator('.day-complete-later').click();assert(await offer.isHidden());assert(await page.locator('#meal-transfer').isHidden());
  await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);assert(await offer.isHidden());
  // 14일이 지난 날, 이미 보낸 날은 권하지 않는다
  await page.evaluate(()=>localStorage.setItem('timestamp-meal-result:test-a:2026-12-19','registered'));
  await page.evaluate(()=>{window.shot=async iso=>{const c=document.createElement('canvas');c.width=c.height=200;const b=await new Promise(r=>c.toBlob(r,'image/jpeg'));return new File([b],'f.jpg',{type:'image/jpeg',lastModified:+new Date(iso)})}});
  for(const old of ['2026-12-08','2026-12-19'])for(const meal of ['breakfast','lunch','snack','dinner']){await save(old,meal);assert(await offer.isHidden(),old);}
  assert.equal(await page.evaluate(()=>qa.state.records.filter(r=>r.day==='2026-12-19').length),4);
  assert.deepEqual(errors,[]);await context.close();console.log(`PASS ${width}px 네 끼 완성 · 보내기로 연결 · 한 번만 · 지난날 · 이미 보낸 날`);
 });
 cases.push(async()=>{ // 스탬프 화면에서 저장해도 같다
  const {context,page,errors,save,offer}=await boot(402,874);
  for(const meal of ['breakfast','lunch','snack'])await save('2026-12-22',meal);
  await page.evaluate(async()=>{await qa.startEdit(await shot('2026-12-22T18:30:00+09:00'))});await page.waitForFunction(()=>qa.ed?.ready);
  assert.equal(await page.evaluate(()=>qa.ed.meal),'dinner');await page.evaluate(()=>qa.editorDone());
  assert(await offer.isVisible());assert(await page.locator('#editor').isHidden());assert.deepEqual(errors,[]);await context.close();console.log('PASS 스탬프 화면에서 저장');
 });
 cases.push(async()=>{ // PS.Fit을 연결하지 않은 사람에게는 권하지 않는다
  const {context,page,errors,save,offer}=await boot(402,874,false);
  for(const meal of ['breakfast','lunch','snack','dinner'])await save('2026-12-22',meal);
  assert.equal(await page.evaluate(()=>qa.state.records.length),4);assert(await offer.isHidden());assert.deepEqual(errors,[]);await context.close();console.log('PASS 연결 안 한 사람');
 });
 try{await Promise.all(cases.map(f=>f()));}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
