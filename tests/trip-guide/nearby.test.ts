import test from "node:test";
import assert from "node:assert/strict";
import {distanceMetres,distanceLabel} from "../../app/features/trip-guide/nearby";
const origin={lat:24.8,lng:120.97,accuracy:10,timestamp:0};
test("zero, missing, and nearby distances",()=>{
 assert.equal(distanceMetres(origin,{lat:24.8,lng:120.97}),0);
 assert.equal(distanceMetres(origin,{lat:null,lng:null}),null);
 assert.equal(distanceMetres(null,{lat:24.8,lng:120.97}),null);
 const m=distanceMetres(origin,{lat:24.81,lng:120.97})!;
 assert.ok(m>1110&&m<1120);
 assert.equal(distanceLabel(m),"1.1 公里");
});
