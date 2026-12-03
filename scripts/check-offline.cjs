const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
(async()=>{
 const {CHARACTERS,CHARACTER_IDS}=await import('../js/characters.js');
 const root=path.resolve(__dirname,'..');
 const source=await fs.readFile(path.join(root,'sw.js'),'utf8');
 const current=Number(/const VERSION = '(\d+)'/.exec(source)[1]);
 const releaseSource=await fs.readFile(path.join(root,'js/releases.js'),'utf8');
 const publicVersion=/version:\s*'([^']+)'/.exec(releaseSource)[1];
 const nextParts=publicVersion.split('.').map(Number);nextParts[2]++;
 const nextPublicVersion=nextParts.join('.');
 let version=current,slow=false,slowBody=false,artOverride=null;const requests=[];
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');requests.push(url.pathname+url.search);
  let relative=decodeURIComponent(url.pathname).slice(1)||'index.html';
  if(relative.includes('..')){res.writeHead(403).end();return}
  try{
   let body=await fs.readFile(path.join(root,artOverride&&relative===artOverride.path?artOverride.from:relative));
   const ext=path.extname(relative),text=['.js','.html','.css','.webmanifest'].includes(ext);
   if(text)body=Buffer.from(body.toString().replace(/\?v=\d+/g,`?v=${version}`).replace(/const (APP_BUILD|VERSION) = '\d+';/g,(_,n)=>`const ${n} = '${version}';`));
   // 같은 이름으로 다시 그린 그림: 다른 내용과 바뀐 지문을 내보낸다
   if(relative==='sw.js'&&artOverride)body=Buffer.from(body.toString().replace(new RegExp(`'${artOverride.path}': '[0-9a-f]+'`),`'${artOverride.path}': '${artOverride.hash}'`));
   if(relative==='js/releases.js'&&version>current)body=Buffer.from(body.toString().replace(`version: '${publicVersion}'`,`version: '${nextPublicVersion}'`));
   if(slow&&relative==='index.html'&&!url.searchParams.has('check'))await new Promise(r=>setTimeout(r,8000));
   if(slowBody && relative==='index.html'&&!url.searchParams.has('check')){res.writeHead(200,{'content-type':'text/html'});res.write(body.subarray(0,50));await new Promise(r=>setTimeout(r,8000));res.end(body.subarray(50));return}
   res.writeHead(200,{'content-type':({'.js':'text/javascript','.html':'text/html','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'})[ext]||'application/octet-stream','cache-control':'no-store'}).end(body);
  }catch{res.writeHead(404).end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=`http://127.0.0.1:${server.address().port}/`;
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const context=await browser.newContext({timezoneId:'Asia/Seoul'});const page=await context.newPage();
 const results=[];async function check(name,fn){await fn();results.push(name);console.log('PASS',name)}
 try{
  await page.goto(url);await page.waitForFunction(()=>window.__tsBooted);
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;await(await caches.open('unrelated-app')).put('/sentinel',new Response('keep'))});
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  await check('버전 확인 URL·새로고침 주소가 캐시에 쌓이지 않음',async()=>{
   await page.evaluate(async()=>{for(let i=0;i<5;i++)await fetch(`index.html?check=${Date.now()}-${i}`)});
   await page.goto(url+'?r=123');await page.waitForFunction(()=>window.__tsBooted);
   const keys=await page.evaluate(async()=>{const all=await Promise.all((await caches.keys()).map(async k=>(await(await caches.open(k)).keys()).map(r=>r.url)));return all.flat()});
   assert.equal(keys.some(x=>/[?&](check|r)=/.test(x)),false);
  });
  await check('느린 첫 화면은 저장본으로 5초 이내 시작',async()=>{
   slow=true;const begin=Date.now();await page.reload();await page.waitForFunction(()=>window.__tsBooted);
   assert.ok(Date.now()-begin<5000);slow=false;
  });
  await check('본문 전송 중 멈춰도 저장본으로 시작',async()=>{
   slowBody=true;const begin=Date.now();await page.reload();await page.waitForFunction(()=>window.__tsBooted);assert.ok(Date.now()-begin<5000);slowBody=false;
  });
  await check('느린 시작 뒤에도 오프라인 재시작',async()=>{
   await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.__tsBooted);
   assert.equal(await page.locator('#album-intro').isVisible(),true);
   const ink=await page.evaluate(async()=>{const r=await fetch('assets/art/calendar/ink-grain-v1.svg');return{ok:r.ok,type:r.headers.get('content-type'),body:await r.text()}});
   assert.equal(ink.ok,true);assert.match(ink.type,/image\/svg\+xml/);assert.match(ink.body,/<feTurbulence/);
   const completed=await page.evaluate(async paths=>Promise.all(paths.map(async src=>{
    const r=await fetch(src),image=await createImageBitmap(await r.blob());
    const result={ok:r.ok,width:image.width,height:image.height};image.close();return result;
   })),CHARACTERS.flatMap(c=>[c.calendar.smile,c.calendar.wink]));
   assert.deepEqual(completed,Array.from({length:CHARACTERS.length*2},()=>({ok:true,width:136,height:136})));
   const snacks=await page.evaluate(async()=>Promise.all(['slot/snack','meal/odung-snack','meal/perpeng-snack','meal/samgun-snack'].map(async name=>{
    const r=await fetch(`assets/art/${name}.png`),im=await createImageBitmap(await r.blob());const result={ok:r.ok,width:im.width,height:im.height};im.close();return result;
   })));
   assert.deepEqual(snacks,[168,...CHARACTER_IDS.map(()=>288)].map(size=>({ok:true,width:size,height:size})));
   const fillFiles=(await fs.readdir(path.join(root,'assets/art/fill'))).filter(name=>name.endsWith('.png'));
   assert.equal(fillFiles.length,CHARACTERS.reduce((sum,c)=>sum+c.foods.length,0));
   const fills=await page.evaluate(async names=>Promise.all(names.map(async name=>{
    const r=await fetch(`assets/art/fill/${name}`),im=await createImageBitmap(await r.blob());
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);
    const result={ok:r.ok,width:im.width,height:im.height,cornerAlpha:x.getImageData(0,0,1,1).data[3]};im.close();return result;
   })),fillFiles);
   assert.deepEqual(fills,Array.from({length:fillFiles.length},()=>({ok:true,width:360,height:360,cornerAlpha:0})));
   const birthday=await page.evaluate(async()=>Promise.all([
    ...['odung','perpeng','samgun'].flatMap(who=>[`${who}-cake-v1`,`${who}-stamp-v1`]),
    ...['breakfast','lunch','dinner','snack'].map(meal=>`slot-${meal}-v1`),
   ].map(async name=>{
    const r=await fetch(`assets/art/birthday/${name}.png`),im=await createImageBitmap(await r.blob());
    const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);
    const result={ok:r.ok,width:im.width,height:im.height,cornerAlpha:x.getImageData(0,0,1,1).data[3]};im.close();return result;
   })));
   assert.deepEqual(birthday,[...CHARACTER_IDS.flatMap(()=>[288,120]),168,168,168,168].map(size=>({ok:true,width:size,height:size,cornerAlpha:0})));
   assert.equal(await page.evaluate(async()=>(await fetch('assets/art/birthday/cake-mark-v1.svg')).ok),true);
   await context.setOffline(false);
  });
  await check('배포 전환 시 같은 그림 재다운로드 없음·다른 앱 캐시 유지',async()=>{
   requests.length=0;version=current+1;
   await page.evaluate(async()=>{await(await navigator.serviceWorker.getRegistration()).update()});
   await page.waitForFunction(v=>caches.has(`timestamp-v${v}`),version);
   await page.waitForTimeout(1500);
   assert.equal(requests.some(x=>x.startsWith('/assets/')&&!x.includes('/icons/')),false);
   assert.equal(await page.evaluate(()=>caches.has('unrelated-app')),true);
   await page.reload();await page.waitForFunction(()=>window.__tsBooted);
   assert.equal(await page.locator('#app-version').textContent(),`버전 ${nextPublicVersion}`);
  });
  await check('같은 이름으로 다시 그린 그림만 새로 받음',async()=>{
   artOverride={path:'assets/art/calendar/odung-complete-smile-v4.png',from:'assets/art/calendar/perpeng-complete-smile-v2.png',hash:'0123456789ab'};
   requests.length=0;version++;
   await page.evaluate(async()=>{await(await navigator.serviceWorker.getRegistration()).update()});
   await page.waitForFunction(v=>caches.has(`timestamp-v${v}`),version);
   await page.waitForTimeout(1500);
   const art=requests.filter(x=>x.startsWith('/assets/')&&!x.includes('/icons/'));
   assert.deepEqual(art,['/assets/art/calendar/odung-complete-smile-v4.png']);
   await page.reload();await page.waitForFunction(()=>window.__tsBooted);
   const info=await page.evaluate(async()=>{const r=await(await caches.open('timestamp-art-v1')).match('assets/art/calendar/odung-complete-smile-v4.png');return{hash:r.headers.get('x-art-hash'),size:(await r.blob()).size}});
   const want=(await fs.stat(path.join(root,artOverride.from))).size;
   assert.deepEqual(info,{hash:'0123456789ab',size:want});
   const icons=await page.evaluate(async()=>(await(await caches.open('timestamp-art-v1')).keys()).filter(r=>r.url.includes('?')).length);
   assert.equal(icons,0);
  });
  await check('느린 망에서 새 버전이 나와도 새로고침이 되풀이되지 않음',async()=>{
   let loads=0;const onNav=(f)=>{if(f===page.mainFrame())loads++};
   page.on('framenavigated',onNav);
   version++;slow=true;
   await page.reload();
   const deadline=Date.now()+40000;let ok=false;
   while(!ok&&Date.now()<deadline){
    await page.waitForTimeout(500);
    try{ok=await page.evaluate(v=>Boolean(window.__tsBooted&&[...document.scripts].some(s=>s.src.includes(`app.js?v=${v}`))),version)}catch{/* 새로 불러오는 중 */}
   }
   await page.waitForTimeout(4000); // 새 버전에서 더 새로고침하지 않는지
   slow=false;page.off('framenavigated',onNav);
   assert.ok(ok,'새 버전으로 바뀌지 않음');
   assert.ok(loads<=2,`새로고침 ${loads}번`);
  });
  await check('업데이트한 버전도 오프라인 실행',async()=>{
   await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.__tsBooted);
   assert.equal(await page.locator('#app-version').textContent(),`버전 ${nextPublicVersion}`);
   await page.locator('#open-settings').click();await page.locator('#release-notes > summary').click();
   assert.equal(await page.locator('.release-entry h3').first().textContent(),nextPublicVersion);
   const files=await page.evaluate(async()=>{const c=await caches.open('timestamp-art-v1');return(await c.keys()).length});
   assert.ok(files>40);
  });
  console.log(JSON.stringify({passed:results.length,results},null,2));
 }finally{await browser.close();server.close();server.closeAllConnections()}
})().catch(e=>{console.error(e);process.exit(1)});
