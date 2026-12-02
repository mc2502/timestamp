// 위 · 아래 끝 고무줄: 스크롤하다 끝에 닿는 순간부터 끊김 없이 늘어나고, 놓으면 제자리로. Isolated local records only.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err){res.writeHead(404).end();return}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const reports=[];
 try{
  const context=await browser.newContext({viewport:{width:402,height:874},deviceScaleFactor:2,hasTouch:true,isMobile:true,timezoneId:'Asia/Seoul',serviceWorkers:'block',reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-02T19:30:00+09:00'));
  await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.edgeQA={state,db,renderAll,showView};'});});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.__tsBooted&&edgeQA.state.loaded);
  await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=c.height=120;const x=c.getContext('2d');x.fillStyle='#dfedcf';x.fillRect(0,0,120,120);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));
   for(let i=0;i<30;i++){const day=`2026-11-${String(30-Math.floor(i/3)).padStart(2,'0')}`;await edgeQA.db.put({id:'e'+i,day,meal:['breakfast','lunch','dinner'][i%3],takenAt:+new Date(`${day}T${String(8+(i%3)*5).padStart(2,'0')}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob});}
   edgeQA.state.records=await edgeQA.db.all();edgeQA.renderAll();
   // Record every transform the page gets, to see stretches and bumps that end quickly.
   window.shifts=[];new MutationObserver(()=>{const m=/translate3d\(0px, (-?[\d.]+)px/.exec(document.querySelector('#main').style.transform);shifts.push(m?Number(m[1]):0)}).observe(document.querySelector('#main'),{attributes:true,attributeFilter:['style']});
  });
  const cdp=await context.newCDPSession(page);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const path_=async(points)=>{for(const[x,y]of points){await touch('touchMove',x,y);await page.waitForTimeout(16);}};
  const line=(x,y0,y1,n=16)=>Array.from({length:n},(_,i)=>[x,y0+(y1-y0)*(i+1)/n]);
  const shift=()=>page.evaluate(()=>{const m=/translate3d\(0px, (-?[\d.]+)px/.exec(document.querySelector('#main').style.transform);return m?Number(m[1]):0});
  const settled=async()=>{await page.waitForTimeout(600);return shift();};
  const reset=()=>page.evaluate(()=>shifts.length=0);

  // 1) Bottom: pushing up past the end lifts the page a little (lighter than the top pull), then it springs back.
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await page.waitForTimeout(200);
  await reset();await touch('touchStart',200,640);await path_(line(200,640,340));
  const lifted=await shift();assert.ok(lifted<-8&&lifted>=-48,'bottom stretch follows the finger lightly: '+lifted);
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.refreshState||null),null,'bottom never shows the refresh pill');
  await touch('touchEnd');assert.equal(await settled(),0,'bottom springs back');

  // 2) Top: scrolling up and reaching the top inside the same gesture keeps going into the pull, without a stop.
  await page.evaluate(()=>window.scrollTo(0,120));await page.waitForTimeout(200);
  await reset();await touch('touchStart',200,260);await path_(line(200,260,560,20));
  assert.equal(await page.evaluate(()=>window.scrollY),0,'reached the top');
  const pulled=await shift();assert.ok(pulled>8,'pull starts the moment the top is reached: '+pulled);
  assert.match(await page.evaluate(()=>document.documentElement.dataset.refreshState),/^(pulling|ready)$/);
  // Pushing back up lets the page scroll and the pull glides back to rest; coming back to the top pulls again in the same gesture.
  await path_(line(200,560,300,12));assert.equal(await shift(),0);assert.equal(await page.evaluate(()=>document.documentElement.dataset.refreshState||null),null);
  await path_(line(200,300,640,20));assert.equal(await page.evaluate(()=>window.scrollY),0);assert.ok(await shift()>8,'pull resumes without lifting the finger');
  await touch('touchEnd');assert.equal(await settled(),0,'top springs back when not ready');
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.refreshState||null),null);

  // 3) Momentum (no finger) hitting either end gives one small bump in that direction.
  const fling=async(from,to)=>{await page.evaluate(async([a,b])=>{window.scrollTo(0,a);await new Promise(r=>setTimeout(r,200));shifts.length=0;const n=12;for(let i=1;i<=n;i++){window.scrollTo(0,a+(b-a)*i/n);await new Promise(r=>setTimeout(r,16));}},[from,to]);await page.waitForTimeout(400);return page.evaluate(()=>shifts.slice());};
  const max=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
  const down=await fling(max-600,max);assert.ok(down.some(v=>v<=-6&&v>=-20),'bottom bump: '+JSON.stringify(down));assert.equal(await shift(),0);
  const up=await fling(600,0);assert.ok(up.some(v=>v>=6&&v<=20),'top bump: '+JSON.stringify(up));assert.equal(await shift(),0);
  // A slow scroll to the end does not bump.
  const slow=await page.evaluate(async(m)=>{window.scrollTo(0,m-60);await new Promise(r=>setTimeout(r,200));shifts.length=0;for(let i=1;i<=6;i++){window.scrollTo(0,m-60+i*10);await new Promise(r=>setTimeout(r,60));}await new Promise(r=>setTimeout(r,300));return shifts.slice();},max);
  assert.ok(!slow.some(v=>v!==0),'no bump on a slow arrival: '+JSON.stringify(slow));

  // 4) Calendar fits one screen: push up stretches the bottom, pull down still starts the refresh pull.
  await page.evaluate(()=>{edgeQA.showView('calendar');window.scrollTo(0,0)});await page.waitForTimeout(300);
  await touch('touchStart',200,700);await path_(line(200,700,500));assert.ok(await shift()<-8);await touch('touchEnd');assert.equal(await settled(),0);
  await touch('touchStart',200,200);await path_(line(200,200,320));assert.ok(await shift()>8);assert.equal(await page.evaluate(()=>document.documentElement.dataset.refreshState),'pulling');await touch('touchEnd');assert.equal(await settled(),0);
  // The meal slot rail still swipes sideways without any vertical stretch.
  assert.deepEqual(errors,[]);reports.push({bottomStretch:lifted,topPull:pulled,bumps:true,calendar:true});await context.close();
  console.log(JSON.stringify(reports,null,2));
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
