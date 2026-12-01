export const SAVE_KEY='hollow-city.chapter-one.v1';
export const STORY=[
  {speaker:'沉鐘 · 守望者',text:'三盞燈……全亮了。原來上面還有人願意回頭。你可以叫我「沉鐘」。這身潛水服，已經比我的名字活得更久。'},
  {speaker:'沉鐘 · 守望者',text:'你走過的迴廊，曾是一條水道。人們把記憶封在更深處的井裡，後來，黑潮學會了用那些記憶說話。那些盤旋的黑羽，就是它的耳目。'},
  {speaker:'沉鐘 · 守望者',text:'深層閘門還有電，但黑羽纏住了鎖芯。替我清掉它們，下面的「棄水檔案站」就會重新連線。別追著影子跑，等它露出紅光，再躲開。'},
  {speaker:'沉鐘 · 守望者',text:'拿著這枚燈芯。你不需要另一把武器——讓光沿著手套走。近處把光揮出去，遠處讓它凝成一束。只要燈還亮著，黑潮就不能留下。'},
  {speaker:'沉鐘 · 守望者',text:'我會守著回來的路。去吧，拓荒者。等你到了下面，替我聽一聽……那口井，還有沒有心跳。'}
];
const stages=['signals','maze','ambush','depth','complete'];
export function createCampaign(saved){
  const found=Array.from({length:3},(_,i)=>!!saved?.found?.[i]);
  let stage=stages.includes(saved?.stage)?saved.stage:'signals';
  if(!found.every(Boolean))stage='signals';else if(stage==='signals')stage='maze';
  let page=0;
  return {
    found,get stage(){return stage;},get page(){return page;},get story(){return STORY[page];},get armed(){return ['ambush','depth','complete'].includes(stage);},
    light(i){if(i<0||i>2||found[i])return false;found[i]=true;if(found.every(Boolean))stage='maze';return true;},
    nextPage(){if(stage!=='maze')return false;if(page<STORY.length-1){page++;return false;}stage='ambush';return true;},
    victory(){if(stage!=='ambush')return false;stage='depth';return true;},
    finish(){if(stage!=='depth')return false;stage='complete';return true;},
    serialize(position,yaw){return {version:1,stage,found:[...found],position:position?{x:position.x,y:position.y,z:position.z}:null,yaw:Number.isFinite(yaw)?yaw:Math.PI};}
  };
}
export function readSave(storage){try{const data=JSON.parse(storage.getItem(SAVE_KEY));return data?.version===1?data:null;}catch{return null;}}
export function writeSave(storage,data){try{storage.setItem(SAVE_KEY,JSON.stringify(data));return true;}catch{return false;}}
