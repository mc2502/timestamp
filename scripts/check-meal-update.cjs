// Real HTTP + service worker lifecycle; only synthetic photos and a local fake relay.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const failRead=process.argv.includes('--fail-read');
(async()=>{
 const root=path.resolve(__dirname,'..'),source=await fs.readFile(path.join(root,'sw.js'),'utf8'),initial=Number(/const VERSION = '(\d+)'/.exec(source)[1]);
 let version=initial,hold=true,started=0,finished=0,aborted=0;const releases=[];
 const relay=http.createServer(async(req,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.setHeader('Content-Type','application/json');
  if(req.method==='OPTIONS')return res.end();
  if(req.url==='/v1/account')return res.end(JSON.stringify({id:'fixture',displayName:'테스트'}));
  if(req.url.startsWith('/v1/inspect?')){
   const day=new URL(req.url,'http://localhost').searchParams.get('day');started++;res.on('close',()=>{if(!res.writableEnded)aborted++});
   if(hold)await new Promise(r=>releases.push(r));finished++;
   if(failRead)return res.writeHead(502).end(JSON.stringify({error:'PROVIDER_UNAVAILABLE'}));
   return res.end(JSON.stringify({accountId:'fixture',day,completed:false,conflicts:[],requestId:null,items:['breakfast','lunch','dinner'].map(meal=>({meal,state:'empty'}))}));
  }
  res.writeHead(404).end();
 });
 await new Promise(r=>relay.listen(0,'127.0.0.1',r));const relayURL='http://127.0.0.1:'+relay.address().port;
 const server=http.createServer(async(req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(name.includes('..'))return res.writeHead(403).end();
  try{
   let body=await fs.readFile(path.join(root,name));const ext=path.extname(name);
   if(['.html','.js','.css','.webmanifest'].includes(ext))body=Buffer.from(body.toString().replace(/\?v=\d+/g,`?v=${version}`).replace(/const (APP_BUILD|VERSION) = '\d+';/g,(_,n)=>`const ${n} = '${version}';`).replace('https://timestamp-psfit-relay.mungcats25.workers.dev',relayURL).replace('function reload() {', 'function reload() { console.log("TEST_RELOAD_ATTEMPT");'));
   res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[ext]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
  }catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Seoul'});await page.clock.setFixedTime(new Date('2026-12-01T14:00:00+09:00'));
  await page.goto(url);await page.waitForFunction(()=>window.__tsBooted&&navigator.serviceWorker.controller);await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.evaluate(async v=>{
   const db=await import('./js/db.js?v='+v),canvas=document.createElement('canvas');canvas.width=canvas.height=16;
   const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg'));
   for(const [i,meal]of ['breakfast','lunch','dinner'].entries())await db.put({id:'fixture-'+i,meal,day:'2026-12-01',takenAt:Date.now()+i,createdAt:Date.now(),blob,thumb:blob});
   localStorage.setItem('timestamp-meal-connection',JSON.stringify({token:'a'.repeat(43),account:{id:'fixture',displayName:'테스트'}}));
  },initial);
  await page.reload();await page.waitForFunction(()=>window.__tsBooted);
  for(let i=0;i<100&&!started;i++)await new Promise(r=>setTimeout(r,20));assert.equal(started,1);
  let navigations=0,attempts=0;page.on('framenavigated',f=>{if(f===page.mainFrame())navigations++});page.on('console',m=>{if(m.text()==='TEST_RELOAD_ATTEMPT')attempts++});
  version=initial+1;
  await page.waitForFunction(v=>caches.has('timestamp-v'+v),version);
  // A new cache exists before installation/activation finishes. Wait for the
  // application's actual reload attempt rather than assuming installation speed.
  for(let i=0;i<400&&!attempts;i++)await new Promise(r=>setTimeout(r,50));assert(attempts>0,'the version update must actually attempt to reload');
  await page.waitForTimeout(500);
  assert.equal(aborted,0,'automatic version update interrupted an in-flight PS.Fit inspection');
  assert.equal(navigations,0,'the page reloaded before inspection finished');
  assert.match(await page.locator('script[type="module"]').getAttribute('src'),new RegExp('v='+initial+'$'));
  // Holding a read must not freeze unrelated app controls.
  await page.locator('#open-settings').click();assert(await page.locator('#settings').isVisible());await page.locator('#settings [data-close]').click();
  const chooser=page.waitForEvent('filechooser');await page.locator('#add').click();
  assert.equal(await(await chooser).element().getAttribute('id'),'input-camera');
  await page.locator('#input-camera').dispatchEvent('cancel');
  hold=false;releases.splice(0).forEach(r=>r());
  await page.waitForFunction(v=>window.__tsBooted&&document.querySelector('script[type="module"]').src.endsWith('v='+v),version);
  assert.equal(aborted,0);assert.equal(navigations,1);assert(finished>=1);
  console.log(`PASS automatic update waits for the ${failRead?'failed':'successful'} PS.Fit read, keeps settings/camera usable, then reloads once without cancelling the request`);
 }finally{hold=false;releases.splice(0).forEach(r=>r());await browser.close();server.close();server.closeAllConnections();relay.close();relay.closeAllConnections()}
})().catch(e=>{console.error(e);process.exitCode=1});
