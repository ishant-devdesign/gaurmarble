import test from "node:test";
import assert from "node:assert/strict";
import { stoneIdPattern, stonePath, stoneDescription, safeJsonLd } from "../lib/catalogue/public-stone.ts";

const id = "550E8400-E29B-41D4-A716-446655440001";
const stone={id,serial_number:"M-12",name:"Marble sample",description:null,image_url:null,updated_at:null,tags:[
  {id:"color",name:"White",group:{name:"Color",icon:"palette"}},
  {id:"type",name:"Marble",group:{name:"Stone Type",icon:"gem"}},
  {id:"finish",name:"White",group:{name:"Other",icon:"tag"}}
]};
test("stable lowercase stone URL independent of entry name",()=>{
  assert.ok(stoneIdPattern.test(id));
  assert.equal(stonePath(id),"/catalogue/stone/550e8400-e29b-41d4-a716-446655440001");
  for (const value of ["", "unknown", id+"/admin", id+"?q=1"]) assert.equal(stoneIdPattern.test(value),false);
});
test("descriptions only use published fields, ask for availability rather than invent stock or price",()=>{
  const result=stoneDescription(stone);
  assert.match(result,/White, Marble/);
  assert.match(result,/M-12/);
  assert.match(result,/availability and a quote/);
  assert.equal(result.match(/White/g).length,1);
  assert.match(stoneDescription({...stone,description:"Dark veins."}),/^Dark veins\./);
});
test("JSON-LD script safely escapes a catalogue entry containing HTML",()=>{
  const value={name:"</script><script>alert(1)</script>"};
  const json=safeJsonLd(value);
  assert.doesNotMatch(json,/<\/script>/i);
  assert.deepEqual(JSON.parse(json),value);
});
