// 앨범 사진: 날짜로 묶지 않고 최신부터 세 칸씩, 앱의 왼쪽 · 오른쪽 선 안에. Isolated local records and synthetic photographs only.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SCREENSHOT_DIR,renderOnly=process.env.RENDER_ONLY==='1';
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err){res.writeHead(404).end();return}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const engine=process.env.ENGINE||'chrome';
 const browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{executablePath:process.env.WEBKIT_EXECUTABLE,headless:true}:{channel:'chrome',headless:true});
 const reports=[];if(out)fs.mkdirSync(out,{recursive:true});
 try{
  for(const width of[402,320]){
   const context=await browser.newContext({viewport:{width,height:874},deviceScaleFactor:2,hasTouch:true,isMobile:true,timezoneId:'Asia/Seoul',serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.clock.setFixedTime(new Date('2026-12-02T19:30:00+09:00'));
   // Some local WebKit runtimes cannot persist IndexedDB Blobs. Explicit render-only
   // mode checks layout and interactions with isolated memory data, not persistence.
   if(renderOnly)await page.route('**/js/db.js?*',r=>r.fulfill({contentType:'text/javascript',body:`const rows=new Map();export const all=async()=>[...rows.values()];export const put=async r=>{rows.set(r.id,r)};export const remove=async id=>{rows.delete(id)};export const merge=async()=>{throw new Error('Not used in render-only mode')};`}));
   await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.wallQA={state,db,renderAll,setFilter};'});});
   await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.__tsBooted&&wallQA.state.loaded);
   await page.evaluate(async()=>{
    const rows=[['d2-b','2026-12-02','breakfast',8],['d2-l','2026-12-02','lunch',12],['d2-s','2026-12-02','snack',15],['d1-b','2026-12-01','breakfast',8],['d1-d','2026-12-01','dinner',18],['n30-l','2026-11-30','lunch',12],['n29-d','2026-11-29','dinner',18],['n28-b','2026-11-28','breakfast',8],['n27-d','2026-11-27','dinner',18],['o2-l','2026-10-02','lunch',12],['o1-d','2026-10-01','dinner',18],['old-l','2025-12-01','lunch',12]];
    for(const[i,[id,day,meal,h]]of rows.entries()){
     const c=document.createElement('canvas');c.width=c.height=360;const x=c.getContext('2d');
     x.fillStyle=['#e8d8bd','#d5e3cf','#ead8cf','#d9e5eb'][i%4];x.fillRect(0,0,360,360);
     x.fillStyle='#fdfbf5';x.beginPath();x.arc(180,180,132,0,Math.PI*2);x.fill();
     for(const[cx,cy,r,color]of[[149,173,58,'#e7ad64'],[226,154,40,'#8ea770'],[211,220,34,'#d78972']]){x.fillStyle=color;x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.fill()}
     const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));
     await wallQA.db.put({id,day,meal,takenAt:+new Date(`${day}T${String(h).padStart(2,'0')}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob});
    }
    wallQA.state.records=await wallQA.db.all();wallQA.state.filter='all';wallQA.renderAll();
   });
   const groups=()=>page.locator('#album-grid .wall').evaluate(w=>{
    const result=[];for(const e of w.children){
     if(e.matches('.wall-month'))result.push({name:e.querySelector('.month-name').textContent,count:Number(e.querySelector('b').textContent),label:e.getAttribute('aria-label'),caption:e.querySelector('.month-season').textContent,photos:[],fills:[]});
     else if(e.matches('.tile'))result.at(-1).photos.push(e.dataset.id);
     else if(e.matches('.album-fill'))result.at(-1).fills.push(e.querySelector('img').getAttribute('src'));
    }return result;
   });
   assert.equal(await page.locator('#album-grid .wall').count(),1);assert.equal(await page.locator('.grid-day').count(),0);
   let original=await groups();
   assert.deepEqual(original.map(g=>[g.name,g.count,g.fills.length]),[['12월',5,1],['11월',4,2],['10월',2,1],['2025년 12월',1,2]]);
   assert.deepEqual(original[0].photos,['d2-s','d2-l','d2-b','d1-d','d1-b']);
   for(const g of original){assert.equal(g.count,g.photos.length);assert.equal(g.label,`${g.name}, 사진 ${g.count}장`);assert.ok(g.caption);assert.equal(new Set(g.fills).size,g.fills.length)}
   const firstFamily=await page.evaluate(()=>wallQA.state.family);
   assert(original.every(g=>g.fills.every(src=>src.includes(`/${firstFamily}-`))),'all months use the current mascot');
   // Same left/right lines as the title, filter and today card; three per row with 4px gaps; no sideways scrolling.
   const geo=await page.locator('#album-grid .tile').evaluateAll(t=>t.slice(0,3).map(e=>{const r=e.getBoundingClientRect();return{l:Math.round(r.left),r:Math.round(r.right),w:Math.round(r.width),top:Math.round(r.top)}}));
   const card=await page.locator('#today-card').boundingBox();
   assert.ok(Math.abs(geo[0].l-card.x)<1,'photos start on the today card line');assert.ok(Math.abs(geo[2].r-(card.x+card.width))<1,'photos end on the today card line');
   assert.ok(geo.every(g=>g.top===geo[0].top),'first three photos share one row');
   assert.ok(Math.abs(geo[0].w-(card.width-8)/3)<1.5,'three equal columns with 4px gaps: '+JSON.stringify(geo));
   assert.equal(await page.locator('#album-grid .tile').first().evaluate(e=>getComputedStyle(e).borderTopLeftRadius),'12px');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   // Long year labels stay on one line; only the seasonal text can truncate.
   const headers=await page.locator('.wall-month').evaluateAll(nodes=>nodes.map(e=>{
    const n=e.querySelector('.month-name'),s=e.querySelector('.month-season'),c=e.querySelector('.month-count');
    return{height:e.getBoundingClientRect().height,nameWidth:n.clientWidth,nameScroll:n.scrollWidth,countWidth:c.clientWidth,countScroll:c.scrollWidth,weight:+getComputedStyle(n).fontWeight,seasonWeight:+getComputedStyle(s).fontWeight,ellipsis:getComputedStyle(s).textOverflow};
   }));
   for(const h of headers){assert.equal(h.nameWidth,h.nameScroll);assert.equal(h.countWidth,h.countScroll);assert.ok(h.weight>h.seasonWeight);assert.equal(h.ellipsis,'ellipsis')}
   const decorations=await page.locator('.album-fill').evaluateAll(nodes=>nodes.map(e=>({tag:e.tagName,hidden:e.getAttribute('aria-hidden'),tab:e.tabIndex,interactive:!!e.querySelector('button,a,[tabindex]'),id:e.dataset.id,transform:getComputedStyle(e).transform})));
   for(const d of decorations)assert.deepEqual(d,{tag:'DIV',hidden:'true',tab:-1,interactive:false,id:undefined,transform:'none'});
   await page.locator('.album-fill').first().click();assert.equal(await page.locator('#viewer').isVisible(),false);
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
   await page.locator('.album-fill img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
   assert.equal(await page.locator('.album-fill img').evaluateAll(imgs=>imgs.every(img=>img.naturalWidth===384&&img.naturalHeight===384)),true);
   if(out){
    await page.screenshot({path:path.join(out,`album-wall-${width}.png`)});
    await page.locator('.wall-month').nth(1).evaluate(e=>scrollTo({top:scrollY+e.getBoundingClientRect().top-110,behavior:'instant'}));
    await page.screenshot({path:path.join(out,`album-wall-two-slots-${width}.png`)});await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
   }
   // Redraws keep the pictures; a refresh follows the app's mascot switch and draws a new set.
   await page.evaluate(()=>wallQA.renderAll());assert.deepEqual(await groups(),original);
   if(!renderOnly){
    await page.reload();await page.waitForFunction(()=>window.__tsBooted&&wallQA.state.loaded);
    const after=await groups(),family=await page.evaluate(()=>wallQA.state.family);
    assert.notEqual(family,firstFamily);assert(after.every(g=>g.fills.every(src=>src.includes(`/${family}-`))));
    assert.deepEqual(after.map(g=>({...g,fills:[]})),original.map(g=>({...g,fills:[]})));
    assert.notDeepEqual(after.map(g=>g.fills),original.map(g=>g.fills));original=after;
    if(out){await page.locator('.album-fill img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));await page.screenshot({path:path.join(out,`album-after-refresh-${width}.png`)})}
   }
   // A meal filter shows the same wall with just that meal.
   await page.evaluate(()=>wallQA.setFilter('lunch'));
   assert.deepEqual((await groups()).map(g=>[g.count,g.fills.length]),[[1,2],[1,2],[1,2],[1,2]]);assert.match(await page.locator('#album-meta').textContent(),/점심 4장/);
   await page.evaluate(()=>wallQA.setFilter('breakfast'));assert.deepEqual((await groups()).map(g=>g.photos),[['d2-b','d1-b'],['n28-b']]);
   // Real local DB mutations: 5 -> 6 -> 5 -> 4 photos change only the empty cell count.
   await page.evaluate(async()=>{await wallQA.db.put({...wallQA.state.records.find(r=>r.id==='d2-b'),id:'added',meal:'snack',takenAt:+new Date('2026-12-02T16:00:00+09:00')});wallQA.state.records=await wallQA.db.all();wallQA.setFilter('all')});
   assert.equal((await groups())[0].fills.length,0);
   await page.evaluate(async()=>{await wallQA.db.remove('added');wallQA.state.records=await wallQA.db.all();wallQA.renderAll()});assert.deepEqual(await groups(),original);
   await page.evaluate(async()=>{await wallQA.db.remove('d2-s');wallQA.state.records=await wallQA.db.all();wallQA.renderAll()});
   assert.equal((await groups())[0].fills.length,2);assert.equal((await groups())[0].fills[0],original[0].fills[0]);
   await page.evaluate(()=>wallQA.setFilter('snack'));assert.equal(await page.locator('.album-fill,.wall-month').count(),0);assert.equal(await page.locator('#filter-empty').isVisible(),true);
   await page.evaluate(()=>{wallQA.state.records=[];wallQA.setFilter('all')});assert.equal(await page.locator('.album-fill,.wall-month').count(),0);assert.equal(await page.locator('#album-intro').isVisible(),true);
   await page.evaluate(async()=>{wallQA.state.records=await wallQA.db.all();wallQA.renderAll()});
   // Tapping a photo still opens it.
   await page.locator('#album-grid .tile').first().click();await page.waitForSelector('#viewer',{state:'visible'});
   assert.deepEqual(errors,[]);reports.push({engine,width,wall:true,monthLabels:true,filters:true,fillers:true,changesOnRefresh:!renderOnly,storage:renderOnly?'not tested (memory fixtures)':'IndexedDB',addRemove:true,empty:true});await context.close();
  }
  console.log(JSON.stringify(reports,null,2));
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
