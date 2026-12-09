import test from "node:test";
import assert from "node:assert/strict";
import { minutes, validRange, overlaps, nextRange } from "../../app/features/trip-guide/itinerary";
import type { Slot } from "../../app/features/trip-guide/types";
const slot:Slot={id:"one",day:1,start_time:"10:00",end_time:"11:00",title:"test",kind:"flex",notes:"",selected_place_id:null,skipped:0};
test("time validation",()=>{assert.equal(minutes("00:00"),0);assert.equal(minutes("24:00"),null);assert.equal(minutes("10:99"),null);assert.equal(validRange("10:00","11:00"),true);assert.equal(validRange("11:00","10:00"),false);assert.equal(validRange("11:00","11:00"),false);});
test("overlap respects day, skipped and adjacent windows",()=>{assert.equal(overlaps(slot,{...slot,start_time:"10:30",end_time:"11:30"}),true);assert.equal(overlaps(slot,{...slot,start_time:"11:00",end_time:"12:00"}),false);assert.equal(overlaps(slot,{...slot,day:2}),false);assert.equal(overlaps(slot,{...slot,skipped:1}),false);});
test("new slot defaults to after the final activity",()=>{assert.deepEqual(nextRange([slot],1),["11:00","12:00"]);assert.deepEqual(nextRange([slot],2),["08:00","09:00"]);assert.deepEqual(nextRange([{...slot,end_time:"23:59"}],1),["23:00","23:59"]);});
