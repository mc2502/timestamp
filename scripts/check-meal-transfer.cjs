// Local fake relay only. No PS.Fit credentials, endpoints or real uploads.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const build = /const VERSION = '(\d+)'/.exec(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'))[1];
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.join(root, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
  fs.readFile(file, (err, body) => {
    if (err) return res.writeHead(404).end();
    res.setHeader('Content-Type', ({'.js':'text/javascript','.css':'text/css','.png':'image/png','.html':'text/html'})[path.extname(file)] || 'application/octet-stream');
    res.end(body);
  });
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  const context = await browser.newContext({viewport:{width:402,height:874}, timezoneId:'Asia/Seoul', serviceWorkers:'block', reducedMotion:'reduce'});
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const base = `http://127.0.0.1:${server.address().port}/`;
  await page.clock.setFixedTime(new Date('2026-11-29T20:00:00+09:00'));
  await page.addInitScript(() => {
    const meals = ['breakfast','lunch','dinner'];
    window.fake = {id:'test-a',name:'테스트 A',day:'2026-11-29', mode:'normal', calls:[], jobs:{},completeCalls:0};
    const empty = day => ({accountId:fake.id,day,completed:false,conflicts:[],requestId:null,items:meals.map(meal => ({meal,state:'empty'}))});
    window.__fakeTransferApi = {
      connectionId: () => fake.id,
      account: async () => fake.mode === 'expired' ? null : {id:fake.id,displayName:fake.name},
      disconnect: async () => { fake.mode='expired'; },
      connect: async credentials => {
        fake.passwordClearedAtRequest = document.querySelector('#transfer-password').value === '';
        fake.credentialsArrived = credentials.loginId === 'test-login' && credentials.password === 'test-password';
        if(fake.rejectConnect) throw Error('AUTH');
        fake.connected = true; fake.mode='normal'; return {id:fake.id,displayName:fake.name};
      },
      inspect: async (day, requestId) => {
        if (fake.delayedDay === day) { window.delayedStarted=true; await new Promise(r=>window.finishDelayed=r);window.delayedFinished=true;return {...empty(day),conflicts:['lunch']}; }
        if (fake.mode === 'offline') throw new Error('network');
        if (['PROVIDER_CHANGED','PROVIDER_UNAVAILABLE','BUSY'].includes(fake.mode)) throw new Error(fake.mode);
        if (fake.mode === 'wrong-account') return {...empty(day),accountId:'another-account'};
        const status = structuredClone(fake.jobs[`${fake.id}:${day}`] || empty(day));
        if (fake.mode === 'conflict') status.conflicts = ['lunch'];
        if (fake.mode === 'unknown') return status;
        if (!status.requestId && requestId) status.absentRequestId = requestId;
        return status;
      },
      send: async (batch, photos) => {
        if(batch.accountId!==fake.id) throw new Error('ACCOUNT_CHANGED');
        fake.calls.push({account:fake.id,requestId:batch.requestId,photoIds:photos.map(p=>p.photoId),items:structuredClone(batch.items)});
        if (fake.mode === 'unknown') throw new Error('lost response');
        await new Promise(r => setTimeout(r, 80));
        const status = {accountId:fake.id,day:batch.day,completed:false,conflicts:[],requestId:batch.requestId,items:batch.items.map((i,n)=>({...i,state:(fake.mode==='partial'&&n===2)||(fake.mode==='partial-snack'&&n===batch.items.length-1)?'failed':'registered'}))};
        if (fake.removable) {
          const previous = fake.jobs[`${fake.id}:${batch.day}`];
          status.eligible = true;
          status.items.forEach((v,i) => {
            if(v.meal === 'snack' && previous?.items[i].state === 'removed') v.state = 'removed';
            else v.canRemove = true;
          });
        }
        fake.jobs[`${fake.id}:${batch.day}`] = status;
        if (fake.mode === 'lost-response') throw new Error('response lost after commit');
        return structuredClone(status);
      },
      remove: async ({day,accountId,requestId,meal,photoId,hash}) => {
        const job=fake.jobs[`${accountId}:${day}`],item=job.items.find(i=>i.photoId===photoId && i.meal===meal);
        if(fake.id!==accountId||job.completed||job.requestId!==requestId||item.hash!==hash||!item.canRemove)throw Error('refused');
        fake.removals.push(photoId);item.state='removed';delete item.canRemove;
        job.requestId=crypto.randomUUID();
        if(fake.loseDelete)throw Error('network');
        return structuredClone(job);
      },
      complete: async ({day,accountId}) => {if(accountId!==fake.id)throw new Error('ACCOUNT_CHANGED');fake.completeCalls++;fake.jobs[`${fake.id}:${day}`].completed=true;return structuredClone(fake.jobs[`${fake.id}:${day}`]);},
    };
  });
  await page.route('**/js/app.js?*', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('api: createMealRelay(), // TimeStamp', 'api: window.__fakeTransferApi, // TimeStamp') + '\nwindow.transferQA={state,db,renderAll,mealTransfer};';
    await route.fulfill({response,body});
  });
  const click = sel => page.locator(sel).click();
  const idle = () => page.waitForFunction(() => !document.querySelector('.transfer-close')?.disabled);
  const close = async () => { if (await page.locator('#meal-transfer').isVisible()) await click('.transfer-close'); };
  // Controller checks also exercise stale/programmatic openings; entry gating is tested separately.
  const open = async () => { await page.evaluate(()=>transferQA.mealTransfer.open()); await idle(); };
  let checks = 0;
  async function check(name, fn) { await fn(); checks++; console.log('PASS',name); }
  try {
    await page.goto(base); await page.waitForFunction(() => window.__tsBooted && transferQA.state.loaded);
    await page.evaluate(async () => {
      const canvas = document.createElement('canvas'); canvas.width=canvas.height=240;
      const ctx=canvas.getContext('2d'); ctx.fillStyle='#f3e4bf';ctx.fillRect(0,0,240,240);ctx.fillStyle='#b3c9a1';ctx.beginPath();ctx.arc(120,120,75,0,2*Math.PI);ctx.fill();
      const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg'));
      window.testBlob=blob;
      for (const [i,meal] of ['breakfast','lunch','dinner'].entries()) await transferQA.db.put({id:`photo-${meal}`,day:fake.day,meal,takenAt:Date.now()+i,createdAt:Date.now(),blob,thumb:blob});
      transferQA.state.records=await transferQA.db.all();transferQA.renderAll();
    });
    await click('[data-view="calendar"]');
    await check('send button sits outside the card; after 6pm one photo is enough', async () => {
      await page.evaluate(()=>{window.originalRecords=transferQA.state.records;document.documentElement.style.setProperty('--st','47px');document.documentElement.style.setProperty('--sb','34px');});
      for(const [width,height] of [[320,568],[402,874]]){
        await page.setViewportSize({width,height});
        for(const family of ['odung','perpeng'])for(let count=0;count<=3;count++){
          await page.evaluate(({family,count})=>{transferQA.state.family=family;transferQA.state.records=originalRecords.filter(r=>r.meal==='snack'||['breakfast','lunch','dinner'].slice(0,count).includes(r.meal));transferQA.renderAll();window.scrollTo(0,document.documentElement.scrollHeight);},{family,count});
          await page.waitForFunction(()=>document.querySelector('#open-meal-transfer').getAttribute('aria-busy')!=='true');
          await page.locator('#open-meal-transfer').scrollIntoViewIfNeeded();
          const d=await page.evaluate(()=>{const button=document.querySelector('#open-meal-transfer'),b=button.getBoundingClientRect(),p=document.querySelector('.meal-card').getBoundingClientRect(),n=document.querySelector('.tabs-in').getBoundingClientRect();return{inCard:!!button.closest('.meal-card'),left:b.left-p.left,right:b.right-p.right,gap:b.top-p.bottom,height:b.height,clear:n.top-b.bottom,disabled:button.disabled,label:button.textContent,overflow:document.documentElement.scrollWidth>innerWidth};});
          assert(!d.inCard);assert(Math.abs(d.left)<1);assert(Math.abs(d.right)<1);assert(d.gap>=11);assert(d.height>=48);assert(d.clear>=15.5,JSON.stringify({width,height,count,family,...d}));assert.equal(d.disabled,count<1);assert.equal(d.label,count<1?'사진을 한 장 남기면 보낼 수 있어요':'식단 보내기');assert(!d.overflow);
          if(process.env.SCREENSHOT_DIR&&(count===0||count===3))await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`calendar-${width}-${family}-${count}.png`)});
        }
      }
      await page.evaluate(()=>{transferQA.state.records=originalRecords;transferQA.renderAll();document.documentElement.style.removeProperty('--st');document.documentElement.style.removeProperty('--sb');window.scrollTo(0,0);});
      await page.setViewportSize({width:402,height:874});
    });
    await check('chosen date controls the visible photos, send window and remote duplicate state', async () => {
      await page.evaluate(()=>{window.savedRecords=transferQA.state.records;transferQA.state.records=[...savedRecords,...savedRecords.filter(r=>r.meal!=='snack').flatMap(r=>['2026-11-16','2026-11-15'].map(day=>({...r,id:r.id+'-'+day,day})))];transferQA.renderAll();});
      const ready=()=>page.waitForFunction(()=>document.querySelector('#open-meal-transfer').getAttribute('aria-busy')!=='true');
      await click('[data-day="2026-11-16"]');await ready();assert.match(await page.locator('#day-title').textContent(),/11월 16일/);assert(await page.locator('#open-meal-transfer').isEnabled());assert.equal(await page.locator('.slot-ph:not(.is-empty) img').count(),3);
      assert.equal(await page.locator('[data-day="2026-11-16"]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('[data-day="2026-11-29"]').getAttribute('aria-current'),'date');
      await click('[data-day="2026-11-15"]');await ready();assert(await page.locator('#open-meal-transfer').isDisabled());assert.equal(await page.locator('#open-meal-transfer').textContent(),'14일이 지나 보낼 수 없어요');await open();assert(await page.locator('.transfer-primary').isDisabled());await close();assert.equal(await page.evaluate(()=>fake.calls.length),0);
      await page.evaluate(()=>fake.mode='conflict');await click('[data-day="2026-11-29"]');await ready();assert(await page.locator('#open-meal-transfer').isDisabled());assert.equal(await page.locator('#open-meal-transfer').textContent(),'이미 등록된 식단이에요');
      await page.evaluate(()=>{fake.mode='normal';transferQA.state.records=savedRecords;transferQA.renderAll();});await page.evaluate(()=>transferQA.mealTransfer.updateEntry(undefined,true));await ready();assert(await page.locator('#open-meal-transfer').isEnabled());
      await click('#open-meal-transfer');await idle();assert(await page.locator('[data-panel="batch"]').isVisible());await close();
    });
    await check('late remote response cannot replace the newly selected date status', async () => {
      await page.evaluate(()=>{window.recordsBeforeRace=transferQA.state.records;transferQA.state.records=[...recordsBeforeRace,...recordsBeforeRace.filter(r=>r.meal!=='snack').map(r=>({...r,day:'2026-11-28',id:r.id+'-past'}))];transferQA.renderAll();});
      await click('[data-day="2026-11-28"]');await page.waitForFunction(()=>document.querySelector('#open-meal-transfer').getAttribute('aria-busy')==='false');
      await page.evaluate(()=>{fake.delayedDay='2026-11-29';window.delayedStarted=false;window.delayedFinished=false;});await click('[data-day="2026-11-29"]');await page.waitForFunction(()=>window.delayedStarted);
      await click('[data-day="2026-11-28"]');await page.waitForFunction(()=>document.querySelector('#open-meal-transfer').getAttribute('aria-busy')==='false');await page.evaluate(()=>{fake.delayedDay=null;finishDelayed();});await page.waitForFunction(()=>window.delayedFinished);await page.evaluate(()=>new Promise(requestAnimationFrame));
      assert.equal(await page.locator('[data-day="2026-11-28"]').getAttribute('aria-pressed'),'true');assert(await page.locator('#open-meal-transfer').isEnabled());assert.equal(await page.locator('#open-meal-transfer').textContent(),'식단 보내기12일 남음');
      await page.evaluate(()=>{transferQA.state.records=recordsBeforeRace;transferQA.renderAll();});await click('[data-day="2026-11-29"]');await page.waitForFunction(()=>document.querySelector('#open-meal-transfer').getAttribute('aria-busy')==='false');
    });
    await check('relative dates stop at one week without changing card or photo positions', async () => {
      const labels=['오늘','어제','그제','엊그제','4일 전','5일 전','6일 전','일주일 전',''];
      await page.evaluate(()=>{window.beforeDateCheck=transferQA.state.records;transferQA.state.records=[];transferQA.renderAll();});
      for(const width of [320,402]){
        await page.setViewportSize({width,height:874});let baseline;
        for(const [age,label] of labels.entries()){
          await click(`[data-day="2026-11-${29-age}"]`);assert.equal(await page.locator('#day-title small').textContent(),label);
          const layout=await page.locator('.meal-card').evaluate(el=>{const r=el.getBoundingClientRect(),body=el.querySelector('.mc-body').getBoundingClientRect(),slots=[...el.querySelectorAll('.slot-ph')].map(e=>{const b=e.getBoundingClientRect();return [b.width,b.height,b.left-r.left,b.top-r.top]});return [r.width,r.height,body.top-r.top,...slots.flat()]});
          if(!baseline)baseline=layout;else assert.deepEqual(layout,baseline,`card layout shifted at ${width}px / ${age} days`);
          if(process.env.SCREENSHOT_DIR&&(age===7||age===8))await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`relative-${width}-${age}.png`)});
        }
      }
      await page.evaluate(()=>{transferQA.state.records=beforeDateCheck;transferQA.renderAll();});await page.setViewportSize({width:402,height:874});await click('[data-day="2026-11-29"]');
    });
    await check('settings connection row is centered, fits small screens and returns to settings', async () => {
      await click('[data-view="album"]');
      for(const [width,height] of [[320,568],[402,874]]){
        await page.setViewportSize({width,height});await click('#open-settings');await page.locator('#meal-transfer-settings').scrollIntoViewIfNeeded();
        const d=await page.evaluate(()=>{const b=document.querySelector('#meal-transfer-settings').getBoundingClientRect(),label=document.querySelector('#meal-transfer-settings b').getBoundingClientRect(),icon=document.querySelector('#meal-transfer-settings svg').getBoundingClientRect();return{height:b.height,center:Math.abs((label.top+label.bottom)/2-(icon.top+icon.bottom)/2),within:icon.right<=b.right&&label.left>=b.left,overflow:document.documentElement.scrollWidth>innerWidth};});
        assert(d.height>=56);assert(d.center<1);assert(d.within);assert(!d.overflow);
        if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`settings-${width}.png`)});
        assert(await page.evaluate(()=>{
          const g=document.querySelector('#backup-export').closest('.set-group'),groups=document.querySelectorAll('#settings .sheet-b > .set-group');return g.contains(document.querySelector('#backup-import'))&&g.contains(document.querySelector('#meal-transfer-settings'))&&groups.length===3&&groups[0].classList.contains('set-chars')&&groups[1]===g;
        }));
        if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`grouped-settings-${width}.png`)});
        await click('#meal-transfer-settings');await idle();assert(await page.locator('[data-panel="account"]').isVisible());assert(await page.locator('.transfer-disconnect').isVisible());assert.equal(await page.locator('.transfer-member').textContent(),'테스트 A가 연결되었어요');assert(await page.locator('.transfer-connection').evaluate(el=>{const a=el.getBoundingClientRect(),b=el.closest('.transfer-body').getBoundingClientRect();return a.top>=b.top&&a.bottom<=b.bottom}),'reopening the connection panel must show the account card');if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`connected-${width}.png`)});assert(await page.locator('.transfer-rules').isVisible());assert.match(await page.locator('.transfer-rules').textContent(),/최근 14일/);assert.match(await page.locator('.transfer-rules').textContent(),/이미 등록된/);await click('.transfer-rules summary');await page.locator('.transfer-rules dd').last().scrollIntoViewIfNeeded();assert(await page.locator('.transfer-rules dd').last().isVisible());if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`settings-rules-${width}.png`)});await click('.transfer-close');assert(await page.locator('#settings').isVisible());await click('#settings [data-close]');
      }
      await page.setViewportSize({width:402,height:874});await click('[data-view="calendar"]');
    });
    await check('backup actions retain their icons after share retry and completion', async () => {
      await click('[data-view="album"]');await click('#open-settings');
      await page.evaluate(()=>{
        window.backupShareCalls=0;
        Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
        Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{
          if(!files[0]?.size)throw Error('missing backup');
          if(++backupShareCalls===1)throw new DOMException('retry','NotAllowedError');
        }});
      });
      await click('#backup-export');await page.waitForFunction(()=>document.querySelector('#backup-export span').textContent==='준비한 백업 파일 저장');
      assert.equal(await page.locator('#backup-export svg').count(),1);
      await click('#backup-export');await page.waitForFunction(()=>document.querySelector('#backup-export span').textContent==='백업 파일 만들기');
      assert.equal(await page.locator('#backup-export svg').count(),1);assert.equal(await page.locator('#backup-import svg').count(),1);
      const chooser=page.waitForEvent('filechooser');await click('#backup-import');await (await chooser).setFiles([]);
      assert.equal(await page.evaluate(()=>backupShareCalls),2);
      await page.evaluate(()=>{delete navigator.share;delete navigator.canShare;});
      await click('#settings [data-close]');await click('[data-view="calendar"]');
    });
    await check('first connection from settings stays in settings with the guide', async () => {
      await page.evaluate(()=>fake.mode='expired');await click('[data-view="album"]');await click('#open-settings');await click('#meal-transfer-settings');await idle();
      await page.locator('#transfer-login-id').fill('test-login');await page.locator('#transfer-password').fill('test-password');await click('.transfer-primary');await idle();
      assert(await page.locator('[data-panel="account"]').isVisible());assert(await page.locator('[data-panel="batch"]').isHidden());assert(await page.locator('.transfer-rules').isVisible());assert.equal(await page.locator('#transfer-password').inputValue(),'');
      await click('.transfer-close');assert(await page.locator('#settings').isVisible());await click('#settings [data-close]');await click('[data-view="calendar"]');
    });
    await check('320/360/402px, two mascots and six-week calendar fit', async () => {
      for (const width of [320,360,402]) {
        await page.setViewportSize({width,height:874});
        await page.evaluate(w=>{transferQA.state.family=w===320?'perpeng':'odung'},width);
        await open();
        const dims=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,sheet:document.querySelector('.transfer-in').getBoundingClientRect().toJSON(),button:document.querySelector('.transfer-primary').getBoundingClientRect().toJSON(),photoCount:document.querySelectorAll('.transfer-photo').length}));
        assert.equal(dims.overflow,false);assert.ok(dims.sheet.top>=0);assert.ok(dims.button.bottom<=874);assert.equal(dims.photoCount,3);
        if(process.env.SCREENSHOT_DIR) await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`transfer-${width}.png`)});
        await close();
      }
    });
    await check('photo comments save, cancel, clear and survive reload', async () => {
      await open();await page.locator('.transfer-photo').first().click();await page.locator('#transfer-comment').fill('밥은 반 공기 먹었어요');await click('.transfer-primary');await idle();
      assert.equal(await page.locator('.transfer-caption').first().textContent(),'밥은 반 공기 먹었어요');
      await page.locator('.transfer-photo').first().click();await page.locator('#transfer-comment').fill('취소한 코멘트');await click('.transfer-close');
      assert.equal(await page.locator('.transfer-caption').first().textContent(),'밥은 반 공기 먹었어요');
      await close();await page.reload();await page.waitForFunction(()=>window.__tsBooted&&transferQA.state.loaded);await click('[data-view="calendar"]');await open();
      assert.equal(await page.locator('.transfer-caption').first().textContent(),'밥은 반 공기 먹었어요');
      await page.locator('.transfer-photo').nth(1).click();assert.equal(await page.locator('#transfer-comment').inputValue(),'');await click('.transfer-close');
    });
    await check('account and replaced-photo draft isolation', async () => {
      await close();await page.evaluate(()=>{fake.id='test-b';fake.name='테스트 B'});await open();assert.equal(await page.locator('.transfer-caption').count(),0);
      await close();await page.evaluate(async()=>{fake.id='test-a';fake.name='테스트 A';const r=await transferQA.db.all();const p=r.find(r=>r.meal==='breakfast');await transferQA.db.put({...p,id:'replacement'},p.id)});await open();assert.equal(await page.locator('.transfer-caption').count(),0);
      await close();await page.evaluate(async()=>{const p=(await transferQA.db.all()).find(r=>r.meal==='breakfast');await transferQA.db.put({...p,id:'photo-breakfast'},p.id)});
    });
    await check('failed draft write retains input; blank clears only this draft', async () => {
      await open();await page.locator('.transfer-photo').first().click();
      await page.evaluate(async v=>{const {transferStore}=await import(`./js/meal-transfer-store.js?v=${v}`);window.originalSaveDraft=transferStore.saveDraft;transferStore.saveDraft=async()=>{throw new Error('QuotaExceededError')}},build);
      await page.locator('#transfer-comment').fill('보관 실패 시 유지할 문장');await click('.transfer-primary');await idle();assert.equal(await page.locator('#transfer-comment').inputValue(),'보관 실패 시 유지할 문장');
      await page.evaluate(async v=>{const {transferStore}=await import(`./js/meal-transfer-store.js?v=${v}`);transferStore.saveDraft=window.originalSaveDraft},build);
      await click('.transfer-close');await page.locator('.transfer-photo').first().click();assert.equal(await page.locator('#transfer-comment').inputValue(),'밥은 반 공기 먹었어요');
      await page.locator('#transfer-comment').fill('');await click('.transfer-primary');await idle();assert.equal(await page.locator('.transfer-caption').count(),0);
      await page.locator('.transfer-photo').first().click();await page.locator('#transfer-comment').fill('밥은 반 공기 먹었어요');await click('.transfer-primary');await idle();await close();
    });
    await check('unreadable provider pages stay on the meal screen without requesting reconnection or enabling sends', async () => {
      const sent=await page.evaluate(()=>fake.calls.length);
      for(const [mode,message] of [['PROVIDER_CHANGED','식단 화면을 읽지 못했어요'],['PROVIDER_UNAVAILABLE','식단 화면을 가져오지 못했어요'],['offline','식단 등록 여부를 확인하지 못했어요'],['BUSY','앞선 식단 확인이 아직 끝나지 않았어요']]){
        await page.evaluate(mode=>fake.mode=mode,mode);await open();
        assert(await page.locator('[data-panel="batch"]').isVisible());
        assert(!(await page.locator('.transfer-login').isVisible()));
        assert.equal(await page.locator('.transfer-account strong').textContent(),await page.evaluate(()=>fake.name));
        assert.equal(await page.locator('.transfer-thumb img').count(),3,'remote failures must preserve all local photo previews');
        assert((await page.locator('.transfer-message').textContent()).includes(message));
        assert(!(await page.locator('.transfer-message').textContent()).includes('연결'));
        assert.equal(await page.locator('.transfer-primary').textContent(),'다시 확인하기');
        await click('.transfer-primary');await idle();assert.equal(await page.evaluate(()=>fake.calls.length),sent);await close();
      }
      await page.evaluate(()=>fake.mode='normal');
    });
    await check('missing meal asks for text and remote conflict blocks upload', async () => {
      await page.evaluate(async()=>{window.savedDinner=(await transferQA.db.all()).find(r=>r.meal==='dinner');await transferQA.db.remove(savedDinner.id)});await open();assert.equal(await page.locator('.transfer-primary').textContent(),'저녁 글로 적기');assert.match(await page.locator('.transfer-message').textContent(),/저녁은 사진 대신 글로/);
      await close();await page.evaluate(async()=>{await transferQA.db.put(savedDinner);fake.mode='conflict'});await open();assert.equal(await page.locator('.transfer-primary').textContent(),'이미 등록된 식단이에요');assert(await page.locator('.transfer-primary').isDisabled());assert.equal(await page.evaluate(()=>fake.calls.length),0);
      await close();await page.evaluate(()=>fake.mode='normal');
    });
    await check('partial result, double tap and retry do not repeat registered meals', async () => {
      await page.evaluate(()=>fake.mode='partial');await open();
      await page.evaluate(()=>{document.querySelector('.transfer-primary').click();document.querySelector('.transfer-primary').click()});await idle();
      assert.equal(await page.evaluate(()=>fake.calls.length),1);assert.equal(await page.locator('.transfer-primary').textContent(),'저녁 사진 보내기');
      await page.locator('.transfer-photo').first().click();assert.equal(await page.locator('#transfer-comment').getAttribute('readonly'),'');await click('.transfer-primary');
      await page.evaluate(()=>fake.mode='normal');await click('.transfer-primary');await idle();
      const calls=await page.evaluate(()=>fake.calls);assert.equal(calls.length,2);assert.equal(calls[0].requestId,calls[1].requestId);assert.deepEqual(calls[1].photoIds,['photo-dinner']);assert.equal(calls[0].items[0].comment,'밥은 반 공기 먹었어요');
      assert.equal(await page.locator('.transfer-primary').textContent(),'최종 등록하기');
    });
    await check('uploaded photos remain pending until final registration, including after reopening', async () => {
      assert.equal(await page.locator('#transfer-title').textContent(),'최종 등록만\n남았어요');
      assert.deepEqual(await page.locator('.transfer-meal small').allTextContents(),['전송됨','전송됨','전송됨']);
      assert.equal(await page.evaluate(()=>fake.completeCalls),0);
      if(process.env.SCREENSHOT_DIR){await page.locator('.transfer-meals img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'pending-final-registration.png')});}
      const sent=await page.evaluate(()=>fake.calls.length);await close();
      assert.equal(await page.locator('#open-meal-transfer').textContent(),'최종 등록하기');assert(await page.locator('#open-meal-transfer').isEnabled());
      assert.equal(await page.locator('#open-meal-transfer').getAttribute('data-send-ready'),'true');
      await click('#open-meal-transfer');await idle();assert.equal(await page.evaluate(()=>fake.calls.length),sent);
    });
    await check('completion requires its own confirm; completed dates never resend', async () => {
      await click('.transfer-primary');assert.equal(await page.evaluate(()=>fake.completeCalls),0);assert.equal(await page.locator('.transfer-primary').textContent(),'등록 확정하기');if(process.env.SCREENSHOT_DIR){await page.locator('.transfer-meals img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'confirm-final-registration.png')});}
      await click('.transfer-later');assert.equal(await page.evaluate(()=>fake.completeCalls),0);await click('.transfer-primary');await click('.transfer-primary');await idle();assert.equal(await page.evaluate(()=>fake.completeCalls),1);await close();assert(await page.locator('#open-meal-transfer').isDisabled());assert.equal(await page.locator('#open-meal-transfer').textContent(),'등록 완료');await open();assert.equal(await page.locator('.transfer-primary').textContent(),'확인');await close();
    });
    await check('completed receipt never flashes a send action during failed verification or reload', async () => {
      await page.evaluate(()=>{fake.mode='offline';window.buttonLabels=[];window.buttonObserver=new MutationObserver(()=>buttonLabels.push(document.querySelector('#open-meal-transfer').textContent));buttonObserver.observe(document.querySelector('#open-meal-transfer'),{childList:true,characterData:true,subtree:true});});
      await page.evaluate(()=>transferQA.mealTransfer.updateEntry(undefined,true));assert.equal(await page.locator('#open-meal-transfer').textContent(),'등록 완료');assert(await page.locator('#open-meal-transfer').isDisabled());
      await page.evaluate(()=>{buttonObserver.disconnect();});assert(!(await page.evaluate(()=>buttonLabels)).includes('식단 보내기'));
      const reloadPage=await context.newPage();await reloadPage.route('**/js/app.js?*',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('api: createMealRelay(), // TimeStamp','api: window.__fakeTransferApi, // TimeStamp')});});
      await reloadPage.addInitScript(()=>{window.__fakeTransferApi={connectionId:()=> 'test-a',account:async()=>({id:'test-a',displayName:'테스트 A'}),inspect:async()=>{throw Error('network')},connect:async()=>null};window.receiptLabels=[];new MutationObserver(()=>{const e=document.querySelector('#open-meal-transfer');if(e)receiptLabels.push({text:e.textContent,disabled:e.disabled})}).observe(document,{childList:true,subtree:true,attributes:true});});
      await reloadPage.goto(base);await reloadPage.waitForFunction(()=>window.__tsBooted);await reloadPage.locator('[data-view="calendar"]').click();await reloadPage.waitForFunction(()=>document.querySelector('#open-meal-transfer').textContent==='등록 완료');assert(await reloadPage.locator('#open-meal-transfer').isDisabled());assert(!(await reloadPage.evaluate(()=>receiptLabels)).some(s=>s.text==='식단 보내기'&&!s.disabled));await reloadPage.close();
      await page.evaluate(()=>fake.mode='normal');
    });
    await check('lost upload response is resolved by lookup, never blind resend', async () => {
      await page.evaluate(()=>{fake.id='timeout-account';fake.mode='lost-response'});await open();await click('.transfer-primary');await idle();assert.equal(await page.locator('.transfer-primary').textContent(),'다시 확인하기');
      const before=await page.evaluate(()=>fake.calls.length);await click('.transfer-primary');await idle();assert.equal(await page.evaluate(()=>fake.calls.length),before);assert.equal(await page.locator('.transfer-primary').textContent(),'최종 등록하기');await close();
      await page.evaluate(()=>{fake.id='uncertain-account';fake.mode='unknown'});await open();await click('.transfer-primary');await idle();await click('.transfer-primary');await idle();assert.equal(await page.locator('.transfer-primary').textContent(),'결과 확인하기');const n=await page.evaluate(()=>fake.calls.length);await click('.transfer-primary');await idle();assert.equal(await page.evaluate(()=>fake.calls.length),n);await close();
    });
    await check('wrong identity, expired session and stale photograph fail closed', async () => {
      await page.evaluate(()=>{fake.id='fresh-account';fake.mode='wrong-account'});await open();assert.equal(await page.locator('.transfer-primary').textContent(),'다시 확인하기');await close();
      await page.evaluate(()=>fake.mode='expired');await open();assert.equal(await page.locator('.transfer-primary').textContent(),'계정 연결하기');await close();await close();
      await page.evaluate(()=>{fake.mode='normal'});await open();const n=await page.evaluate(()=>fake.calls.length);
      await page.evaluate(async()=>{const p=(await transferQA.db.all()).find(r=>r.meal==='dinner');await transferQA.db.put({...p,id:'changed-dinner'},p.id)});
      await click('.transfer-primary');await idle();assert.equal(await page.evaluate(()=>fake.calls.length),n);assert.match(await page.locator('.transfer-message').textContent(),/사진이 바뀌었어요/);await close();
    });
    await check('the first two snack photos and separate comments survive partial sends without duplicating or extending the frozen batch', async () => {
      await page.evaluate(async()=>{
        fake.id='snack-account';fake.mode='normal';window.baseSnackRecords=await transferQA.db.all();
        const p=baseSnackRecords.find(r=>r.meal==='dinner');
        for(let i=0;i<4;i++)await transferQA.db.put({...p,meal:'snack',id:'extra-snack-'+i,takenAt:p.takenAt+100+i});
      });
      // Four snacks on the device, but PS.Fit gets only the first two by time (간식 1 · 2).
      await open();assert.equal(await page.locator('.transfer-photo').count(),5);
      assert.deepEqual(await page.locator('.transfer-photo b').allTextContents(),['아침','점심','저녁','1','2']);
      assert.match(await page.locator('.transfer-photo').nth(4).getAttribute('aria-label'),/간식 2 사진 코멘트/);
      assert.equal(await page.locator('.transfer-snack-heading span').textContent(),'2장');
      for(const [width,height] of [[320,568],[402,874]]){
        await page.setViewportSize({width,height});await page.locator('.transfer-primary').scrollIntoViewIfNeeded();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
        assert(await page.locator('.transfer-primary').isVisible());
        const b=await page.locator('.transfer-primary').boundingBox();assert(b.y>=0&&b.y+b.height<=height);
        if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`snacks-${width}.png`)});
      }
      await page.setViewportSize({width:402,height:874});
      for(let i=3;i<5;i++){
        await page.locator('.transfer-photo').nth(i).click();assert.equal(await page.locator('#transfer-comment-title').textContent(),`간식 ${i-2} 사진`);
        await page.locator('#transfer-comment').fill(`간식 메모 ${i-2}`);await click('.transfer-primary');await idle();
      }
      await close();await open();assert.deepEqual((await page.locator('.transfer-caption').allTextContents()).slice(-2),['간식 메모 1','간식 메모 2']);
      await page.evaluate(()=>fake.mode='partial-snack');await click('.transfer-primary');await idle();
      assert.equal(await page.locator('.transfer-primary').textContent(),'남은 사진 1장 보내기');
      const first=await page.evaluate(()=>fake.calls.at(-1));assert.equal(first.items.length,5);assert.equal(first.items[4].meal,'snack');assert.equal(first.items[4].comment,'간식 메모 2');
      assert.deepEqual(first.items.slice(3).map(i=>i.photoId),['extra-snack-0','extra-snack-1']);
      await close();await page.evaluate(async()=>{const p=(await transferQA.db.all()).find(r=>r.meal==='snack');await transferQA.db.put({...p,id:'later-snack'});fake.mode='normal'});
      await open();assert.equal(await page.locator('.transfer-photo').count(),5);
      await click('.transfer-primary');await idle();const last=await page.evaluate(()=>fake.calls.at(-1));assert.deepEqual(last.photoIds,['extra-snack-1']);assert.equal(last.requestId,first.requestId);
      assert.equal(await page.locator('.transfer-primary').textContent(),'최종 등록하기');assert.match(await page.locator('.transfer-message').textContent(),/5장/);
      const n=await page.evaluate(()=>fake.completeCalls);await click('.transfer-primary');assert.equal(await page.evaluate(()=>fake.completeCalls),n);await click('.transfer-primary');await idle();assert.equal(await page.evaluate(()=>fake.completeCalls),n+1);
      await close();await page.evaluate(async()=>{for(const p of await transferQA.db.all())if(p.meal==='snack')await transferQA.db.remove(p.id);fake.id='fresh-account';fake.mode='normal'});
    });
    await check('review a sent meal, cancel, delete only the chosen snack, recover a lost reply, then replace only lunch', async () => {
      await page.evaluate(async()=>{
        fake.id='review';fake.removable=true;fake.removals=[];
        const original=(await transferQA.db.all()).find(r=>r.meal==='lunch');
        for(let i=0;i<2;i++)await transferQA.db.put({...original,meal:'snack',id:'treat-'+i,takenAt:Date.now()+i});
      });
      const snap=async name=>{if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'review-'+name+'.png')});};
      await open();assert.equal(await page.locator('.transfer-remove').count(),0);
      await click('.transfer-primary');await idle();
      assert.equal(await page.locator('.transfer-remove').count(),5);
      await snap('sent');
      await click('[data-remove="3"]');assert.match(await page.locator('.transfer-removal b').textContent(),/간식 1/);
      await snap('delete');await click('.transfer-later');assert.deepEqual(await page.evaluate(()=>fake.removals),[]);
      await page.evaluate(()=>fake.loseDelete=true);
      await click('[data-remove="3"]');await click('.transfer-primary');await idle();
      assert.match(await page.locator('.transfer-message').textContent(),/삭제 결과/);
      await click('.transfer-primary');await idle();
      assert.deepEqual(await page.evaluate(()=>fake.removals),['treat-0']);
      assert.equal(await page.locator('.transfer-photo').count(),4);
      assert.match(await page.locator('.transfer-message').textContent(),/4장/);
      assert.equal(await page.locator('.transfer-snack-heading span').textContent(),'1장');
      assert.equal(await page.evaluate(async()=>(await transferQA.db.all()).filter(i=>i.meal==='snack').length),2);
      await page.evaluate(()=>fake.loseDelete=false);
      await close();await open();await click('[data-remove="1"]');await snap('main');
      await page.evaluate(()=>{const b=document.querySelector('.transfer-primary');b.click();b.click()});await idle();
      assert.deepEqual(await page.evaluate(()=>fake.removals),['treat-0','photo-lunch']);
      assert.equal(await page.locator('.transfer-primary').textContent(),'점심 사진 보내기');
      await snap('resend');
      await close();
      await page.evaluate(async()=>{
        const orig=(await transferQA.db.all()).find(i=>i.meal==='lunch');
        await transferQA.db.remove(orig.id);await transferQA.db.put({...orig,id:'new-lunch'});
      });
      await open();assert.equal(await page.locator('.transfer-primary').textContent(),'점심 사진 보내기');
      await page.locator('.transfer-photo').nth(1).click();await page.locator('#transfer-comment').fill('다시 보낼 점심');await click('.transfer-primary');await idle();
      await click('.transfer-primary');await idle();
      assert.deepEqual(await page.evaluate(()=>fake.calls.at(-1).photoIds),['new-lunch']);
      assert.equal(await page.evaluate(()=>fake.calls.at(-1).items[1].comment),'다시 보낼 점심');
      assert.equal(await page.locator('.transfer-remove').count(),4);
      await page.setViewportSize({width:320,height:568});await snap('small');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      await page.setViewportSize({width:402,height:874});
      await click('.transfer-primary');assert.equal(await page.locator('.transfer-remove').count(),0);
      await click('.transfer-later');assert.equal(await page.locator('.transfer-remove').count(),4);
      await click('.transfer-primary');await click('.transfer-primary');await idle();
      assert.equal(await page.locator('.transfer-remove').count(),0);
      await close();await page.evaluate(async()=>{for(const p of await transferQA.db.all())if(p.meal==='snack')await transferQA.db.remove(p.id);fake.id='fresh-account';fake.removable=false;});
    });
    await check('selected date identifies the batch; production entry requires actual connection', async () => {
      await page.evaluate(()=>transferQA.state.selectedDay='2026-11-28');await open();assert.equal(await page.locator('#transfer-title').textContent(),'식단 보내기');assert.match(await page.locator('.transfer-date').textContent(),/11월 28일/);await close();
      const clean=await context.newPage();let network=0;await clean.route('https://timestamp-psfit-relay.**/*',route=>{network++;return route.abort();});
      await clean.goto(base);await clean.waitForFunction(()=>window.__tsBooted);await clean.locator('#open-settings').click();await clean.locator('#meal-transfer-settings').click();
      await clean.waitForFunction(()=>!document.querySelector('.transfer-close').disabled);
      assert.equal(await clean.locator('.transfer-login').isVisible(),true);assert.equal(await clean.locator('.transfer-primary').textContent(),'계정 연결하기');assert.equal(network,0);await clean.close();
    });
    await check('connection form fits small screens and clears password after connecting', async () => {
      await page.evaluate(()=>fake.mode='expired');await open();
      for(const width of [320,402]){await page.setViewportSize({width,height:width===320?568:874});await page.locator('.transfer-primary').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(root,`.claude/psfit-design-20261129/app-checks/connect-${width}.png`)});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert(await page.locator('.transfer-member').isHidden());assert.equal(await page.locator('#transfer-invite').count(),0);}
      assert.equal(await page.locator('#transfer-password').getAttribute('type'),'password');
      assert.equal(await page.locator('.transfer-login').getAttribute('autocomplete'),'off');
      await page.evaluate(()=>fake.rejectConnect=true);await page.locator('#transfer-login-id').fill('test-login');await page.locator('#transfer-password').fill('test-password');await click('.transfer-primary');await idle();assert(await page.locator('.transfer-login').isVisible());assert.equal(await page.locator('#transfer-password').inputValue(),'');assert(await page.evaluate(()=>fake.passwordClearedAtRequest&&fake.credentialsArrived));assert.match(await page.locator('.transfer-message').textContent(),/아이디와 암호/);
      await page.evaluate(()=>fake.rejectConnect=false);await page.locator('#transfer-password').fill('test-password');await click('.transfer-primary');await idle();assert(await page.evaluate(()=>fake.passwordClearedAtRequest&&fake.credentialsArrived));assert.equal(await page.locator('#transfer-password').inputValue(),'');assert.equal(await page.locator('[data-panel="batch"]').isVisible(),true);await close();
    });
    assert.deepEqual(errors,[]);console.log(`${checks} integration checks passed`);
  } finally { await browser.close();await new Promise(r=>server.close(r)); }
})().catch(e=>{console.error(e);process.exitCode=1;});
