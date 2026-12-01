// 흰 막대 끌기: 앨범 끼니 거르기와 아래 앨범 ↔ 달력 탭. Isolated local records and synthetic photographs only.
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
   await page.clock.setFixedTime(new Date('2026-12-01T16:00:00+09:00'));
   await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.dragQA={state,db,renderAll};'});});
   await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.__tsBooted&&dragQA.state.loaded);
   await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=c.height=120;const x=c.getContext('2d');x.fillStyle='#dfedcf';x.fillRect(0,0,120,120);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));
    for(const[i,meal]of['breakfast','lunch','dinner','snack'].entries())await dragQA.db.put({id:'p-'+meal,day:'2026-12-01',meal,takenAt:+new Date(`2026-12-01T${String(8+i*2).padStart(2,'0')}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob});
    dragQA.state.records=await dragQA.db.all();dragQA.state.filter='all';dragQA.renderAll();
   });
   const cdp=await context.newCDPSession(page);
   const centre=async sel=>{const b=await page.locator(sel).boundingBox();return{x:b.x+b.width/2,y:b.y+b.height/2}};
   // Drag from one point to another in small steps; `mid` runs while the finger is still down.
   const drag=async(from,to,mid)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
    for(let n=1;n<=10;n++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*n/10,y:from.y+(to.y-from.y)*n/10}]});await page.waitForTimeout(16);if(n===5&&mid)await mid();}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(120);
   };
   const pressed=()=>page.locator('#filters [aria-pressed="true"]').getAttribute('data-filter');

   // 1) Album filter: the white pill follows the finger and lands on the nearest meal.
   assert.equal(await pressed(),'all');
   const all=await centre('[data-filter="all"]'),lunch=await centre('[data-filter="lunch"]'),snack=await centre('[data-filter="snack"]');
   await drag(all,{x:lunch.x,y:lunch.y+3},async()=>{
    const during=await page.locator('#filters').evaluate(f=>({dragging:f.classList.contains('is-dragging'),i:Number(f.style.getPropertyValue('--i')),near:f.querySelector('.is-near')?.dataset.filter}));
    assert.equal(during.dragging,true);assert.ok(during.i>0.5&&during.i<1.5,'pill follows the finger: '+JSON.stringify(during));assert.equal(during.near,'breakfast');
    if(out&&width===402)await page.screenshot({path:path.join(out,`filter-dragging-${width}.png`),clip:{x:0,y:0,width,height:160}});
   });
   assert.equal(await pressed(),'lunch');assert.equal(await page.evaluate(()=>dragQA.state.filter),'lunch');
   assert.equal(await page.locator('#filters').evaluate(f=>f.style.getPropertyValue('--i')),'2');
   assert.equal(await page.locator('#filters.is-dragging').count(),0);
   assert.match(await page.locator('#album-meta').textContent(),/점심 1장/);
   // Dragging past the end clamps to the last stop; a slight downward wobble never starts pull-to-refresh.
   await drag(lunch,{x:snack.x+60,y:snack.y+20});
   assert.equal(await pressed(),'snack');assert.equal(await page.evaluate(()=>document.documentElement.dataset.refreshState||null),null);
   // A plain tap still chooses that meal.
   await page.locator('[data-filter="breakfast"]').tap();assert.equal(await pressed(),'breakfast');
   // A short drag that stays nearest to the start keeps the meal.
   const bf=await centre('[data-filter="breakfast"]');await drag(bf,{x:bf.x+14,y:bf.y});assert.equal(await pressed(),'breakfast');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);

   // 2) Bottom tabs: drag the lens from album to calendar and back; the camera button is left alone.
   const album=await centre('.tab[data-view="album"]'),calendar=await centre('.tab[data-view="calendar"]');
   await drag(album,calendar,async()=>{
    const during=await page.locator('.tabs-in').evaluate(b=>({dragging:b.classList.contains('is-dragging'),t:Number(b.style.getPropertyValue('--t'))}));
    assert.equal(during.dragging,true);assert.ok(during.t>0.3&&during.t<0.7,'lens follows the finger: '+JSON.stringify(during));
    if(out&&width===402)await page.screenshot({path:path.join(out,`tabs-dragging-${width}.png`),clip:{x:0,y:740,width,height:134}});
   });
   assert.equal(await page.evaluate(()=>dragQA.state.view),'calendar');assert.equal(await page.locator('#view-calendar').isVisible(),true);
   assert.equal(await page.locator('.tab.on').getAttribute('data-view'),'calendar');
   await drag(calendar,{x:album.x-30,y:album.y});
   assert.equal(await page.evaluate(()=>dragQA.state.view),'album');assert.equal(await page.locator('#view-album').isVisible(),true);
   // Letting go before the middle snaps back to the tab it started on.
   await drag(album,{x:album.x+(calendar.x-album.x)*0.3,y:album.y});assert.equal(await page.evaluate(()=>dragQA.state.view),'album');
   // Plain taps still switch tabs.
   await page.locator('.tab[data-view="calendar"]').tap();assert.equal(await page.evaluate(()=>dragQA.state.view),'calendar');
   await page.locator('.tab[data-view="album"]').tap();assert.equal(await page.evaluate(()=>dragQA.state.view),'album');
   // Sliding a finger that starts on the camera button does not move the lens.
   const add=await centre('#add');await drag(add,calendar);assert.equal(await page.locator('.tabs-in.is-dragging').count(),0);assert.equal(await page.evaluate(()=>dragQA.state.view),'album');
   assert.deepEqual(errors,[]);reports.push({width,filterDrag:true,tabDrag:true,tapsKept:true});await context.close();
  }
  console.log(JSON.stringify(reports,null,2));
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
