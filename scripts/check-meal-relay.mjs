import test from 'node:test';import assert from 'node:assert/strict';
import {createMealRelay} from '../js/meal-relay.js';
const account={id:'test-account',displayName:'테스트'},token='a'.repeat(43);
function setup(handler){const values=new Map(),calls=[];const storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const fetcher=async(url,options)=>{calls.push({url,options});const v=await handler(url,options,calls);return new Response(JSON.stringify(v.body??v),{status:v.status||200,headers:{'Content-Type':'application/json'}});};
 const api=createMealRelay({root:'https://relay.test',storage,fetcher});return {api,storage,calls,values};}
test('no connection means no network; connect stores only revocable token and identity',async()=>{const s=setup(()=>({token,account}));assert.equal(await s.api.account(),null);assert.equal(s.calls.length,0);await s.api.connect({loginId:'test',password:'not-stored'});assert.deepEqual(Object.keys(JSON.parse(s.calls[0].options.body)),['loginId','password']);assert(!JSON.stringify([...s.values.values()]).includes('not-stored'));assert(!JSON.stringify([...s.values.values()]).includes('test-invite'));assert.equal(s.api.needsLogin(),false);});
test('expired device is removed, while network failure preserves connection',async()=>{let mode='login';const s=setup(()=>mode==='login'?{token,account}:mode==='expired'?{status:401,body:{error:'AUTH'}}:{status:503,body:{error:'UNAVAILABLE'}});await s.api.connect({});mode='network';await assert.rejects(s.api.account(),/UNAVAILABLE/);assert.equal(s.api.needsLogin(),false);mode='expired';assert.equal(await s.api.account(),null);assert(s.api.needsLogin());});
test('sequential uploads skip registered meals and do not retry lost requests',async()=>{
 let mode='normal',n=0;const items=['breakfast','lunch','dinner'].map((meal,i)=>({meal,photoId:'p'+i,state:i===0?'registered':'failed'}));
 const s=setup((url,options)=>{if(url.endsWith('/connect'))return {token,account};if(url.endsWith('/prepare'))return {items,completed:false,conflicts:[]};if(url.includes('/photo?')){n++;if(mode==='lost')throw Error('network');const meal=new URL(url).searchParams.get('meal');items.find(i=>i.meal===meal).state='registered';return {items,completed:false,conflicts:[]};}throw Error('unexpected endpoint');});
 await s.api.connect({});const batch={accountId:account.id,day:'2026-11-29',requestId:'request',items};const photos=items.map(i=>({photoId:i.photoId,blob:new Blob(['photo'],{type:'image/jpeg'})}));
 await s.api.send(batch,photos);assert.equal(n,2);assert.equal(s.calls.filter(c=>c.url.includes('/photo?'))[0].options.headers['X-TimeStamp-Account'],account.id);
 items[1].state=items[2].state='failed';mode='lost';await assert.rejects(s.api.send(batch,photos),/network/);assert.equal(n,3);assert(!s.calls.some(c=>c.url.endsWith('/complete')));
});
test('disconnect revokes first; failure does not silently discard the device token',async()=>{let fail=false;const s=setup(url=>url.endsWith('/connect')?{token,account}:fail?{status:503,body:{error:'UNAVAILABLE'}}:{ok:true});await s.api.connect({});fail=true;await assert.rejects(s.api.disconnect());assert.equal(s.api.needsLogin(),false);fail=false;await s.api.disconnect();assert(s.api.needsLogin());});
test('provider parse failures preserve the connection and never retry or upload',async()=>{
 const s=setup(url=>url.endsWith('/connect')?{token,account}:url.endsWith('/account')?account:{status:502,body:{error:'PROVIDER_CHANGED',reason:'tile-meal'}});
 await s.api.connect({});await assert.rejects(s.api.inspect('2026-12-01'),/PROVIDER_CHANGED/);
 assert.equal(s.api.needsLogin(),false);assert.deepEqual(await s.api.account(),account);
 assert.equal(s.calls.filter(c=>c.url.includes('/inspect?')).length,1);
 assert(!s.calls.some(c=>/\/photo\?|\/prepare$|\/complete$/.test(c.url)));
});
test('snacks use immutable photo identity, skip only the matching uploaded snack',async()=>{
 const items=['breakfast','lunch','dinner','snack','snack'].map((meal,i)=>({meal,photoId:'p'+i,state:i<4?'registered':'failed'}));
 const s=setup((url,options)=>{
  if(url.endsWith('/connect'))return {token,account};
  if(url.endsWith('/prepare'))return {items,completed:false,conflicts:[]};
  const q=new URL(url).searchParams;assert.equal(q.get('meal'),'snack');assert.equal(q.get('photoId'),'p4');items[4].state='registered';return {items,completed:false,conflicts:[]};
 });
 await s.api.connect({});await s.api.send({accountId:account.id,day:'2026-11-29',requestId:'r',items},[{photoId:'p4',blob:new Blob(['photo'])}]);
 assert.equal(s.calls.filter(c=>c.url.includes('/photo?')).length,1);
});
test('calendar and sheet share in-flight inspection; different days wait without caching results',async()=>{
 const pending=[];const s=setup(async url=>{
  if(url.endsWith('/connect'))return {token,account};
  return new Promise(resolve=>pending.push({url,resolve}));
 });await s.api.connect({});
 const a=s.api.inspect('2026-12-01'),b=s.api.inspect('2026-12-01'),c=s.api.inspect('2026-11-30');
 assert.equal(a,b);await new Promise(setImmediate);assert.equal(pending.length,1);
 pending[0].resolve({day:'2026-12-01'});assert.deepEqual(await b,{day:'2026-12-01'});await new Promise(setImmediate);assert.equal(pending.length,2);
 pending[1].resolve({day:'2026-11-30'});await c;
 const again=s.api.inspect('2026-12-01');await new Promise(setImmediate);assert.equal(pending.length,3);pending[2].resolve({fresh:true});assert.deepEqual(await again,{fresh:true});
});
test('queued inspection never adopts a different account and failed reads are not cached',async()=>{
 let finish,reads=0;const s=setup(url=>url.endsWith('/connect')?{token,account}:new Promise(resolve=>{reads++;finish=resolve}));await s.api.connect({});
 const first=s.api.inspect('2026-12-01'),next=s.api.inspect('2026-11-30');const rejected=assert.rejects(next,/ACCOUNT_CHANGED/);await new Promise(setImmediate);
 s.storage.setItem('timestamp-meal-connection',JSON.stringify({token:'b'.repeat(43),account:{id:'other'}}));finish({status:502,body:{error:'PROVIDER_CHANGED'}});await assert.rejects(first,/PROVIDER_CHANGED/);await rejected;assert.equal(reads,1);
 const fresh=s.api.inspect('2026-12-01');await new Promise(setImmediate);assert.equal(reads,2);finish({ok:true});assert.deepEqual(await fresh,{ok:true});
});

test('confirmed snack deletion is not uploaded on retry, removal has no automatic retry',async()=>{
 const items=['breakfast','lunch','dinner','snack'].map((meal,i)=>({meal,photoId:'p'+i,state:i===3?'removed':'registered'}));
 const s=setup((url,opt)=>{
  if(url.endsWith('/connect'))return {token,account};
  if(url.endsWith('/prepare'))return {items,completed:false,conflicts:[]};
  if(url.endsWith('/remove')){assert.equal(opt.method,'POST');throw Error('offline');}
  throw Error('unwanted request');
 });
 await s.api.connect({});
 await assert.rejects(s.api.remove({photoId:'p3'}),/offline/);
 assert.equal(s.calls.filter(c=>c.url.endsWith('/remove')).length,1);
 await s.api.send({items},items.map(i=>({...i,blob:new Blob()})));
 assert(!s.calls.some(c=>c.url.includes('/photo?')));
});
