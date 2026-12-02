// Independent pointer captures let walking, looking and actions run together.
export function attachTouchControls(canvas,{isPlaying,turn,action,storage}){
  const $=id=>document.getElementById(id),held=new Set(),move={x:0,y:0};
  const surface=$('touch-controls'),stick=$('move-stick'),knob=$('stick-knob'),modeSelect=$('control-mode');
  let preference='auto',enabled=false,stickPointer=null,lookPointer=null,lastX=0,lastY=0;
  const captures=new Map();
  try{preference=storage?.getItem('hollow-city.controls')||'auto';}catch{}
  if(!['auto','touch','desktop'].includes(preference))preference='auto';
  function release(element,id){try{if(element.hasPointerCapture(id))element.releasePointerCapture(id);}catch{}}
  function cancel(){held.clear();move.x=move.y=0;knob.style.transform='translate(0px,0px)';for(const [id,element] of captures)release(element,id);captures.clear();stickPointer=lookPointer=null;surface.querySelectorAll('.pressed').forEach(e=>e.classList.remove('pressed'));}
  function refresh(){const next=preference==='touch'||preference==='auto'&&(matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<=600);if(next!==enabled)cancel();enabled=next;document.body.classList.toggle('touch-mode',enabled);modeSelect.value=preference;}
  function capture(e,element){e.preventDefault();e.stopPropagation();element.setPointerCapture(e.pointerId);captures.set(e.pointerId,element);canvas.focus({preventScroll:true});}
  function updateStick(e){const b=stick.getBoundingClientRect(),radius=b.width*.34,dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2,d=Math.hypot(dx,dy),scale=d>radius?radius/d:1;move.x=dx*scale/radius;move.y=-dy*scale/radius;knob.style.transform=`translate(${dx*scale}px,${dy*scale}px)`;}
  stick.addEventListener('pointerdown',e=>{if(!enabled||!isPlaying()||stickPointer!==null)return;capture(e,stick);stickPointer=e.pointerId;updateStick(e);});
  stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)updateStick(e);});
  const stopStick=e=>{if(e.pointerId!==stickPointer)return;stickPointer=null;move.x=move.y=0;knob.style.transform='translate(0px,0px)';captures.delete(e.pointerId);release(stick,e.pointerId);};
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(name,stopStick);
  for(const button of surface.querySelectorAll('[data-code]')){
    const code=button.dataset.code;
    button.addEventListener('pointerdown',e=>{if(!enabled||!isPlaying()||button.disabled||captures.has(e.pointerId))return;capture(e,button);button.classList.add('pressed');if(code==='Space'||code==='KeyE')action(code);else held.add(code);});
    const stop=e=>{if(captures.get(e.pointerId)!==button)return;captures.delete(e.pointerId);release(button,e.pointerId);if(![...captures.values()].includes(button)){held.delete(code);button.classList.remove('pressed');}};
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,stop);
    button.addEventListener('contextmenu',e=>e.preventDefault());
  }
  canvas.addEventListener('pointerdown',e=>{if(!enabled||!isPlaying()||lookPointer!==null||e.clientX<innerWidth*.33)return;capture(e,canvas);lookPointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;});
  canvas.addEventListener('pointermove',e=>{if(!enabled||!isPlaying()||lookPointer!==e.pointerId)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;turn(-Math.max(-100,Math.min(100,dx))*.0042,Math.max(-100,Math.min(100,dy))*.003);});
  const stopLook=e=>{if(lookPointer!==e.pointerId)return;lookPointer=null;captures.delete(e.pointerId);release(canvas,e.pointerId);};
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,stopLook);
  modeSelect.addEventListener('change',()=>{preference=modeSelect.value;try{storage?.setItem('hollow-city.controls',preference);}catch{}refresh();});
  window.addEventListener('resize',refresh);window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});refresh();
  return {get enabled(){return enabled;},move,get fast(){return Math.hypot(move.x,move.y)>.94;},pressed:code=>held.has(code),cancel,
    update(state,armed,near){surface.classList.toggle('hidden',!enabled||state!=='playing');surface.querySelector('.touch-combat').classList.toggle('hidden',!armed);$('touch-interact').classList.toggle('hidden',!near);if(near)$('touch-interact').textContent=near.type==='beacon'?'點燈':near.type==='keeper'?'對話':'連線';},
    copy:text=>enabled?text.replace(/按 E /g,'點互動按鈕').replace(/用 U /g,'用燈刃').replace(/U 燈刃/g,'燈刃').replace(/I 光束/g,'光束').replace(/O 重擊/g,'重擊').replace(/H 防護/g,'防護').replace(/Q 閃避/g,'閃避').replace(/Q 側閃/g,'向側面閃避').replace(/按 Q /g,'點閃避'):text,
    snapshot:()=>({mode:preference,touch:enabled,move:[+move.x.toFixed(3),+move.y.toFixed(3)],held:[...held],pointers:captures.size})};
}
