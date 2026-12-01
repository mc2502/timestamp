// Synthetic photographs and an isolated browser store; no real photos or accounts.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.TEST_URL||'http://127.0.0.1:4197/',out=process.env.SCREENSHOT_DIR;
(async()=>{
 const browser=await(process.env.ENGINE==='webkit'?webkit:chromium).launch(process.env.ENGINE==='webkit'?{executablePath:process.env.WEBKIT_EXECUTABLE,headless:true}:{channel:'chrome',headless:true});
 const results=[];if(out)fs.mkdirSync(out,{recursive:true});
 try{
  for(const [width,height] of [[402,874],[320,568]]){
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,timezoneId:'Asia/Seoul',serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.error(m.text())});page.on('dialog',d=>d.accept());
   await page.clock.setFixedTime(new Date('2026-12-01T16:00:00+09:00'));
   await page.route('**/js/db.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).replace('export const put =','const realPut =')+'\nexport const put=async(...args)=>{try{return await realPut(...args)}catch(e){console.error(e.name,e.message);throw e}}'});});
   await page.route('**/js/app.js?*',async r=>{const response=await r.fetch();await r.fulfill({response,body:await response.text()+'\nwindow.qa={state,settings,db,startEdit,closeEditor,changed,exportFor,openViewer,closeViewer,rotateViewer,renderAll,get ed(){return ed},get vw(){return vw}};'});});
   await page.goto(base);await page.waitForFunction(()=>window.__tsBooted&&qa.state.loaded);
   await page.evaluate(async()=>{
    document.documentElement.style.setProperty('--st','47px');document.documentElement.style.setProperty('--sb','34px');
    const c=document.createElement('canvas');c.width=800;c.height=600;const x=c.getContext('2d');
    ['#ee2525','#25d025','#2525ee','#eeee25'].forEach((color,i)=>{x.fillStyle=color;x.fillRect(i%2*400,Math.floor(i/2)*300,400,300)});
    window.photo=new File([await new Promise(r=>c.toBlob(r,'image/png'))],'quadrants.png',{type:'image/png',lastModified:Date.now()});
    window.sample=async source=>{
     let im=source,bitmap=false;if(source instanceof Blob){im=await createImageBitmap(source);bitmap=true;}
     const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);
     const colors=[[.25,.25],[.75,.25],[.25,.75],[.75,.75]].map(([a,b])=>{const[r,g,v]=x.getImageData(Math.floor(a*c.width),Math.floor(b*c.height),1,1).data;return r>150&&g>150?'Y':r>g&&r>v?'R':g>v?'G':'B'});
     if(bitmap)im.close();return{width:c.width,height:c.height,colors};
    };
    window.readPhoto=async()=>{const e=qa.ed;await qa.exportFor(e,e.version);return{preview:await sample(document.querySelector('#preview canvas')),output:await sample(e.file),turns:e.turns,w:e.W0,h:e.H0}};
    window.begin=async()=>{await qa.startEdit(photo,{camera:true});qa.ed.style='none';qa.ed.meal='snack';qa.changed()};
    await begin();
   });

   if(width===402){
    await page.emulateMedia({reducedMotion:'no-preference'});
    const motion=await page.evaluate(async()=>{
     // The setting is specifically for stamp/sound effects, not manual photo rotation.
     qa.settings.effects=false;qa.ed.style='basic';qa.changed();
     const canvas=document.querySelector('#preview-canvas'),ctx=canvas.getContext('2d');
     const stamp=qa.ed.stampLayer.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
     const frames=[];
     document.querySelector('#ed-rotate').click();
     const start=performance.now();
     while(performance.now()-start<260){
      await new Promise(requestAnimationFrame);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let stampOK=true,opaque=0,hash=0;
      for(let i=0;i<pixels.length;i+=4){
       if(stamp[i+3]===255){opaque++;if(pixels[i]!==stamp[i]||pixels[i+1]!==stamp[i+1]||pixels[i+2]!==stamp[i+2])stampOK=false;}
       if(i%196===0)hash=(hash*31+pixels[i]+pixels[i+1]*3+pixels[i+2]*7)>>>0;
      }
      frames.push({stampOK,opaque,hash});
     }
     return frames;
    });
    assert.ok(motion.every(f=>f.stampOK&&f.opaque>0),'the stamp stays upright on every rotation frame');
    assert.ok(new Set(motion.map(f=>f.hash)).size>2,'photo visibly moves through intermediate angles');
    await page.evaluate(()=>{qa.ed.style='none';qa.changed();document.querySelector('#crop-reset').click()});
    // Four quick taps must keep all four turns and settle back on the original pixels.
    await page.evaluate(async()=>{for(let n=0;n<4;n++){document.querySelector('#ed-rotate').click();await new Promise(r=>setTimeout(r,25))}});
    await page.waitForTimeout(300);const rapid=await page.evaluate(()=>readPhoto());
    assert.equal(rapid.turns,0);assert.deepEqual(rapid.preview.colors,['R','G','B','Y']);assert.deepEqual(rapid.output.colors,rapid.preview.colors);
    await page.evaluate(()=>{document.querySelector('#ed-rotate').click();document.querySelector('#crop-reset').click()});
    await page.waitForTimeout(300);assert.deepEqual((await page.evaluate(()=>readPhoto())).preview.colors,['R','G','B','Y']);
    // A closed editor cannot paint into a newly opened photo.
    await page.evaluate(async()=>{document.querySelector('#ed-rotate').click();qa.closeEditor();qa.settings.effects=false;await begin()});
    await page.waitForTimeout(300);assert.deepEqual((await page.evaluate(()=>readPhoto())).preview.colors,['R','G','B','Y']);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>qa.settings.effects=true);
   }

   // A visible clockwise button rotates pixels, not the timestamp or the UI.
   for(const colors of [['B','R','Y','G'],['Y','B','G','R'],['G','Y','R','B'],['R','G','B','Y']]){
    await page.locator('#ed-rotate').click();const p=await page.evaluate(()=>readPhoto());assert.deepEqual(p.preview.colors,colors);assert.deepEqual(p.output.colors,colors);
   }
   await page.locator('#ed-fit').click();await page.locator('#ed-rotate').click();
   const fitted=await page.evaluate(()=>readPhoto());assert.deepEqual(fitted.preview.colors,['B','R','Y','G']);assert.deepEqual(fitted.output.colors,fitted.preview.colors);assert.equal(fitted.w,600);assert.equal(fitted.h,800);
   await page.locator('#crop-reset').click();const reset=await page.evaluate(()=>readPhoto());assert.equal(reset.turns,0);assert.deepEqual(reset.output.colors,['R','G','B','Y']);
   // The primary action is the Photos share sheet; cancellation never saves a record.
   await page.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async({files})=>{window.sharedFile=files[0];if(!window.allowShare)throw new DOMException('cancel','AbortError')}});
   await page.locator('#ed-rotate').click();await page.locator('#ed-save').click();await page.waitForFunction(()=>!qa.ed.busy);
   assert.equal(await page.locator('#editor').isVisible(),true);assert.equal(await page.evaluate(async()=>(await qa.db.all()).length),0);
   assert.match(await page.locator('#ed-save').getAttribute('class'),/pri/);assert.equal(await page.locator('#ed-save').textContent(),'사진 저장');assert.equal(await page.locator('#ed-done').textContent(),'기록만 남기기');
   const bounds=await page.evaluate(()=>{const a=document.querySelector('#ed-done').getBoundingClientRect(),b=document.querySelector('#ed-save').getBoundingClientRect(),panel=document.querySelector('.ed-panel').getBoundingClientRect();return{left:a.x,right:b.x,panelBottom:panel.bottom,screen:innerHeight,overflow:document.documentElement.scrollWidth>innerWidth,buttonH:b.height,buttonW:b.width}});
   assert.ok(bounds.left<bounds.right);assert.ok(bounds.panelBottom<=bounds.screen+1,JSON.stringify(bounds));assert.equal(await page.locator('#photo-save-help').count(),0);assert.equal(bounds.overflow,false);assert.ok(bounds.buttonH>=44);assert.ok(bounds.buttonW>=130);
   if(out){await page.evaluate(()=>{document.querySelector('#ed-hint').classList.add('gone')});await page.screenshot({path:`${out}/photo-save-${width}.png`});}
   if(process.env.RENDER_ONLY==='1'){results.push({engine:process.env.ENGINE,width,height,rotationPixels:true,layout:bounds,shareCancel:true,storage:'not tested in render-only mode'});await context.close();continue;}
   await page.evaluate(()=>allowShare=true);await page.locator('#ed-save').click();await page.waitForSelector('#editor',{state:'hidden'}).catch(async err=>{console.error(await page.evaluate(()=>({feedback:document.querySelector('#ed-feedback').textContent,busy:qa.ed?.busy,shared:Boolean(window.sharedFile),state:qa.state.records.length})));throw err});
   const shared=await page.evaluate(async()=>({file:(await sample(sharedFile)).colors,saved:(await sample((await qa.db.all())[0].blob)).colors,count:(await qa.db.all()).length}));assert.deepEqual(shared,{file:['B','R','Y','G'],saved:['B','R','Y','G'],count:1});
   // Secondary action records without opening the share sheet.
   await page.evaluate(async()=>{await begin();navigator.share=()=>{throw Error('secondary must not share')}});await page.locator('#ed-done').click();await page.waitForSelector('#editor',{state:'hidden'});assert.equal(await page.evaluate(async()=>(await qa.db.all()).length),2);
   if(width===402){
    await page.evaluate(async()=>{const rec={id:'landscape',day:'2026-12-01',meal:'snack',takenAt:Date.now(),createdAt:Date.now()-1000,style:'none',blob:photo,thumb:photo,width:800,height:600};await qa.db.put(rec);qa.state.records=await qa.db.all();qa.openViewer(rec.id);window.original=rec;});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>qa.settings.effects=false);
    await page.locator('#vw-img').evaluate(img=>img.decode());
    for(const [i,colors] of [['B','R','Y','G'],['Y','B','G','R'],['G','Y','R','B'],['R','G','B','Y']].entries()){
     await page.locator('#vw-rotate').click();
     if(i===0){
      await page.waitForSelector('.photo-turn-preview',{state:'attached'});
      const duration=await page.locator('.photo-turn-preview').evaluate(el=>el.getAnimations()[0]?.effect.getTiming().duration);
      assert.ok(duration>0&&duration<=280,'saved photo has a brief turn animation even with stamp effects off');
     }
     await page.waitForFunction(()=>!qa.vw.busy);
     assert.equal(await page.locator('.photo-turn-preview').count(),0);
     assert.equal(await page.locator('#vw-img').evaluate(el=>el.style.visibility||el.style.height||el.parentElement.style.height),'');
     const rec=await page.evaluate(async()=>{const r=(await qa.db.all()).find(r=>r.id==='landscape');return{...(await sample(r.blob)),id:r.id,day:r.day,meal:r.meal,takenAt:r.takenAt,createdAt:r.createdAt,revision:r.imageRevision,metadata:r.day===original.day&&r.meal===original.meal&&r.takenAt===original.takenAt&&r.createdAt===original.createdAt}});
     assert.deepEqual(rec.colors,colors);assert.equal(rec.width,i%2===0?600:800);assert.equal(rec.height,i%2===0?800:600);assert.equal(rec.revision,i+1);assert.equal(rec.metadata,true);
    }
    assert.equal(await page.evaluate(async()=>{const r=(await qa.db.all()).find(r=>r.id==='landscape');return JSON.stringify([...new Uint8Array(await r.blob.arrayBuffer())])===JSON.stringify([...new Uint8Array(await photo.arrayBuffer())])}),true,'four turns restore original bytes');
    await page.emulateMedia({reducedMotion:'reduce'});
    // Simulated transaction failure preserves the stored photo and on-screen orientation.
    await page.evaluate(()=>{window.realPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(r){const q=realPut.call(this,r);if(r.id==='landscape')q.addEventListener('success',()=>this.transaction.abort());return q}});
    await page.locator('#vw-rotate').click();await page.waitForFunction(()=>!qa.vw.busy);assert.match(await page.locator('#vw-msg').textContent(),/저장하지 못했어요/);assert.equal(await page.evaluate(()=>qa.vw.turns),0);assert.equal(await page.evaluate(async()=>(await qa.db.all()).find(r=>r.id==='landscape').imageRevision),4);
    await page.evaluate(()=>IDBObjectStore.prototype.put=realPut);
    // Another tab's rotation is not overwritten; a deleted record is not recreated.
    await page.evaluate(async()=>{const r=(await qa.db.all()).find(r=>r.id==='landscape');await qa.db.updateImage(r.id,r,r.imageRevision)});await page.locator('#vw-rotate').click();await page.waitForFunction(()=>!qa.vw.busy);assert.match(await page.locator('#vw-msg').textContent(),/다른 곳/);
    await page.evaluate(async()=>{await qa.db.remove('landscape');await qa.rotateViewer()});assert.equal(await page.evaluate(async()=>(await qa.db.all()).some(r=>r.id==='landscape')),false);
   }
   assert.deepEqual(errors,[]);results.push({width,height,editorRotation:true,fitAndReset:true,shareAndCancel:true,appOnly:true,layout:bounds,savedRotation:width===402});await context.close();
  }
  console.log(JSON.stringify(results,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
