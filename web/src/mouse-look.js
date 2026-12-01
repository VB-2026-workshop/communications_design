export function attachMouseLook(canvas,{isPlaying,turn}){
  let dragging=false,lastX=0,lastY=0;
  const stop=()=>{dragging=false;canvas.classList.remove('looking');};
  canvas.addEventListener('pointerdown',e=>{if(e.button!==0||!isPlaying())return;e.preventDefault();canvas.focus();dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);canvas.classList.add('looking');});
  canvas.addEventListener('pointermove',e=>{if(!isPlaying()||!dragging)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;turn(-Math.max(-180,Math.min(180,dx))*.0042,Math.max(-100,Math.min(100,dy))*.003);});
  canvas.addEventListener('pointerup',e=>{stop();if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);});
  canvas.addEventListener('pointercancel',stop);canvas.addEventListener('lostpointercapture',stop);window.addEventListener('blur',stop);
  return {cancel:stop};
}
