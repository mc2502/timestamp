// 앨범 사진: 날짜로 묶지 않고 최신부터 세 칸씩, 앱의 왼쪽 · 오른쪽 선 안에. Isolated local records and synthetic photographs only.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR;
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err){res.writeHead(404).end();return}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const reports=[];if(out)fs.mkdirSync(out,{recursive:true});
 try{
  for(const width of[402,320]){
   const context=await browser.newContext({viewport:{width,height:874},deviceScaleFactor:2,hasTouch:true,isMobile:true,timezoneId:'Asia/Seoul',serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.clock.setFixedTime(new Date('2026-12-02T19:30:00+09:00'));
   await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.wallQA={state,db,renderAll,setFilter};'});});
   await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.__tsBooted&&wallQA.state.loaded);
   await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=c.height=120;const x=c.getContext('2d');x.fillStyle='#dfedcf';x.fillRect(0,0,120,120);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));
    const rows=[['d2-b','2026-12-02','breakfast',8],['d2-l','2026-12-02','lunch',12],['d2-s','2026-12-02','snack',15],['d1-b','2026-12-01','breakfast',8],['d1-d','2026-12-01','dinner',18],['n30-l','2026-11-30','lunch',12],['n29-d','2026-11-29','dinner',18]];
    for(const[id,day,meal,h]of rows)await wallQA.db.put({id,day,meal,takenAt:+new Date(`${day}T${String(h).padStart(2,'0')}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob});
    wallQA.state.records=await wallQA.db.all();wallQA.state.filter='all';wallQA.renderAll();
   });
   // No date rows: one wall, newest first, a month label only where the month changes (not for this month at the top).
   const wall=()=>page.locator('#album-grid .wall').evaluate(w=>[...w.children].map(e=>e.classList.contains('wall-month')?'#'+e.textContent:e.dataset.id));
   assert.equal(await page.locator('#album-grid .wall').count(),1);assert.equal(await page.locator('.grid-day').count(),0);
   assert.deepEqual(await wall(),['d2-s','d2-l','d2-b','d1-d','d1-b','#11월','n30-l','n29-d']);
   // Same left/right lines as the title, filter and today card; three per row with 4px gaps; no sideways scrolling.
   const geo=await page.locator('#album-grid .tile').evaluateAll(t=>t.slice(0,3).map(e=>{const r=e.getBoundingClientRect();return{l:Math.round(r.left),r:Math.round(r.right),w:Math.round(r.width),top:Math.round(r.top)}}));
   const card=await page.locator('#today-card').boundingBox();
   assert.ok(Math.abs(geo[0].l-card.x)<1,'photos start on the today card line');assert.ok(Math.abs(geo[2].r-(card.x+card.width))<1,'photos end on the today card line');
   assert.ok(geo.every(g=>g.top===geo[0].top),'first three photos share one row');
   assert.ok(Math.abs(geo[0].w-(card.width-8)/3)<1.5,'three equal columns with 4px gaps: '+JSON.stringify(geo));
   assert.equal(await page.locator('#album-grid .tile').first().evaluate(e=>getComputedStyle(e).borderTopLeftRadius),'12px');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   if(out)await page.screenshot({path:path.join(out,`album-wall-${width}.png`)});
   // A meal filter shows the same wall with just that meal.
   await page.evaluate(()=>wallQA.setFilter('lunch'));
   assert.deepEqual(await wall(),['d2-l','#11월','n30-l']);assert.match(await page.locator('#album-meta').textContent(),/점심 2장/);
   await page.evaluate(()=>wallQA.setFilter('breakfast'));assert.deepEqual(await wall(),['d2-b','d1-b']);
   // Without photos this month, the wall opens with its month label.
   await page.evaluate(()=>{wallQA.state.records=wallQA.state.records.filter(r=>r.day.startsWith('2026-11'));wallQA.setFilter('all')});
   assert.deepEqual(await wall(),['#11월','n30-l','n29-d']);
   // Tapping a photo still opens it.
   await page.evaluate(()=>wallQA.renderAll());await page.locator('#album-grid .tile').first().click();await page.waitForSelector('#viewer',{state:'visible'});
   assert.deepEqual(errors,[]);reports.push({width,wall:true,monthLabels:true,filters:true});await context.close();
  }
  console.log(JSON.stringify(reports,null,2));
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
