import { test } from "node:test";
import assert from "node:assert/strict";
import { assessPlace, discoveryContext, rankPlaces, scenarioMatches, suggestedWalk } from "../../app/features/trip-guide/recommendations";
import type { GuideData, Place, Slot } from "../../app/features/trip-guide/types";
const place = (id: string, overrides: Partial<Place> = {}): Place => ({
  id, name:id, day:2, category:"景點", area:"北埔", description:"老街歷史建築", duration:"15–20 分鐘", price:"", status:"候選", notes:"", address:"北埔", lat:null,lng:null,source_url:"",booking_url:"",photo_url:"",photo_credit:"",rank:"A",...overrides,
});
const data = (places: Place[], slots: Slot[] = []): GuideData => ({places,slots,role:"owner",meta:{},reactions:[],visits:[]} as unknown as GuideData);
const fixed: Slot={id:"reservation",day:2,title:"洋樓預約",start_time:"14:15",end_time:"15:15",kind:"fixed",notes:"",selected_place_id:"v4-jiang",skipped:0,booking_status:"confirmed",travel_minutes:15,buffer_minutes:15};
const slot: Slot={id:"test-slot",day:2,title:"自由探索",start_time:"12:00",end_time:"14:15",kind:"flex",notes:"",selected_place_id:null,skipped:0};

test("recommendations prioritize time fit, preserve the fixed reservation, and respect both travelers' votes",()=>{
  const short=place("short"),long=place("long",{rank:"S",duration:"90 分鐘"}),booked=place("v4-jiang"),liked=place("liked",{rank:"B"});
  const d=data([short,long,booked,liked],[slot,fixed]);
  d.reactions=[{place_id:liked.id,role:"owner",vote:1,favorite:0},{place_id:liked.id,role:"guest",vote:0,favorite:1}];
  const ctx=discoveryContext(d,d.slots,2,13*60, null,undefined,slot);
  assert.equal(ctx.available,45);
  assert.equal(ctx.next?.id,fixed.id);
  const ranked=rankPlaces(d.places,ctx);
  assert.equal(ranked[0].place.id,liked.id);
  assert.equal(assessPlace(booked,ctx).status,"已預約，依固定時間前往");
  assert.equal(assessPlace(long,ctx).rank,4);
  assert.equal(scenarioMatches(liked,"我們都想去",ctx),true);
  assert.equal(scenarioMatches(short,"只剩半小時",ctx),true);
  assert.equal(scenarioMatches(long,"只剩半小時",ctx),false);
});

test("Saturday opening hours, completed stops, and documented local walk sequence are respected",()=>{
 const street=place("v4-beipu-street"),temple=place("v4-citian"),booked=place("v4-jiang");
 const closed=place("closed",{opening_hours:'{"6":[]}'});
 const d=data([street,temple,booked,closed],[slot,fixed]);
 const ctx=discoveryContext(d,d.slots,2,12*60,null,undefined,slot);
 assert.equal(assessPlace(closed,ctx).rank,4);
 assert.deepEqual(suggestedWalk(rankPlaces([street,temple],ctx),ctx).map(p=>p.id),["v4-beipu-street","v4-citian","v4-jiang"]);
 d.visits=[{slot_id:slot.id,place_id:street.id,position:0,completed_at:"2027-01-02"}];
 assert.equal(assessPlace(street,ctx).seen,true);
});
