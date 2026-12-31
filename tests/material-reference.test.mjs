import test from "node:test";
import assert from "node:assert/strict";
import { findMaterialReference,appendMaterialNote,removeMaterialNote } from "../lib/catalogue/material-reference.ts";

test("material references use exact confirmed category; entered trade words provide reading hints only",()=>{
  const marble=findMaterialReference("Mango Marble",["Marble"]);
  assert.equal(marble.basis,"confirmed-type");assert.equal(marble.reference.key,"marble");
  assert.match(marble.reference.href,/^https:\/\/www\.naturalstoneinstitute\.org\//);
  const title=findMaterialReference("Mango Marble",[]);
  assert.equal(title.basis,"name-hint");
  assert.equal(appendMaterialNote("Original description",title),"Original description");
  assert.equal(findMaterialReference("Unverified brand",["Marble effect"]),null);
  assert.equal(findMaterialReference("Mango Marble",["Onyx"]),null);
  assert.equal(findMaterialReference("Mango Marble",["Marble","Onyx"]),null);
  assert.equal(findMaterialReference("Marble Granite",[]),null);
  assert.equal(findMaterialReference("Granite",["Granite"],true),null);
  assert.equal(findMaterialReference("Dolomitic Limestone",[]).reference.key,"dolomite");
});

test("curated notes are attributed general background, never automatically applied or duplicated",()=>{
  for(const name of ["Granite","Marble","Onyx","Serpentine","Limestone","Travertine","Dolomite","Sandstone","Quartzite","Slate","Soapstone"]){
    const match=findMaterialReference("",[name]);
    assert.ok(match, name);
    assert.equal(match.basis,"confirmed-type");
    assert.match(match.reference.summary,/\./);
    assert.match(match.reference.publicNote,/Natural Stone Institute/);
    assert.match(match.reference.href,/^https:\/\/www\.naturalstoneinstitute\.org\//);
    assert.doesNotMatch(match.reference.publicNote,/guaranteed|certified|waterproof|slip[- ]proof|imported from|quarried in/i);
    const inserted=appendMaterialNote("Current draft.",match);
    assert.notEqual(inserted,"Current draft.");
    assert.equal(appendMaterialNote(inserted,match),inserted);
    assert.equal(removeMaterialNote(inserted,match),"Current draft.");
  }
  assert.equal(appendMaterialNote("Current draft.",null),"Current draft.");
});
