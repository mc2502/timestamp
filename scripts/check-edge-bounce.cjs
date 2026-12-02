// 스크롤 탄성은 아이폰 기본 그대로, 당겨서 새로고침은 손가락 거리만 지켜본다 (PT Note와 같은 방식).
// Isolated local records only. Home-screen mode is simulated with navigator.standalone.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.join(root,p==='/'?'index.html':p);fs.readFile(file,(err,b)=>{if(err){res.writeHead(404).end();return}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');res.end(b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const report={};
 try{
  const open=async(standalone)=>{
   const context=await browser.newContext({viewport:{width:402,height:874},deviceScaleFactor:2,hasTouch:true,isMobile:true,timezoneId:'Asia/Seoul',serviceWorkers:'block',reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   if(standalone)await context.addInitScript(()=>Object.defineProperty(Navigator.prototype,'standalone',{get:()=>true,configurable:true}));
   await page.clock.setFixedTime(new Date('2026-12-02T19:30:00+09:00'));
   await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.edgeQA={state,db,renderAll,showView};'});});
   await page.goto(`http://127.0.0.1:${server.address().port}/`);await page.waitForFunction(()=>window.__tsBooted&&edgeQA.state.loaded);
   await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=c.height=120;const x=c.getContext('2d');x.fillStyle='#dfedcf';x.fillRect(0,0,120,120);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));
    for(let i=0;i<30;i++){const day=`2026-11-${String(30-Math.floor(i/3)).padStart(2,'0')}`;await edgeQA.db.put({id:'e'+i,day,meal:['breakfast','lunch','dinner'][i%3],takenAt:+new Date(`${day}T${String(8+(i%3)*5).padStart(2,'0')}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob});}
    edgeQA.state.records=await edgeQA.db.all();edgeQA.renderAll();
    // The app must never move the page itself: record any transform put on #main.
    window.moved=[];new MutationObserver(()=>{const t=document.querySelector('#main').style.transform;if(t)moved.push(t)}).observe(document.querySelector('#main'),{attributes:true,attributeFilter:['style']});
   });
   const cdp=await context.newCDPSession(page);
   const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
   const drag=async(x0,y0,x1,y1,{end=true,n=12}={})=>{await touch('touchStart',x0,y0);for(let i=1;i<=n;i++){await touch('touchMove',x0+(x1-x0)*i/n,y0+(y1-y0)*i/n);await page.waitForTimeout(16);}if(end)await touch('touchEnd');};
   const ui=()=>page.evaluate(()=>({state:document.documentElement.dataset.refreshState||null,hidden:document.querySelector('#pull').hidden,opacity:Number(getComputedStyle(document.querySelector('#pull')).opacity)}));
   return{context,page,errors,drag,touch,ui};
  };

  const app=await open(true);const{page,drag,touch,ui}=app;
  // 1) iOS's own bounce is back at both ends (PT Note): nothing turns overscroll off.
  assert.deepEqual(await page.evaluate(()=>[getComputedStyle(document.documentElement).overscrollBehaviorY,getComputedStyle(document.body).overscrollBehaviorY]),['auto','auto']);
  // 2) At the top, pulling down shows the pill by distance only; the page is never moved by the app.
  await page.evaluate(()=>window.scrollTo(0,0));
  await drag(200,200,200,270,{end:false});
  let u=await ui();assert.equal(u.state,'pulling');assert.equal(u.hidden,false);assert.ok(u.opacity>0.5,'pill fades in with the pull: '+JSON.stringify(u));
  await touch('touchEnd');await page.waitForTimeout(400);
  u=await ui();assert.equal(u.state,null);assert.equal(u.hidden,true,'a short pull lets go quietly');
  // 3) Not at the top, sideways, or from the screen edge: no pull.
  await page.evaluate(()=>window.scrollTo(0,300));await page.waitForTimeout(100);await drag(200,200,200,330);assert.equal((await ui()).state,null);
  await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(100);
  await drag(120,300,320,330);assert.equal((await ui()).state,null,'a sideways drag is not a pull');
  await drag(10,200,10,360);assert.equal((await ui()).state,null,'the screen-edge back swipe is left alone');
  // 4) Bottom: just native scrolling, no stretch from the app.
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await page.waitForTimeout(100);
  await drag(200,640,200,340);assert.equal((await ui()).state,null);
  assert.deepEqual(await page.evaluate(()=>moved),[],'the app never transforms the page');
  assert.deepEqual(app.errors,[]);

  // 5) In Safari (not the home-screen app) Safari's own pull-to-refresh is used, so ours stays off.
  const web=await open(false);await web.page.evaluate(()=>window.scrollTo(0,0));
  await web.drag(200,200,200,280,{end:false});assert.equal((await web.ui()).state,null);await web.touch('touchEnd');await web.context.close();

  // 6) Pulling past the line and letting go refreshes (the page reloads).
  await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(100);
  await drag(200,180,200,330,{end:false});assert.equal((await ui()).state,'ready');
  const reloaded=page.waitForEvent('framenavigated',{timeout:8000});await touch('touchEnd');
  await reloaded;report.reload=true;
  await app.context.close();
  report.nativeBounce=true;report.pullObserveOnly=true;
  console.log(JSON.stringify(report,null,2));
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
