"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {reserveState}=require("../lib/joke-limits");
const initial={version:1,day:"2026-12-15",daily:0,clients:{}};
test("15 reservations per client, no daily reset of client lifetime",()=>{
 let state=initial;for(let i=0;i<15;i++){const next=reserveState(state,"a",initial.day);state=next.state;assert.equal(next.remaining,14-i);}
 assert.throws(()=>reserveState(state,"a","2026-12-16"),{status:429});
 assert.equal(reserveState(state,"b","2026-12-16").remaining,14);
});
test("global day cap resets next day",()=>{
 assert.throws(()=>reserveState({...initial,daily:100},"b",initial.day),{status:429});
 assert.equal(reserveState({...initial,daily:100},"b","2026-12-16").state.daily,1);
});
test("corrupted state fails closed",()=>assert.throws(()=>reserveState({},"a",initial.day),{status:503}));
