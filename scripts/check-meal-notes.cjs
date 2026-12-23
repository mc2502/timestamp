// 저녁 6시부터 일부만 있어도 보내기 · 빈 끼니는 글로. 가짜 연결과 합성 사진만 쓴다. 서버 요청은 실제 앱의 meal-relay를 그대로 태운다.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR,ID='test-a';
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true}),base=process.env.TEST_URL||`http://127.0.0.1:${server.address().port}/`;
 if(out)fs.mkdirSync(out,{recursive:true});
 async function boot({at='2026-12-22T19:00:00+09:00',width=402,height=874,meals=['lunch'],day='2026-12-22',connected=true}={}){
  const context=await browser.newContext({viewport:{width,height},timezoneId:'Asia/Seoul',deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[],calls=[],remote={job:null,failNote:false,down:false,lose:false,active:0,overlap:0,hold:null};
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(at));
  // 가짜 연결 서버: 모르는 요청은 실패하고, 실제 서버로는 절대 나가지 않는다
  await page.route('https://timestamp-psfit-relay.mungcats25.workers.dev/**',async r=>{
   const q=r.request(),u=new URL(q.url()),h={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'};
   if(q.method()==='OPTIONS')return r.fulfill({status:200,headers:h});
   const send=(v,status=200)=>r.fulfill({status,headers:h,contentType:'application/json',body:JSON.stringify(v)}),p=u.pathname;
   if(p==='/v1/account')return send({id:ID,displayName:'테스트 A'});
   const day=u.searchParams.get('day');
   if(p==='/v1/inspect'&&remote.active)remote.overlap++;
   if(p==='/v1/inspect'&&remote.down)return send({error:'PROVIDER_UNAVAILABLE'},502);
   if(p==='/v1/inspect')return send(remote.job?.day===day?remote.job:{accountId:ID,day,completed:false,conflicts:[],requestId:null,eligible:true,...(u.searchParams.get('requestId')?{absentRequestId:u.searchParams.get('requestId')}:{}),items:['breakfast','lunch','dinner'].map(meal=>({meal,state:'empty'}))});
   const done=(id)=>{const i=remote.job.items.find(i=>i.photoId===id);i.state='registered';i.canRemove=true;delete i.canReplace;send(remote.job);};
   if(p==='/v1/prepare'){const b=q.postDataJSON();calls.push(['prepare',b]);const old=remote.job;remote.job={accountId:ID,day:b.day,completed:false,conflicts:[],eligible:true,requestId:b.requestId,items:b.items.map((i,n)=>old?.items[n].state==='registered'?old.items[n]:{...i,state:'failed',canReplace:true})};return send(remote.job);}
   if(p==='/v1/photo'){if(remote.hold){remote.active++;await remote.hold;remote.active--;}calls.push(['photo',u.searchParams.get('meal')]);return done(u.searchParams.get('photoId'));}
   if(p==='/v1/note'){const b=q.postDataJSON();calls.push(['note',b]);if(remote.failNote)return send({error:'NOTE_REJECTED'},502);if(remote.lose){const i=remote.job.items.find(i=>i.photoId===b.photoId);i.state='registered';i.canRemove=true;delete i.canReplace;return r.abort();}return done(b.photoId);}
   if(p==='/v1/remove'){const b=q.postDataJSON();calls.push(['remove',b]);const i=remote.job.items.find(i=>i.photoId===b.photoId);i.state='removed';delete i.canRemove;remote.job.requestId=crypto.randomUUID();return send(remote.job);}
   if(p==='/v1/complete'){calls.push(['complete']);remote.job.completed=true;return send(remote.job);}
   return send({error:'NOT_FOUND'},404);
  });
  if(connected)await page.addInitScript(id=>localStorage.setItem('timestamp-meal-connection',JSON.stringify({token:'x'.repeat(43),account:{id,displayName:'테스트 A'}})),ID);
  await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.qa={state,db,renderAll,tick};'})});
  await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  const put=async list=>{await page.evaluate(async({list,day})=>{const c=document.createElement('canvas');c.width=c.height=240;const x=c.getContext('2d');x.fillStyle='#e9b58a';x.fillRect(0,0,240,240);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));for(const meal of list)await qa.db.put({id:`p-${meal}`,day,meal,takenAt:+new Date(`${day}T${({breakfast:'08',lunch:'12',snack:'15',dinner:'18'})[meal]}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob});qa.state.records=await qa.db.all();qa.state.selectedDay=day;qa.renderAll();},{list,day});};
  await put(meals);await page.locator('[data-view="calendar"]').click();
  const entry=page.locator('#open-meal-transfer'),primary=page.locator('.transfer-primary');
  const idle=()=>page.waitForFunction(()=>!document.querySelector('.transfer-close').disabled);
  const settled=()=>page.waitForFunction(()=>document.querySelector('#open-meal-transfer').getAttribute('aria-busy')!=='true');
  await settled();
  return{context,page,errors,calls,remote,entry,primary,idle,settled,put,open:async()=>{await entry.click();await idle();},write:async t=>{await page.locator('#transfer-comment').fill(t);await primary.click();await idle();},shot:n=>out&&page.screenshot({path:path.join(out,n+'.png')}),end:async()=>{assert.deepEqual(errors,[]);await context.close();}};
 }
 const cases=[402,320].map(width=>async()=>{
  const s=await boot({width,height:width===320?568:874}),{page,primary,calls}=s;
  assert.equal(await s.entry.textContent(),'식단 보내기');await s.open();
  assert.equal(await primary.textContent(),'아침 글로 적기');assert.match(await page.locator('.transfer-message').textContent(),/아침 · 저녁은 사진 대신 글로/);
  assert.equal(await page.locator('.is-blank').count(),2);await s.shot(`notes-blank-${width}`);
  await primary.click();assert.equal(await page.locator('#transfer-comment-title').textContent(),'아침 식단');assert(await page.locator('.transfer-context img').isHidden());
  await page.locator('.transfer-quick button').first().click();await s.shot(`notes-write-${width}`);await primary.click();await s.idle();
  assert.equal(await primary.textContent(),'저녁 글로 적기');await primary.click();await s.write('  회사 근처 한식뷔페, 밥은 반 공기  ');
  assert.equal(await primary.textContent(),'식단 보내기');assert(!calls.length,'누르기 전에는 아무것도 보내지 않는다');await s.shot(`notes-ready-${width}`);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await primary.click();await s.idle();
  assert.deepEqual(calls.map(c=>c[0]),['prepare','note','photo','note']);
  const items=calls[0][1].items;assert.deepEqual(items.map(i=>i.photoId),['note:breakfast','p-lunch','note:dinner']);assert.deepEqual(items.map(i=>i.comment),['안 먹었어요','','회사 근처 한식뷔페, 밥은 반 공기']);
  assert.equal(items[0].hash,require('node:crypto').createHash('sha256').update('안 먹었어요').digest('hex'));
  assert.match(await page.locator('.transfer-message').textContent(),/사진 1장과 글 2개를 확인/);await s.shot(`notes-sent-${width}`);
  // 글을 지우고 다시 적기
  await page.locator('[data-remove="0"]').click();assert.equal(await primary.textContent(),'글 삭제');assert.match(await page.locator('.transfer-removal b').textContent(),/아침 글/);await s.shot(`notes-remove-${width}`);await primary.click();await s.idle();
  assert.equal(await primary.textContent(),'아침 보내기');await page.locator('.transfer-photo').first().click();await s.write('바나나 하나');await primary.click();await s.idle();
  assert.equal(calls.filter(c=>c[0]==='photo').length,1);assert.equal(calls.filter(c=>c[0]==='prepare')[1][1].items[0].comment,'바나나 하나');
  await primary.click();assert(!calls.some(c=>c[0]==='complete'),'확정을 한 번 더 묻는다');await primary.click();await s.idle();assert.equal(calls.at(-1)[0],'complete');assert.match(await page.locator('.transfer-photos-heading h3').textContent(),/등록한 식단/);
  await s.end();console.log(`PASS ${width}px 글 적기 · 보내기 · 지우고 다시 · 최종 등록`);
 });
 cases.push(async()=>{ // 저녁 6시 경계
  const s=await boot({at:'2026-12-22T17:59:50+09:00',meals:['breakfast','lunch']});
  assert.equal(await s.entry.textContent(),'저녁 6시부터 보낼 수 있어요');assert(await s.entry.isDisabled());
  await s.page.clock.setFixedTime(new Date('2026-12-22T18:00:00+09:00'));await s.page.evaluate(()=>qa.tick());await s.settled();assert.equal(await s.entry.textContent(),'식단 보내기','앱을 켜 둔 채 6시가 되어도 열린다');
  await s.end();
  const none=await boot({meals:[]});assert.equal(await none.entry.textContent(),'사진을 한 장 남기면 보낼 수 있어요');assert(await none.entry.isDisabled());await none.end();
  const full=await boot({at:'2026-12-22T14:00:00+09:00',meals:['breakfast','lunch','dinner']});assert.equal(await full.entry.textContent(),'식단 보내기','세 끼가 다 있으면 6시 전에도');await full.open();assert.equal(await full.primary.textContent(),'사진 보내기');assert.equal(await full.page.locator('.is-note').count(),0);await full.end();
  const past=await boot({at:'2026-12-22T09:00:00+09:00',day:'2026-12-21',meals:['dinner']});assert.equal(await past.entry.textContent(),'식단 보내기12일 남음','지난날은 언제든');await past.end();
  console.log('PASS 저녁 6시 경계 · 빈 날 · 세 끼 · 지난날');
 });
 cases.push(async()=>{ // 간식 한 장만 · 글 임시 저장 · 거절 뒤 다시
  const s=await boot({meals:['snack']});await s.open();
  for(const t of ['없음1','없음2','없음3']){await s.primary.click();await s.write(t);}
  await s.page.locator('.transfer-close').click();await s.page.reload();await s.page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);await s.page.locator('[data-view="calendar"]').click();await s.settled();await s.open();
  assert.equal(await s.page.locator('.transfer-thumb.is-note').first().textContent(),'없음1','적은 글은 남아 있다');
  s.remote.failNote=true;await s.primary.click();await s.idle();assert.match(await s.page.locator('.transfer-message').textContent(),/확인하지 못했어요/);
  s.remote.failNote=false;await s.primary.click();await s.idle();assert.equal(await s.primary.textContent(),'남은 식단 보내기');await s.primary.click();await s.idle();
  assert.deepEqual(s.calls.slice(-5).map(c=>c[0]),['prepare','note','note','note','photo']);assert.equal(await s.primary.textContent(),'최종 등록하기');
  await s.end();console.log('PASS 간식 한 장만 · 글 임시 저장 · 거절 뒤 이어 보내기');
 });
 cases.push(async()=>{ // 적어 둔 뒤 사진이 생기면 사진이 먼저
  const s=await boot({meals:['lunch','dinner']});await s.open();await s.primary.click();await s.write('나중에 사진 찾음');await s.page.locator('.transfer-close').click();
  await s.put(['breakfast']);await s.settled();await s.open();assert.equal(await s.primary.textContent(),'사진 보내기');assert.equal(await s.page.locator('.is-note').count(),0);assert.equal(await s.page.locator('.transfer-caption').count(),0);
  await s.end();console.log('PASS 사진이 생기면 글 대신 사진');
 });
 const reopen=async s=>{await s.page.locator('.transfer-close').click();await s.settled();await s.open();};
 const tile=(s,i)=>s.page.locator('.transfer-meals > .transfer-meal').nth(i);
 cases.push(async()=>{ // 조회가 실패해도 적어 둔 글은 그대로, 지워지지도 않는다
  const s=await boot();await s.open();await s.primary.click();
  const quick=s.page.locator('.transfer-quick button');assert(await quick.first().isEnabled());await s.page.locator('#transfer-comment').fill('토스트');assert(await quick.first().isDisabled(),'직접 적은 글을 덮어쓰지 않는다');await s.page.locator('#transfer-comment').fill('');assert(await quick.first().isEnabled());
  await s.write('토스트');s.remote.down=true;await reopen(s);
  assert.equal(await s.primary.textContent(),'다시 확인하기');assert.equal(await tile(s,0).locator('.is-note').textContent(),'토스트');assert(await tile(s,0).locator('.transfer-photo').isDisabled());assert.equal(await s.page.getByText('글로 적기').count(),0);await s.shot('notes-lookup-failed');
  s.remote.down=false;await s.primary.click();await s.idle();assert.equal(await tile(s,0).locator('.is-note').textContent(),'토스트');assert.equal(await s.primary.textContent(),'저녁 글로 적기');
  await s.end();console.log('PASS 조회 실패에도 적은 글 유지');
 });
 cases.push(async()=>{ // 거절된 글은 고치고, 아직 안 올라간 사진은 바꿀 수 있다
  const s=await boot();await s.open();await s.primary.click();await s.write('거절될 글');await s.primary.click();await s.write('저녁밥');
  s.remote.failNote=true;await s.primary.click();await s.idle();await s.primary.click();await s.idle();s.remote.failNote=false;
  await tile(s,0).locator('.transfer-photo').click();assert.equal(await s.page.locator('#transfer-comment').getAttribute('readonly'),null);await s.write('고친 글');
  await s.page.locator('.transfer-close').click();await s.page.evaluate(async()=>{const old=(await qa.db.all()).find(r=>r.meal==='lunch');await qa.db.put({...old,id:'p-lunch-2'},old.id);qa.state.records=await qa.db.all();qa.renderAll();});await s.settled();await s.open();
  assert(await tile(s,1).locator('img').count(),'바꾼 점심 사진이 보인다');await s.primary.click();await s.idle();
  const last=s.calls.filter(c=>c[0]==='prepare').at(-1)[1];assert.equal(last.items[0].comment,'고친 글');assert.equal(last.items[1].photoId,'p-lunch-2');assert.equal(last.requestId,s.calls[0][1].requestId);assert.equal(await s.primary.textContent(),'최종 등록하기');
  // 이미 올라간 글은 잠겨 있다
  await tile(s,0).locator('.transfer-photo').click();assert.notEqual(await s.page.locator('#transfer-comment').getAttribute('readonly'),null);await s.page.locator('.transfer-close').click();
  // 글을 지우고 사진을 남기면 사진이 보인다
  await s.page.locator('[data-remove="0"]').click();await s.primary.click();await s.idle();await s.page.locator('.transfer-close').click();await s.put(['breakfast']);await s.settled();await s.open();
  assert.equal(await tile(s,0).locator('img').count(),1);assert.equal(await tile(s,0).locator('.is-note').count(),0);assert.match(await s.primary.textContent(),/사진 보내기/);
  await s.end();console.log('PASS 안 올라간 끼니 고치기 · 글을 사진으로 바꾸기');
 });
 for(const route of ['removed','failed'])cases.push(async()=>{ // 응답이 끊기면 결과를 읽기 전에는 고칠 수 없다
  const s=await boot({meals:['breakfast','lunch']});await s.open();await s.primary.click();await s.write('처음 글');
  if(route==='failed'){s.remote.failNote=true;await s.primary.click();await s.idle();s.remote.failNote=false;await s.primary.click();await s.idle();}
  else{await s.primary.click();await s.idle();await s.page.locator('[data-remove="2"]').click();await s.primary.click();await s.idle();}
  s.remote.lose=true;await s.primary.click();await s.idle();s.remote.lose=false;
  assert.equal(await s.primary.textContent(),'다시 확인하기');assert(await tile(s,2).locator('.transfer-photo').isDisabled());
  await s.primary.click();await s.idle();assert.equal(await s.primary.textContent(),'최종 등록하기');assert.equal(await tile(s,2).locator('.is-note').textContent(),'처음 글');
  await s.end();console.log('PASS 응답이 끊긴 글 · '+route);
 });
 cases.push(async()=>{ // 글만 남은 날은 확정할 수 없다
  const s=await boot({meals:['snack']});await s.open();for(const t of ['가','나','다']){await s.primary.click();await s.write(t);}await s.primary.click();await s.idle();
  s.remote.job.items[3].state='removed';delete s.remote.job.items[3].canRemove;await reopen(s);assert(await s.primary.isDisabled());assert.match(await s.page.locator('.transfer-message').textContent(),/사진이 한 장은 있어야/);
  await s.end();console.log('PASS 글만으로는 확정하지 않기');
 });
 cases.push(async()=>{ // 사진을 보내는 중에 6시가 되어도 조회가 끼어들지 않는다
  const s=await boot({at:'2026-12-22T17:59:50+09:00',meals:['breakfast','lunch','dinner']});await s.open();let free;s.remote.hold=new Promise(r=>free=r);await s.primary.click();
  for(let i=0;i<100&&!s.remote.active;i++)await s.page.waitForTimeout(20);assert(s.remote.active);
  await s.page.clock.setFixedTime(new Date('2026-12-22T18:00:10+09:00'));await s.page.evaluate(()=>{qa.tick();qa.renderAll();});await s.page.waitForTimeout(200);assert.equal(s.remote.overlap,0);
  free();s.remote.hold=null;await s.idle();assert.equal(await s.primary.textContent(),'최종 등록하기');await s.end();console.log('PASS 보내는 중 6시');
 });
 for(const [width,height,cover] of [[402,812,386],[375,647,300]])cases.push(async()=>{ // 아이폰 키보드는 화면을 덮기만 한다. 적는 칸 · 빠른 답 · 확인이 그 위에 보여야 한다
  const s=await boot({width,height});await s.open();
  const keyboard=px=>s.page.evaluate(px=>{const v=window.visualViewport;Object.defineProperty(v,'height',{configurable:true,get:()=>innerHeight-px});v.dispatchEvent(new Event('resize'));},px);
  const above=q=>s.page.locator(q).evaluate((e,px)=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.bottom-3);return r.top>=0&&r.bottom<=innerHeight-px&&(h===e||e.contains(h));},cover);
  await s.primary.click();await keyboard(cover);assert(await above('.transfer-primary'));assert(await above('#transfer-comment'));if(height>700)assert(await above('.transfer-quick button:last-child'));await s.shot(`notes-keyboard-${width}`);
  await s.page.locator('#transfer-comment').fill('국수');await s.primary.click();await keyboard(0);await s.idle();assert.equal(await s.page.locator('#meal-transfer.has-keyboard').count(),0);
  await s.page.locator('.transfer-photo').nth(1).click();await keyboard(cover);assert(await above('#transfer-comment'));assert(await above('.transfer-primary'));
  await s.end();
  const l=await boot({width,height,connected:false});await l.open();
  for(const id of ['#transfer-login-id','#transfer-password']){await l.page.locator(id).focus();await l.page.evaluate(px=>{const v=window.visualViewport;Object.defineProperty(v,'height',{configurable:true,get:()=>innerHeight-px});v.dispatchEvent(new Event('resize'));},cover);assert(await l.page.locator(id).evaluate((e,px)=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.bottom-3);return r.bottom<=innerHeight-px&&h===e;},cover),id);}
  await l.shot(`login-keyboard-${width}`);await l.end();console.log(`PASS ${width}px 키보드 위에 적는 칸과 버튼`);
 });
 try{await Promise.all(cases.map(f=>f()));}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
