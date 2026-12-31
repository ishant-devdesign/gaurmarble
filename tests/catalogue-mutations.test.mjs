import test from "node:test";
import assert from "node:assert/strict";
import { requireCatalogueMutation, catalogueReturnUrl } from "../lib/admin/catalogue-mutations.ts";
const id="550e8400-e29b-41d4-a716-446655440000";
test("actual catalogue response contracts confirm each stage", async()=>{
  assert.equal((await requireCatalogueMutation(Response.json({draft:{id}}),"create")).draft.id,id);
  assert.equal((await requireCatalogueMutation(Response.json({entry:{id}}),"update",id)).entry.id,id);
  assert.equal((await requireCatalogueMutation(Response.json({imageUrl:"/fixture.jpg"}),"image")).imageUrl,"/fixture.jpg");
  assert.equal((await requireCatalogueMutation(Response.json({success:true}),"tags")).success,true);
  assert.equal((await requireCatalogueMutation(Response.json({success:true}),"publish")).success,true);
});
test("failed or ambiguous HTTP and mismatched record never confirm a mutation",async()=>{
  for(const stage of ["create","update","image","tags","publish"]){
    await assert.rejects(()=>requireCatalogueMutation(Response.json({error:"fixture"},{status:500}),stage,id));
    await assert.rejects(()=>requireCatalogueMutation(Response.json({}),stage,id));
    await assert.rejects(()=>requireCatalogueMutation(new Response("not json"),stage,id));
  }
  await assert.rejects(()=>requireCatalogueMutation(Response.json({entry:{id:"another"}}),"update",id));
  await assert.rejects(()=>requireCatalogueMutation(Response.json({success:false}),"publish"));
});
test("return highlight only encodes a valid saved UUID and never arbitrary query text",()=>{
  assert.equal(catalogueReturnUrl(id),"/admin/inventory?recent="+id);
  for(const value of [null,undefined,"","?recent=bad","javascript:evil"])assert.equal(catalogueReturnUrl(value),"/admin/inventory");
});
