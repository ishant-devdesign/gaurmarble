import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
// The homepage hero's three pill images are deliberately curated; preserve
// those exact sources rather than substituting unrelated stone textures.
test("homepage retains the three original curated hero images in order",async()=>{
 const source=await readFile(new URL("../components/public/home/HomeHero.tsx",import.meta.url),"utf8");
 const matches=[...source.matchAll(/url\('(https:\/\/[^']+)'\)/g)].map(m=>m[1]);
 assert.deepEqual(matches,[
  "https://images.stockcake.com/public/1/3/6/13632d00-b14f-48b2-bda2-f06544a008e0_large/golden-marble-waves-stockcake.jpg",
  "https://media.istockphoto.com/id/1162167657/photo/hand-painted-background-with-mixed-liquid-blue-and-golden-paints-abstract-fluid-acrylic.jpg?s=612x612&w=0&k=20&c=DiYltrxEBUFjhhltHriX4WVPRxiPqgQhTBC5R7_C6Ik=",
  "https://cdn.msisurfaces.com/images/colornames/fantasy-black-marble.jpg",
 ]);
 assert.ok(source.includes("url('/carrara-statuarietto-close-up.jpg')"));
 assert.ok(source.includes("url('/herohand-optimized.webp')"));
});
