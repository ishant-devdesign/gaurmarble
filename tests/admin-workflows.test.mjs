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
