import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {VARIANT_SLUGS,FOOD_VARIANTS,variantPoses,createArtPicker,shuffledFoodDeck,welcomeVariants} from '../js/character-variants.js';
const memory=()=>{const data=new Map();return{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
test('three families have 72 existing unique poses; context pools contain valid concepts',()=>{
 assert.equal(VARIANT_SLUGS.length,72);assert.equal(new Set(VARIANT_SLUGS).size,72);
 for(const family of ['odung','perpeng','samgun'])for(const src of variantPoses(family))assert(existsSync(new URL('../'+src,import.meta.url)),src);
 for(let month=1;month<=12;month++)for(const slug of [...welcomeVariants(month),...FOOD_VARIANTS])assert(VARIANT_SLUGS.includes(slug));
 assert(welcomeVariants(12).includes('santa'));assert(!welcomeVariants(7).includes('santa'));
});
test('renders retain their choice; a new session and each new photo avoid the previous pose',()=>{
 const storage=memory(),candidates=['a','b','c'];
 const first=createArtPicker({storage,random:()=>0});assert.equal(first('hero',candidates),'a');
 for(let i=0;i<15;i++)assert.equal(first('hero',candidates),'a');
 const second=createArtPicker({storage,random:()=>0});assert.equal(second('hero',candidates),'b');
 let last=null;for(let i=0;i<50;i++){const next=second('photo',candidates,{fresh:true,avoid:last});assert.notEqual(next,last);last=next;}
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};
 const privateMode=createArtPicker({storage:blocked});assert.equal(privateMode('x',['only']),'only');
});
test('food slots stay different from their previous session at every month position',()=>{
 const storage=memory();let previous=null;
 for(let i=0;i<25;i++){
  const deck=shuffledFoodDeck('odung',()=>0,storage);
  assert.equal(new Set(deck).size,FOOD_VARIANTS.length);
  if(previous)for(let j=0;j<deck.length;j++)assert.notEqual(deck[j],previous[j]);
  previous=deck;
 }
});
