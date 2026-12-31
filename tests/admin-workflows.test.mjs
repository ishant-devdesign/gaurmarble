import test from "node:test";
import assert from "node:assert/strict";
import { actionLabel, eligible, matchesView, mergeRows, providerForHost, validateMessageIds } from "../lib/admin/inbox.ts";
import { inventoryPage, searchExpression, tagFilterAliases } from "../lib/admin/inventory.ts";
const one="550e8400-e29b-41d4-a716-446655440000", two="550e8400-e29b-41d4-a716-446655440001";
test("inbox membership and action eligibility preserve bin/archived safety",()=>{
  const fresh={id:one,status:"new",deleted_at:null}, read={...fresh,status:"read"};
  assert.equal(matchesView(fresh,"unread"),true);
  assert.equal(matchesView(read,"unread"),false);
  assert.equal(matchesView(read,"inbox"),true);
  assert.equal(eligible(fresh,"mark-read"),true);
  assert.equal(eligible(read,"mark-read"),false);
  assert.equal(eligible(read,"mark-unread"),true);
  const archived={...fresh,status:"archived"};
  assert.equal(matchesView(archived,"inbox"),false);
  assert.equal(eligible(archived,"unarchive"),true);
  assert.equal(eligible(archived,"permanent-delete"),false);
  const deleted={...fresh,deleted_at:"2026-12-31"};
  assert.equal(matchesView(deleted,"bin"),true);
  assert.equal(eligible(deleted,"restore"),true);
  assert.equal(eligible(deleted,"permanent-delete"),true);
  assert.equal(eligible(deleted,"archive"),false);
  assert.equal(actionLabel("delete"),"Move to bin");
});
test("merge cursor pages and realtime update without duplicate IDs",()=>{
  const fresh={id:one,status:"new"}, updated={id:one,status:"read"}, second={id:two,status:"new"};
  assert.deepEqual(mergeRows([fresh],[updated,second]),[updated,second]);
  assert.deepEqual(validateMessageIds([one,one,two]),[one,two]);
  assert.equal(validateMessageIds(["bad"]),null);
  assert.equal(validateMessageIds([]),null);
  assert.equal(validateMessageIds(Array(101).fill(one)),null);
});
test("filter aliases use exact validated UUIDs and distinct inner embedding names",()=>{
  assert.deepEqual(tagFilterAliases(`${one},${two},${one}`),[{id:one,alias:"filter_tag_0"},{id:two,alias:"filter_tag_1"}]);
  assert.equal(tagFilterAliases("bad,tag"),null);
  assert.deepEqual(tagFilterAliases(null),[]);
  assert.equal(inventoryPage("NaN",1,100),1);
  assert.equal(inventoryPage("0",1,100),1);
  assert.equal(inventoryPage("1.5",1,100),1);
  assert.equal(inventoryPage("900",1,100),100);
  assert.equal(searchExpression('Stone,"A"',['name','description']),'name.ilike."%Stone,\\"A\\"%",description.ilike."%Stone,\\"A\\"%"');
});
test("SMTP provider derives from existing host, not a new schema column",()=>{
  assert.equal(providerForHost("smtp.zoho.in"),"zoho");
  assert.equal(providerForHost("smtp.office365.com"),"outlook");
  assert.equal(providerForHost("smtp.gmail.com"),"gmail");
  assert.equal(providerForHost("smtp.mail.yahoo.com"),"yahoo");
  assert.equal(providerForHost("mail.example.invalid"),"custom");
});
import { publishDraft, validSerial } from "../lib/admin/draft-workflow.ts";
test("new-entry retries reuse saved draft and uploaded image instead of duplicate creation", async()=>{
  const checkpoint={entryId:null,uploadedImage:null}, details={serialNumber:"ST-123",name:"Granite",description:""}, image={file:"fixture"};
  const calls=[]; let fail=true;
  const ops={create:async()=>{calls.push("create");return one;},update:async()=>{calls.push("update");},upload:async()=>{calls.push("upload");},tags:async()=>{calls.push("tags");if(fail)throw new Error("fixture failure");},publish:async()=>{calls.push("publish");}};
  await assert.rejects(publishDraft(checkpoint,details,image,[two],ops),/failure/);
  assert.equal(checkpoint.entryId,one);assert.equal(checkpoint.uploadedImage,image);
  fail=false;await publishDraft(checkpoint,details,image,[two],ops);
  assert.deepEqual(calls,["create","upload","tags","update","tags","publish"]);
  assert.ok(validSerial("ST-123"));assert.ok(!validSerial("bad serial"));assert.ok(!validSerial("x".repeat(81)));
});
import { missingRequiredGroups, newlyMissingGroups, invalidTagIds, requiredGroupLabel, orderEntryTagGroups } from "../lib/admin/required-tags.ts";
test("mandatory group validation and non-worsening legacy edits",()=>{
 const groups=["Color","Thickness","Finish","Stone Type","Application","Size"].map((name,i)=>({id:String(i),name,slug:name.toLowerCase().replace(" ","-"),tags:[{id:"tag-"+i}]}));
 assert.deepEqual(missingRequiredGroups(groups,["tag-0","tag-1","tag-2","tag-3"]),[]);
 assert.deepEqual(missingRequiredGroups(groups,["tag-0","tag-4","tag-5"]),["Thickness","Finish","Stone Type"]);
 assert.deepEqual(newlyMissingGroups(groups,["tag-0"],["tag-0","tag-4"]),[]);
 assert.deepEqual(newlyMissingGroups(groups,["tag-0","tag-1"],["tag-0"]),["Thickness"]);
 assert.deepEqual(invalidTagIds(groups,["tag-0","bad"]),["bad"]);
});


test("phone editor prioritizes required classifications without mutating taxonomy",()=>{
 const groups=[
  {id:"optional",name:"Pattern",tags:[{id:"p"}]},
  {id:"size",name:"Thickness",tags:[{id:"t"}]},
  {id:"shade",name:"Colour",slug:"colour",tags:[{id:"c"}]},
  {id:"material",name:"Material",slug:"stone-type",tags:[{id:"s"}]},
  {id:"finish",name:"Finish",tags:[{id:"f"}]},
  {id:"extra",name:"Application",tags:[{id:"a"}]},
 ];
 assert.equal(requiredGroupLabel(groups[2]),"Color");
 assert.equal(requiredGroupLabel(groups[3]),"Stone Type");
 assert.equal(requiredGroupLabel(groups[0]),null);
 assert.deepEqual(orderEntryTagGroups(groups).map(g=>g.id),["material","shade","finish","size","optional","extra"]);
 assert.equal(groups[0].id,"optional","the original taxonomy ordering remains unchanged");
 assert.deepEqual(missingRequiredGroups(groups,["s","c","f","t"]),[]);
});
