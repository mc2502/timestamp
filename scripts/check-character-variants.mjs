import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {VARIANT_SLUGS,FOOD_VARIANTS,variantPoses,createArtPicker,shuffledFoodDeck,welcomeVariants} from '../js/character-variants.js';
const memory=()=>{const data=new Map();return{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
const families=['odung','perpeng','samgun'];
test('welcome, today, album and photo candidates include all 72 existing poses for every family',()=>{
 assert.equal(VARIANT_SLUGS.length,72);assert.equal(new Set(VARIANT_SLUGS).size,72);
 for(const family of families)for(const src of variantPoses(family))assert(existsSync(new URL('../'+src,import.meta.url)),src);
 assert.deepEqual(FOOD_VARIANTS,VARIANT_SLUGS);
 for(let month=1;month<=12;month++)assert.deepEqual(welcomeVariants(month),VARIANT_SLUGS);
});
test('every family and slot completes all 72 before repeating, including across app sessions',()=>{
 const storage=memory();
 for(const family of families)for(const slot of ['welcome','today','photo']){
  const key=`${family}:${slot}`,pool=variantPoses(family);let previous=null;
  for(let cycle=0;cycle<3;cycle++){
   const seen=new Set();
   for(let i=0;i<72;i++){
    // A new picker models a new execution; the remaining bag survives in storage.
    const pick=createArtPicker({storage,random:()=>0});
    const value=pick(key,pool,{fresh:slot==='photo',avoid:previous});
    assert(!seen.has(value),`${key} cycle ${cycle}: premature repeat`);
    assert.notEqual(value,previous);seen.add(value);previous=value;
    for(let rerender=0;rerender<4;rerender++)assert.equal(pick(key,pool),value);
   }
   assert.deepEqual(seen,new Set(pool));
  }
 }
});
test('fresh photo selections cycle without duplicates inside one session; explicit avoid keeps skipped candidates',()=>{
 const pick=createArtPicker({storage:memory(),random:()=>.999}),pool=variantPoses('perpeng');let last=null;
 for(let cycle=0;cycle<3;cycle++){
  const seen=new Set();
  for(let i=0;i<72;i++){const value=pick('perpeng:photo',pool,{fresh:true,avoid:last});assert.notEqual(value,last);assert(!seen.has(value));seen.add(value);last=value;}
  assert.equal(seen.size,72);
 }
 const skip=createArtPicker({storage:memory(),random:()=>.999});
 assert.equal(skip('avoid',['a','b','c'],{avoid:'a'}),'b');
 assert.equal(skip('avoid',['a','b','c'],{fresh:true}),'a');
 assert.equal(skip('avoid',['a','b','c'],{fresh:true}),'c');
});
test('old choices, damaged storage, changed candidate lists and blocked storage remain safe',()=>{
 const storage=memory();storage.setItem('timestamp:variant:old','a');storage.setItem('timestamp:variant:broken','{bad');
 const pick=createArtPicker({storage,random:()=>.999});assert.notEqual(pick('old',['a','b','c']),'a');
 assert(['a','b','c'].includes(pick('broken',['a','b','c'])));
 pick('changing',['a','b','c']);assert(['x','y'].includes(pick('changing',['x','y'],{fresh:true})));
 assert.equal(pick('empty',[]),null);
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 const privateMode=createArtPicker({storage:blocked,random:()=>0});
 assert.equal(privateMode('only',['only']),'only');
 const seen=new Set(Array.from({length:72},()=>privateMode('photo',VARIANT_SLUGS,{fresh:true})));
 assert.equal(seen.size,72);
});
test('every album position sees all 72 once per cycle and never repeats across the cycle boundary',()=>{
 for(const family of families){
  const storage=memory();let previous=null;
  for(let cycle=0;cycle<3;cycle++){
   const slots=Array.from({length:72},()=>new Set());
   for(let session=0;session<72;session++){
    const deck=shuffledFoodDeck(family,()=>0,storage);assert.equal(new Set(deck).size,72);
    for(let j=0;j<72;j++){
     if(previous)assert.notEqual(deck[j],previous[j]);
     assert(!slots[j].has(deck[j]));slots[j].add(deck[j]);
    }
    previous=deck;
   }
   for(const seen of slots)assert.deepEqual(seen,new Set(VARIANT_SLUGS));
  }
 }
});
