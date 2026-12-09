import { useCallback, useEffect, useRef, useState } from "react";
import type { Place } from "./types";
export type LocationFix={lat:number;lng:number;accuracy:number;timestamp:number};
export function distanceMetres(origin:LocationFix|null,p:Pick<Place,"lat"|"lng">):number|null{
 if(!origin||p.lat===null||p.lng===null||!Number.isFinite(p.lat)||!Number.isFinite(p.lng))return null;
 const rad=Math.PI/180,dlat=(p.lat-origin.lat)*rad,dlng=(p.lng-origin.lng)*rad;
 const a=Math.sin(dlat/2)**2+Math.cos(origin.lat*rad)*Math.cos(p.lat*rad)*Math.sin(dlng/2)**2;
 return 6371000*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,a))));
}
export function distanceLabel(m:number):string{return m<995?Math.round(m/10)*10+" 公尺":(m/1000).toFixed(1)+" 公里";}
export function useNearby(enabled:boolean){
 const [fix,setFix]=useState<LocationFix|null>(null),[state,setState]=useState<"idle"|"loading"|"ready"|"error">("idle"),[message,setMessage]=useState("");
 const inFlight=useRef(false),lastAttempt=useRef(0),optedIn=useRef(false);
 const refresh=useCallback(()=>{
  optedIn.current=true;
  if(inFlight.current)return;
  if(!navigator.geolocation){setState("error");setMessage("此瀏覽器不支援定位");return;}
  inFlight.current=true;lastAttempt.current=Date.now();setState("loading");
  navigator.geolocation.getCurrentPosition(p=>{
   inFlight.current=false;setFix({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,timestamp:p.timestamp});setState("ready");setMessage("");
  },e=>{
   inFlight.current=false;
   if(e.code===1)optedIn.current=false;
   setFix(null);setState("error");setMessage(e.code===1?"請在瀏覽器設定允許定位":e.code===3?"定位逾時，請重新定位":"無法取得位置，請確認定位服務");
  },{enableHighAccuracy:true,timeout:12000,maximumAge:0});
 },[]);
 useEffect(()=>{
  if(!enabled)return;
  const onVisible=()=>{
   if(optedIn.current&&document.visibilityState==="visible")refresh();
  };
  const onFocus=()=>{
   if(Date.now()-lastAttempt.current>1500)onVisible();
  };
  const onPageShow=(event:PageTransitionEvent)=>{
   if(event.persisted)onVisible();
  };
  let cancelled=false;
  // Returning users may have already granted permission before this mount.
  navigator.permissions?.query({name:"geolocation"}).then(permission=>{
   if(!cancelled&&permission.state==="granted"&&Date.now()-lastAttempt.current>1500)refresh();
  }).catch(()=>{});
  document.addEventListener("visibilitychange",onVisible);
  window.addEventListener("focus",onFocus);
  window.addEventListener("pageshow",onPageShow);
  return()=>{
   cancelled=true;
   document.removeEventListener("visibilitychange",onVisible);
   window.removeEventListener("focus",onFocus);
   window.removeEventListener("pageshow",onPageShow);
  };
 },[enabled,refresh]);
 return {fix,state,message,refresh};
}
