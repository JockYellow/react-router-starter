import { useEffect, useState } from "react";
import type { Place } from "./types";
const W=640,H=360,T=256;
type Point={x:number;y:number};
function project(lat:number,lng:number,z:number):Point{
 const size=T*2**z,s=Math.sin(Math.max(-85,Math.min(85,lat))*Math.PI/180);
 return {x:(lng+180)/360*size,y:(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*size};
}
function centerOf(places:Place[]):{lat:number;lng:number}{
 const valid=places.filter(p=>p.lat!==null&&p.lng!==null);
 if(!valid.length)return {lat:24.81,lng:121.06};
 return {lat:(Math.min(...valid.map(p=>p.lat!))+Math.max(...valid.map(p=>p.lat!)))/2,lng:(Math.min(...valid.map(p=>p.lng!))+Math.max(...valid.map(p=>p.lng!)))/2};
}
function fitZoom(places:Place[]):number{
 const c=centerOf(places),valid=places.filter(p=>p.lat!==null&&p.lng!==null);
 if(valid.length<=1)return 15;
 for(let z=16;z>=9;z--){const center=project(c.lat,c.lng,z);if(valid.every(p=>{const q=project(p.lat!,p.lng!,z);return Math.abs(q.x-center.x)<W*.41&&Math.abs(q.y-center.y)<H*.4;}))return z;}
 return 9;
}
export default function GuideMap({places,day,onSelect,active}:{places:Place[];day:number;onSelect:(p:Place)=>void;active:string|null}){
 const valid=places.filter(p=>p.lat!==null&&p.lng!==null);
 const [center,setCenter]=useState(()=>centerOf(places));
 const [zoom,setZoom]=useState(()=>fitZoom(places));
 useEffect(()=>{setCenter(centerOf(places));setZoom(fitZoom(places));},[day]);
 const c=project(center.lat,center.lng,zoom),left=c.x-W/2,top=c.y-H/2;
 const tiles:{x:number;y:number;url:string}[]=[];
 for(let x=Math.floor(left/T);x<=Math.floor((left+W)/T);x++)for(let y=Math.floor(top/T);y<=Math.floor((top+H)/T);y++){
  if(y<0||y>=2**zoom)continue;const wrapped=((x%(2**zoom))+2**zoom)%(2**zoom);
  tiles.push({x:x*T-left,y:y*T-top,url:"https://tile.openstreetmap.org/"+zoom+"/"+wrapped+"/"+y+".png"});
 }
 function pan(dx:number,dy:number){
  const scale=360/(T*2**zoom);
  setCenter(v=>({lat:Math.max(23,Math.min(26,v.lat+dy*scale*Math.cos(v.lat*Math.PI/180))),lng:Math.max(119,Math.min(123,v.lng+dx*scale))}));
 }
 return <section className="tg-map-panel" aria-label="旅行地圖">
  <div className="tg-map">
   {tiles.map(t=><img className="tg-map-tile" key={t.url} src={t.url} alt="" referrerPolicy="origin" draggable={false} style={{left:(t.x/W*100)+"%",top:(t.y/H*100)+"%",width:(T/W*100)+"%",height:(T/H*100)+"%"}}/>)}
   <svg viewBox={"0 0 "+W+" "+H} role="group" aria-label="可操作的旅行地圖">
    {valid.map(p=>{const pt=project(p.lat!,p.lng!,zoom),x=pt.x-left,y=pt.y-top;if(x<-20||x>W+20||y<-20||y>H+20)return null;return <g key={p.id} transform={"translate("+x+" "+y+")"} role="button" tabIndex={0} aria-label={p.name} onClick={()=>onSelect(p)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(p);}}} style={{cursor:"pointer"}}><circle r={active===p.id?13:9} fill={p.category==="換電"?"#ba793e":p.category==="餐廳"?"#915c53":"#476c59"} stroke="white" strokeWidth={2.5}/><text y={3.5} textAnchor="middle" fill="white" fontSize="10">{p.category==="換電"?"電":p.category==="餐廳"?"食":"•"}</text>{active===p.id&&<g><rect x="-65" y="16" width="130" height="24" rx="6" fill="#fff9ee"/><text y="32" textAnchor="middle" fontSize="11" fill="#263f32">{p.name.slice(0,12)}</text></g>}</g>;})}
   </svg>
   <div className="tg-map-tools"><button aria-label="放大" onClick={()=>setZoom(z=>Math.min(17,z+1))}>＋</button><button aria-label="縮小" onClick={()=>setZoom(z=>Math.max(9,z-1))}>−</button><button aria-label="重新置中" onClick={()=>{setCenter(centerOf(places));setZoom(fitZoom(places));}}>⌖</button></div>
   <div className="tg-map-pan"><button aria-label="向西移動" onClick={()=>pan(-140,0)}>←</button><button aria-label="向北移動" onClick={()=>pan(0,100)}>↑</button><button aria-label="向南移動" onClick={()=>pan(0,-100)}>↓</button><button aria-label="向東移動" onClick={()=>pan(140,0)}>→</button></div>
   <a className="tg-map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
  </div>
  <p className="tg-caption">已定位 {valid.length} / {places.length} 個地點；未核實座標的候選可從下方清單開啟導航。地圖非即時車程或換電庫存。</p>
 </section>;
}
