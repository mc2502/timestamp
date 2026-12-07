// Synthetic local records only. Checks stable decorative slots, photo immutability and art failure fallback.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL||'http://127.0.0.1:5173/';
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 for(const failArt of [false,true]){
  const context=await browser.newContext({viewport:{width:402,height:874},timezoneId:'Asia/Seoul',serviceWorkers:'block'}),page=await context.newPage();
  await page.clock.setFixedTime(new Date('2026-12-07T11:00:00+09:00'));
  await page.addInitScript(()=>{Math.random=()=>0;if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');localStorage.setItem('timestamp:settings',JSON.stringify({characters:['perpeng'],stampStyle:'perpeng',charDefault:true,effects:false}));});
  await page.route('**/js/app.js?*',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:await r.text()+`\nwindow.qa={state,db,renderAll,setFilter,startEdit,shufflePose,charsReady,infoOf,exportFor,persistEdit,POSES,get ed(){return ed}};`});});
  let slowArt=false;
  if(!failArt)await page.route('**/assets/art/variants/*.png',async r=>{if(slowArt)await new Promise(resolve=>setTimeout(resolve,700));await r.continue();});
  if(failArt)await page.route('**/assets/art/variants/*.png',r=>r.abort());
  await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  await page.waitForFunction(()=>{const i=document.querySelector('#album-intro .hero-main');return i.complete&&i.naturalWidth>0});
  const hero=await page.locator('#album-intro .hero-main').getAttribute('src');assert.match(hero,failArt?/art\/perpeng-hero.png/:/variants\/perpeng-/);
  const pools=await page.evaluate(()=>({
   welcome:JSON.parse(localStorage.getItem('timestamp:variant:perpeng:welcome')).candidates,
   today:JSON.parse(localStorage.getItem('timestamp:variant:perpeng:today')).candidates,
   album:JSON.parse(localStorage.getItem('timestamp:variant:food-deck:perpeng')).deck,
   photo:qa.POSES.perpeng,
  }));
  for(const [slot,pool]of Object.entries(pools)){assert.equal(pool.length,72,slot+' includes every concept');assert.equal(new Set(pool).size,72);}

  assert.match(await page.locator('#char-picks [data-char="perpeng"] img').getAttribute('src'),/art\/perpeng-hero.png/,'settings identity retained');
  await page.evaluate(async()=>{const blob=await fetch('assets/art/fill/perpeng-noodle-v1.png').then(r=>r.blob());for(const [i,meal]of ['breakfast','lunch'].entries())await qa.db.put({id:'demo-'+i,day:'2026-12-06',meal,takenAt:+new Date(`2026-12-06T${i?'12':'08'}:00:00+09:00`),createdAt:Date.now(),blob,thumb:blob});qa.state.records=await qa.db.all();qa.renderAll();});
  await page.waitForFunction(failed=>[...document.querySelectorAll('.album-fill img')].every(i=>i.complete&&i.naturalWidth>0&&(!failed||i.src.includes('/art/fill/'))),failArt);
  const fill=await page.locator('.album-fill img').getAttribute('src');assert.match(fill,failArt?/art\/fill\/perpeng-/:/variants\/perpeng-/);
  const today=await page.locator('.today-hero').getAttribute('src');
  await page.evaluate(()=>{qa.setFilter('breakfast');qa.setFilter('all');for(let i=0;i<10;i++)qa.renderAll()});
  await page.waitForFunction(failed=>[...document.querySelectorAll('.album-fill img')].every(i=>i.complete&&i.naturalWidth>0&&(!failed||i.src.includes('/art/fill/'))),failArt);
  assert.equal(await page.locator('.album-fill img').getAttribute('src'),fill);assert.equal(await page.locator('.today-hero').getAttribute('src'),today);
  await page.evaluate(async()=>{const blob=await fetch('assets/art/fill/perpeng-noodle-v1.png').then(r=>r.blob());await qa.startEdit(new File([blob],'example.png',{type:'image/png',lastModified:Date.now()}),{camera:true});});
  await page.waitForFunction(()=>qa.ed?.ready);await page.evaluate(()=>qa.charsReady(qa.ed.pose));
  const first=await page.evaluate(()=>qa.ed.pose.perpeng);const firstSource=await page.evaluate(()=>qa.state.chars.perpeng[qa.ed.pose.perpeng].src);assert.match(firstSource,failArt?/perpeng-camera-v3/:/variants\/perpeng-/);
  slowArt=true;
  await page.evaluate(()=>qa.shufflePose());
  if(!failArt)assert.equal(await page.evaluate(()=>qa.infoOf(qa.ed).chars.perpeng.src),firstSource,'pending pose keeps displayed image');
  await page.evaluate(()=>qa.charsReady(qa.ed.pose));assert.notEqual(await page.evaluate(()=>qa.ed.pose.perpeng),first);
  const saved=await page.evaluate(async()=>{const e=qa.ed;await qa.exportFor(e,e.version);if(!await qa.persistEdit(e))throw Error('not persisted');const r=(await qa.db.all()).find(r=>r.id===e.id);return{id:r.id,hash:[...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.blob.arrayBuffer()))].join(',')}});
  await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  const after=await page.evaluate(async id=>{const r=(await qa.db.all()).find(r=>r.id===id);return[...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.blob.arrayBuffer()))].join(',')},saved.id);assert.equal(after,saved.hash,'saved photo bytes unchanged after a new random session');
  if(!failArt){await page.waitForFunction(()=>document.querySelector('.today-hero').naturalWidth===384);assert.notEqual(await page.locator('.today-hero').getAttribute('src'),today,'new session avoids previous');}
  await context.close();console.log('PASS',failArt?'missing art: original welcome/fill/camera fallback and successful save':'random slots stable, new photo changes, saved photo unchanged');
 }
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
