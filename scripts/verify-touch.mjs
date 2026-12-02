import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {attachTouchControls} from '../web/src/touch-controls.js';
// Minimal DOM event fixture verifies concurrent pointer ownership and cleanup.
class Element{
  constructor(code){this.dataset={code};this.listeners=new Map();this.style={};this.value='';this.classList={values:new Set(),add(v){this.values.add(v);},remove(v){this.values.delete(v);},toggle(v,on){on?this.add(v):this.remove(v);}};this.captures=new Set();}
  addEventListener(n,f){const a=this.listeners.get(n)||[];a.push(f);this.listeners.set(n,a);}
  event(n,id,x=60,y=60){for(const f of this.listeners.get(n)||[])f({pointerId:id,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});}
  setPointerCapture(id){this.captures.add(id);}hasPointerCapture(id){return this.captures.has(id);}releasePointerCapture(id){this.captures.delete(id);this.event('lostpointercapture',id);}
  getBoundingClientRect(){return {left:0,top:0,width:120,height:120};}focus(){}
  querySelectorAll(s){return s==='[data-code]'?buttons:buttons.filter(b=>b.classList.values.has('pressed'));}
  querySelector(){return group;}
}
const ids=Object.fromEntries(['touch-controls','move-stick','stick-knob','control-mode','touch-interact'].map(id=>[id,new Element()])),buttons=['KeyU','KeyI','KeyO','KeyH','KeyQ','Space','KeyE'].map(c=>new Element(c)),group=new Element(),canvas=new Element(),events=[],turns=[];
globalThis.document={getElementById:id=>ids[id],body:new Element(),addEventListener(){}};globalThis.window=new Element();globalThis.innerWidth=390;globalThis.innerHeight=844;globalThis.matchMedia=()=>({matches:false});
const touch=attachTouchControls(canvas,{isPlaying:()=>true,turn:(...v)=>turns.push(v),action:c=>events.push(c),storage:null}),checks=[];
assert(touch.enabled);ids['move-stick'].event('pointerdown',1,60,20);canvas.event('pointerdown',2,220,200);buttons[0].event('pointerdown',3);canvas.event('pointermove',2,240,210);assert(touch.move.y>.9);assert(touch.pressed('KeyU'));assert.equal(touch.snapshot().pointers,3);assert.equal(turns.length,1);checks.push('joystick, camera drag and attack keep three independent pointer captures');
buttons[0].event('pointerup',3);assert(!touch.pressed('KeyU'));assert(touch.move.y>.9);canvas.event('pointerup',2);assert.equal(touch.snapshot().pointers,1);checks.push('releasing one finger preserves the other held controls');
buttons[5].event('pointerdown',4);buttons[5].event('pointerup',4);assert.deepEqual(events,['Space']);assert(!touch.pressed('Space'));checks.push('jump is a single request, not an endlessly repeated held jump');
buttons[3].event('pointerdown',5);touch.cancel();assert.equal(touch.snapshot().pointers,0);assert.deepEqual(touch.move,{x:0,y:0});assert(!touch.pressed('KeyH'));checks.push('pause / blur cancellation clears all movement, guard and captures');
ids['control-mode'].value='desktop';ids['control-mode'].event('change',0);assert(!touch.enabled);ids['control-mode'].value='touch';ids['control-mode'].event('change',0);assert(touch.enabled);checks.push('explicit desktop and touch overrides work independently of viewport detection');
const result={passed:true,checks};await fs.writeFile(new URL('../data/touch-verification_20261202.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
