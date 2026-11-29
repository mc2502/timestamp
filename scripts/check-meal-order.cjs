// Isolated local photographs only; no external upload or account connection.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
  const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.join(root,p==='/'?'index.html':p);
  try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.statusCode=404;res.end();}
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const context=await browser.newContext({viewport:{width:402,height:874},timezoneId:'Asia/Seoul',serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
    await page.clock.setFixedTime(new Date('2026-11-29T20:00:00+09:00'));
    await page.route('**/js/app.js?*',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:await r.text()+'\nwindow.orderQA={state,db,quickSave,startEdit,editorDone,closeEditor,loadRecords,renderAll,get ed(){return ed}};'});});
    await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.__tsBooted&&orderQA.state.loaded);
    await page.evaluate(async()=>{
      const c=document.createElement('canvas');c.width=c.height=120;c.getContext('2d').fillRect(0,0,120,120);window.blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));
      window.record=(meal,hour,day='2026-11-28')=>({id:meal+'-'+day,meal,day,takenAt:+new Date(`${day}T${String(hour).padStart(2,'0')}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob,width:120,height:120});
      window.photo=hour=>new File([blob],'meal.jpg',{type:'image/jpeg',lastModified:record('breakfast',hour).takenAt});
      for(const [meal,hour] of [['breakfast',8],['lunch',12],['dinner',18]])await orderQA.db.put(record(meal,hour));
      await orderQA.loadRecords();orderQA.renderAll();
    });
    for(const [meal,hour] of [['breakfast',13],['lunch',7],['lunch',19],['dinner',11]]){
      const r=await page.evaluate(async({meal,hour})=>{const before=(await orderQA.db.all()).map(r=>[r.id,r.takenAt]);await orderQA.quickSave(photo(hour),{target:{day:'2026-11-28',meal,plain:true}});return{before,after:(await orderQA.db.all()).map(r=>[r.id,r.takenAt]),message:document.querySelector('#toast-text').textContent};},{meal,hour});
      assert.deepEqual(r.after,r.before);assert.match(r.message,/시간이 .*보다 (빨라요|늦어요)/);
    }
    console.log('PASS direct meal uploads reject all inverted times and preserve existing photos');
    await page.evaluate(async()=>{await orderQA.startEdit(photo(19),{target:{day:'2026-11-28',meal:'lunch',replaceOf:'lunch-2026-11-28'}});await orderQA.editorDone();});
    assert(await page.locator('#editor').isVisible());assert.equal(await page.evaluate(async()=> (await orderQA.db.all()).find(r=>r.meal==='lunch').takenAt),Date.parse('2026-11-28T12:00:00+09:00'));
    await page.evaluate(async()=>{orderQA.ed.takenAt=new Date('2026-11-28T13:00:00+09:00');await orderQA.editorDone();});
    assert(await page.locator('#editor').isHidden());assert.equal(await page.evaluate(async()=> (await orderQA.db.all()).filter(r=>r.day==='2026-11-28').length),3);
    console.log('PASS editor replacement stays open on invalid time and saves after correction');
    const race=await page.evaluate(async()=>{
      const results=await Promise.allSettled([orderQA.db.put(record('breakfast',15,'2026-11-27')),orderQA.db.put(record('lunch',12,'2026-11-27'))]);
      return{success:results.filter(r=>r.status==='fulfilled').length,errors:results.filter(r=>r.status==='rejected').map(r=>r.reason.code),count:(await orderQA.db.all()).filter(r=>r.day==='2026-11-27').length};
    });assert.deepEqual(race,{success:1,errors:['MEAL_TIME_ORDER'],count:1});
    console.log('PASS concurrent writes cannot bypass meal order validation');
    const stale=await page.evaluate(async()=>{
      let lunch=(await orderQA.db.all()).find(r=>r.day==='2026-11-28'&&r.meal==='lunch');await orderQA.db.put({...lunch,takenAt:record('lunch',14).takenAt});await orderQA.loadRecords();
      await orderQA.db.put({...lunch,takenAt:record('lunch',12).takenAt});
      const before=(await orderQA.db.all()).map(r=>[r.id,r.takenAt]);await orderQA.quickSave(photo(13),{target:{day:'2026-11-28',meal:'breakfast',plain:true}});
      return{before,after:(await orderQA.db.all()).map(r=>[r.id,r.takenAt]),message:document.querySelector('#toast-text').textContent};
    });assert.deepEqual(stale.after,stale.before);assert.match(stale.message,/아침 시간이 점심보다 늦어요/);
    console.log('PASS transaction rechecks fresh records when another window changed lunch');
    assert.deepEqual(errors,[]);
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
