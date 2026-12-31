import test from "node:test";
import assert from "node:assert/strict";
import {reviewedReferenceTags} from "../lib/catalogue/reviewed-reference-tags.ts";
const groups=[{id:"material",name:"Stone Type",tags:[{id:"marble",name:"Marble"},{id:"onyx",name:"Onyx"}]},{id:"color",name:"Color",tags:[{id:"yellow",name:"Yellow"}]},{id:"origin",name:"Origin",tags:[{id:"kish",name:"Kishangarh"}]}];
test("reviewed description uses exact labels and creates no new taxonomy",()=>{
 assert.deepEqual(reviewedReferenceTags("Mango Marble","Yellow, supplier confirmed Kishangarh",groups).map(x=>x.id),["marble","yellow","kish"]);
 assert.deepEqual(reviewedReferenceTags("Marbletone","Yellowish pattern in an unknown stone",groups),[]);
 assert.deepEqual(reviewedReferenceTags("Unknown","",groups),[]);
});
