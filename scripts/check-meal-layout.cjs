// Synthetic UI fixtures only: no member accounts, photographs or remote writes.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const out = process.env.SCREENSHOT_DIR;
  if (out) await fs.mkdir(out, {recursive:true});
  const server = http.createServer(async (req, res) => {
    try {
      const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
      const body = await fs.readFile(path.join(root, name));
      res.setHeader('Content-Type', ({'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png'})[path.extname(name)] || 'application/octet-stream');
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const webkit = process.env.BROWSER === 'webkit';
  const browser = await (webkit ? pw.webkit : pw.chromium).launch(webkit ? {executablePath:process.env.WEBKIT_PATH,headless:true} : {channel:'chrome',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.waitForFunction(() => window.__tsBooted);
    await page.evaluate(async () => {
      const version = /v=(\d+)/.exec(document.querySelector('script[type="module"]').src)[1];
      const {initMealTransfer} = await import('./js/meal-transfer.js?v=' + version);
      const {keepPhrases} = await import('./js/format.js?v=' + version);
      document.querySelector('#meal-transfer').remove();
      const day = '2026-11-30';
      const photos = await Promise.all(['breakfast','lunch','dinner',...Array(8).fill('snack')].map(async (meal, i) => {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 240;
        const ctx = canvas.getContext('2d'); ctx.fillStyle = ['#d4dfcf','#f1dfc4','#d9dfe6'][i%3]; ctx.fillRect(0,0,240,240);
        ctx.fillStyle='#fffaf1';ctx.beginPath();ctx.ellipse(120,128,96,77,0,0,Math.PI*2);ctx.fill();
        for (const [x,y,color] of [[80,111,'#c4d08a'],[142,115,'#d4a464'],[126,158,'#e8c08b']]) { ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,35,25,.3,0,Math.PI*2);ctx.fill(); }
        const blob = await new Promise(r => canvas.toBlob(r,'image/jpeg'));
        return {id:'fixture-'+i,day,meal,takenAt:Date.parse(day+'T08:00:00+09:00')+i*1000,blob,thumb:blob};
      }));
      let mode='ready', count=4, family='odung', requestId='fixture-request', comments=new Map();
      const account = {id:'fixture',displayName:'테스트'};
      const items = () => photos.slice(0,count).map(p=>({meal:p.meal,photoId:p.id,hash:'a'.repeat(64),comment:comments.get(p.id)||'',state:'registered'}));
      const status = () => ({accountId:account.id,day,completed:mode==='completed',conflicts:mode==='conflict'?['breakfast']:[],requestId:['registered','completed'].includes(mode)?requestId:null,items:['registered','completed'].includes(mode)?items():['breakfast','lunch','dinner'].map(meal=>({meal,state:'empty'}))});
      const api = {
        needsLogin:()=>mode==='login',
        account:async()=>mode==='login'?null:account,
        inspect:async()=>{if(mode==='error')throw Error('PROVIDER_CHANGED');if(mode==='loading')await new Promise(r=>window.finishLookup=r);return status();},
        send:async batch=>{requestId=batch.requestId;await new Promise(r=>window.finishSend=r);mode='registered';return status();},
        disconnect:async()=>{},
      };
      const store = {
        draft:async(a,d,p)=>comments.get(p),saveDraft:async(a,d,p,v)=>{comments.set(p,v);},
        batch:async()=>['registered','completed'].includes(mode)?{requestId,items:items()}:null,
        saveBatch:async()=>{},
      };
      const ui = initMealTransfer({api,records:async()=>photos.slice(0,count),selectedDay:()=>day,today:()=> '2026-12-01',family:()=>family,
        openSheet:s=>{s.hidden=false;document.documentElement.classList.add('sheet-open');},closeSheet:s=>{s.hidden=true;},beginWork:()=>{},endWork:()=>{},store,
        setPhrases:(el,text)=>el.replaceChildren(...keepPhrases(text).split(/([ \u200b\n])/).filter(Boolean).map(part=>{
          if(part==='\u200b')return document.createElement('wbr');if(part===' '||part==='\n')return part;
          const span=document.createElement('span');span.className='phrase';span.textContent=part.replace(/\u00a0/g,' ').replace(/\u2060/g,'');return span;
        })),
      });
      window.layout = {async show(next,n=4,who='odung') {mode=next;count=n;family=who;window.finishLookup=window.finishSend=null;return ui.open({settings:['account','login'].includes(next)});}};
    });
    let checks=0;
    async function verify(name, width, height) {
      await page.waitForTimeout(80);
      const dims = await page.evaluate(() => {
        const rect = q => document.querySelector(q).getBoundingClientRect();
        const b=rect('.transfer-primary'),f=rect('.transfer-footer'),m=rect('.transfer-message'),grid=rect('.transfer-meals');
        const first=document.querySelector('.transfer-photo')?.getBoundingClientRect();
        const body=rect('.transfer-body');
        return {overflow:document.documentElement.scrollWidth>innerWidth,button:{left:b.left,right:b.right,top:b.top,bottom:b.bottom},footer:f.top,bodyBottom:body.bottom, messageLeft:m.left,messageRight:m.right,messageHidden:document.querySelector('.transfer-message').hidden,gridLeft:grid.left,firstLeft:first?.left,panel:document.querySelector('#meal-transfer').dataset.activePanel};
      });
      assert.equal(dims.overflow,false,name);
      assert(dims.button.bottom<=height && dims.button.top>=0,name+' button stays visible');
      assert(dims.bodyBottom<=dims.footer+1,name+' footer does not cover scrolling content');
      if(!dims.messageHidden) {assert(Math.abs(dims.messageLeft-dims.button.left)<1,name+' message aligns with button');assert(Math.abs(dims.messageRight-dims.button.right)<1,name+' right edges align');}
      if(dims.panel==='batch')assert(Math.abs(dims.firstLeft-dims.button.left)<1,name+' photos align with footer');
      if(out) await page.screenshot({path:path.join(out,`${webkit?'webkit':'chrome'}-${name}-${width}.png`)});
      checks++;
    }
    for (const [width,height] of [[320,568],[390,844]]) {
      await page.setViewportSize({width,height});
      for(const [mode,count] of [['ready',3],['ready',4],['ready',11],['error',4],['registered',4],['completed',4],['conflict',4],['account',4],['login',4]]) {
        await page.evaluate(([m,n])=>layout.show(m,n),[mode,count]);
        await verify(mode+'-'+count,width,height);
        if (mode==='account') {
          await page.locator('.transfer-rules summary').focus();await page.keyboard.press('Enter');
          assert.equal(await page.locator('.transfer-rules').getAttribute('open'),'');
          await page.keyboard.press('Tab');assert.equal(await page.locator('.transfer-primary').evaluate(el=>el===document.activeElement),true);
          await verify('account-guide',width,height);
        }
      }
      await page.evaluate(()=>layout.show('ready',4,'samgun'));await verify('samgun',width,height);
      await page.evaluate(()=>layout.show('ready',4,'perpeng'));await verify('perpeng',width,height);
      await page.locator('.transfer-photo').nth(3).click();
      await page.locator('#transfer-comment').fill('코멘트가 길어도 버튼과 안내는 같은 기준선에 맞고 사진과 함께 확인할 수 있어요');
      await verify('comment',width,height);
      await page.locator('.transfer-primary').click();
      await page.waitForFunction(()=>!document.querySelector('.transfer-close').disabled);
      assert.match(await page.locator('.transfer-caption').last().textContent(),/코멘트가 길어도/);
      await page.evaluate(()=>layout.show('registered',4));await page.locator('.transfer-primary').click();
      await verify('confirm',width,height);
      await page.evaluate(()=>{void layout.show('loading',4);});
      await page.waitForFunction(()=>typeof window.finishLookup==='function');await verify('loading',width,height);
      await page.evaluate(()=>finishLookup());await page.waitForFunction(()=>!document.querySelector('.transfer-close').disabled);
      await page.evaluate(()=>layout.show('ready',4));await page.locator('.transfer-primary').click();
      await page.waitForFunction(()=>typeof window.finishSend==='function');await verify('sending',width,height);
      await page.evaluate(()=>finishSend());await page.waitForFunction(()=>!document.querySelector('.transfer-close').disabled);
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${webkit?'WebKit':'Chrome'}: ${checks} meal-transfer layouts, aligned photos/message/buttons, sticky actions and snack comments`);
  } finally {await browser.close();server.close();server.closeAllConnections();}
})().catch(e=>{console.error(e);process.exitCode=1;});
