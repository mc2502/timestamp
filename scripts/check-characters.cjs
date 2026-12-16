// 설정 › 캐릭터: 고른 친구만 앱 곳곳(첫 화면 · 달력 도장 · 스탬프 고르기)에 나오고, 여럿이면 돌아가며 나오는지 본다.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.TEST_URL || 'http://127.0.0.1:5173/';
const out=process.env.SCREENSHOT_DIR;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 if(out)fs.mkdirSync(out,{recursive:true});
 for(const width of [320,402]){
  const context=await browser.newContext({viewport:{width,height:874},timezoneId:'Asia/Seoul',deviceScaleFactor:2,serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-11-26T16:10:00+09:00'));
  // 퍼펭이만 고른 사람, 지난번엔 오둥이가 나왔고 마지막 스탬프도 오둥이
  await page.addInitScript(()=>{
   if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','1');
   localStorage.setItem('timestamp:settings',JSON.stringify({characters:['perpeng'],stampStyle:'odung',charDefault:true}));
   localStorage.setItem('timestamp:family','odung');
  });
  await page.route('**/js/app.js?*',async route=>{
   const response=await route.fetch();await route.fulfill({response,body:await response.text()+`\nwindow.qa={state,settings,startEdit,renderAll,stampStyleNow,get ed(){return ed}};`});
  });
  await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  assert.equal(await page.evaluate(()=>qa.state.family),'perpeng','한 명만 골랐으면 그 친구');
  assert.match(await page.locator('.hero-main').first().getAttribute('src'),/variants\/perpeng-/);
  for(let i=0;i<2;i++){await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);assert.equal(await page.evaluate(()=>qa.state.family),'perpeng','다시 열어도 그 친구');}

  // 완료한 날 도장도 고른 친구만
  await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=c.height=64;const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));
   qa.state.records=['2026-11-20','2026-11-21','2026-11-22','2026-11-23'].flatMap(day=>['breakfast','lunch','dinner'].map((meal,i)=>({id:`${day}-${meal}`,day,meal,takenAt:+new Date(`${day}T${['08','12','18'][i]}:00:00+09:00`),blob,thumb:blob})));
   qa.renderAll();
  });
  const seals=()=>page.locator('.day-seal').evaluateAll(els=>[...new Set(els.map(e=>e.className.match(/is-(\w+)/)[1]))]);
  assert.deepEqual(await seals(),['perpeng']);

  // 스탬프 고르기: 고른 친구 칸만, 예전에 쓴 오둥이 대신 퍼펭이로 시작
  await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=c.height=800;c.getContext('2d').fillRect(0,0,800,800);
   const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));
   await qa.startEdit(new File([blob],'t.jpg',{type:'image/jpeg',lastModified:Date.now()}),{camera:true});
  });
  const tiles=await page.locator('#st-tiles .st-tile, .st-tile').evaluateAll(els=>els.map(e=>e.dataset.style));
  assert.ok(tiles.includes('perpeng')&&!tiles.includes('odung'),`tiles: ${tiles}`);
  assert.equal(await page.evaluate(()=>qa.ed.style),'perpeng');
  await page.evaluate(()=>document.querySelector('#ed-close').click());
  await page.waitForFunction(()=>document.querySelector('#editor').hidden);

  // 설정에서 고르기
  await page.locator('#open-settings').click();
  await page.locator('#char-picks').waitFor();
  assert.equal(await page.locator('#char-picks [data-char]').count(),3);
  assert.equal(await page.locator('#char-picks .is-soon').count(),0,'삼군이가 세 번째 자리에 나온다');
  assert.equal(await page.locator('#chars-note').textContent(),'퍼펭이만 나와요');
  const box=await page.evaluate(()=>{const g=document.querySelector('.set-chars').getBoundingClientRect();return[...document.querySelectorAll('.char-pick')].every(c=>{const r=c.getBoundingClientRect();return r.left>=g.left&&r.right<=g.right&&r.width>=72&&c.scrollWidth<=c.clientWidth})&&document.documentElement.scrollWidth<=innerWidth});
  assert.ok(box,'캐릭터 칸이 설정 상자 안에 들어간다');
  if(out)await page.screenshot({path:path.join(out,`characters-one-${width}.png`)});
  // 하나뿐인 친구는 뺄 수 없다
  await page.locator('[data-char="perpeng"]').click();
  assert.equal(await page.locator('[data-char="perpeng"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#chars-note').textContent(),'한 친구는 꼭 골라 주세요');
  // 오둥이를 더하면 둘이 번갈아
  await page.locator('[data-char="odung"]').click();
  assert.equal(await page.locator('#chars-note').textContent(),'오둥이와 퍼펭이가 번갈아 나와요');
  assert.deepEqual(await page.evaluate(()=>qa.settings.characters),['odung','perpeng']);
  assert.equal(await page.evaluate(()=>qa.state.family),'perpeng','지금 친구는 그대로');
  assert.equal(await page.locator('#pull').getAttribute('data-family'),'odung','다음엔 오둥이');
  if(out)await page.screenshot({path:path.join(out,`characters-two-${width}.png`)});
  // 지금 나온 퍼펭이를 빼면 바로 오둥이로
  await page.locator('[data-char="perpeng"]').click();
  assert.equal(await page.evaluate(()=>qa.state.family),'odung');
  assert.match(await page.locator('.hero-main').first().getAttribute('src'),/variants\/odung-/);
  assert.deepEqual(await seals(),['odung']);
  assert.equal(await page.locator('#chars-note').textContent(),'오둥이만 나와요');
  // 다시 둘: 열 때마다 번갈아
  await page.locator('[data-char="perpeng"]').click();
  const seen=[];
  for(let i=0;i<4;i++){await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);seen.push(await page.evaluate(()=>qa.state.family));}
  assert.deepEqual(seen,['perpeng','odung','perpeng','odung']);
  // 세 친구를 켜도 기존 순서를 이어간다.
  await page.locator('#open-settings').click();
  await page.locator('[data-char="samgun"]').click();
  assert.equal(await page.locator('#chars-note').textContent(),'오둥이, 퍼펭이, 삼군이가 번갈아 나와요');
  const three=[];
  for(let i=0;i<6;i++){await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);three.push(await page.evaluate(()=>qa.state.family));}
  assert.deepEqual(three,['perpeng','samgun','odung','perpeng','samgun','odung']);
  // 스탬프 화면은 열 때마다 고른 친구 중 무작위. 글자 스탬프를 골랐으면 그대로.
  const picks=await page.evaluate(()=>{qa.settings.stampStyle='odung';return Array.from({length:60},()=>qa.stampStyleNow());});
  assert.deepEqual([...new Set(picks)].sort(),['odung','perpeng','samgun'],`stamp picks: ${[...new Set(picks)]}`);
  assert.ok(picks[0]!=='odung'&&picks.every((p,i)=>i===0||p!==picks[i-1]),`연달아 같은 친구가 나오지 않는다: ${picks.join(',')}`);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('timestamp:settings')).stampStyle),picks.at(-1),'다시 열어도 바로 전 친구를 기억한다');
  assert.deepEqual(await page.evaluate(()=>{qa.settings.stampStyle='basic';const out=[...new Set(Array.from({length:20},()=>qa.stampStyleNow()))];qa.settings.stampStyle='odung';return out;}),['basic']);
  // 삼군이만 선택해도 얼굴·알림·다음 새로고침·사진 스탬프가 모두 따라간다.
  await page.locator('#open-settings').click();
  await page.locator('[data-char="odung"]').click();
  await page.locator('[data-char="perpeng"]').click();
  assert.equal(await page.locator('#chars-note').textContent(),'삼군이만 나와요');
  assert.equal(await page.evaluate(()=>qa.state.family),'samgun');
  assert.match(await page.locator('.hero-main').first().getAttribute('src'),/variants\/samgun-/);
  assert.equal(await page.locator('#pull').getAttribute('data-family'),'samgun');
  if(out)await page.screenshot({path:path.join(out,`characters-samgun-${width}.png`)});
  await page.reload();await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
  assert.equal(await page.evaluate(()=>qa.state.family),'samgun');
  await page.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=c.height=800;c.getContext('2d').fillRect(0,0,800,800);
   const blob=await new Promise(r=>c.toBlob(r,'image/jpeg'));
   await qa.startEdit(new File([blob],'samgun.jpg',{type:'image/jpeg',lastModified:Date.now()}),{camera:true});
  });
  const samgunTiles=await page.locator('.st-tile').evaluateAll(els=>els.map(e=>e.dataset.style));
  assert(samgunTiles.includes('samgun')&&!samgunTiles.includes('odung')&&!samgunTiles.includes('perpeng'));
  assert.equal(await page.evaluate(()=>qa.ed.style),'samgun');
  if(out)await page.screenshot({path:path.join(out,`characters-samgun-stamp-${width}.png`)});
  await page.evaluate(()=>document.querySelector('#ed-close').click());
  await page.waitForFunction(()=>document.querySelector('#editor').hidden);
  // 설정 톱니바퀴: 앨범과 달력 제목 줄의 같은 자리에서 열린다
  const gearBox=async sel=>page.locator(sel).evaluate(e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height].map(Math.round)});
  const albumGear=await gearBox('#open-settings');
  await page.locator('.tab[data-view="calendar"]').click();
  const calGear=await gearBox('#open-settings-cal');
  assert.deepEqual(calGear,albumGear,'톱니바퀴가 두 화면에서 같은 자리');
  assert.equal(albumGear[2],44);assert.ok(albumGear[0]+44<=width-20+1,'오른쪽 여백 안');
  await page.locator('#open-settings-cal').click();
  assert.ok(await page.locator('#settings').isVisible(),'달력에서도 설정이 열린다');
  await page.locator('#settings [data-close]').click();
  await page.waitForFunction(()=>document.querySelector('#settings').hidden);
  await page.locator('.tab[data-view="album"]').click();
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(`PASS ${width}px 캐릭터 고르기 · 한 명이면 그 친구만 · 두 명과 세 명 순환 · 스탬프 무작위 · 삼군이 사진 스탬프 · 앨범과 달력 설정 버튼`);
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
