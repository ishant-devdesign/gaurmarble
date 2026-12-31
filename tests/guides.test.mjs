import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { seedGuides } from "../lib/guides/seed.ts";
import { safeGuideLink, safeGuideImage } from "../lib/guides/links.ts";
import { publicLocation } from "../lib/analytics/events.ts";

test("original seed guides have valid slugs, relationships and no fabricated dates", () => {
  assert.equal(seedGuides.length, 5);
  const slugs = new Set(seedGuides.map(g => g.slug));
  assert.equal(slugs.size, seedGuides.length);
  for (const g of seedGuides) {
    assert.match(g.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal(g.publishedAt, null);
    assert.equal(g.updatedAt, null);
    assert.ok(g.blocks.length >= 8);
    for (const slug of g.relatedSlugs ?? []) assert.ok(slugs.has(slug) && slug !== g.slug);
    for (const source of g.sources ?? []) assert.ok(safeGuideLink(source.href));
  }
  const sql=fs.readFileSync(new URL("../supabase/migrations-review/10_seed_guides.sql",import.meta.url),"utf8");
  for (const g of seedGuides) assert.ok(sql.includes("'" + g.slug + "'"));
  assert.match(sql,/ON CONFLICT \(slug\) DO NOTHING/);
});

test("renderer ignores scripting links, arbitrary external media and credentialed URLs", () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL="https://example.supabase.co";
  assert.equal(safeGuideLink("/catalogue"),"/catalogue");
  assert.equal(safeGuideLink("javascript:alert(1)"),undefined);
  assert.equal(safeGuideLink("//example.org"),undefined);
  assert.equal(safeGuideLink("https://user:pass@example.org"),undefined);
  assert.equal(safeGuideImage("/blackmarble.png"),"/blackmarble.png");
  assert.equal(safeGuideImage("https://example.org/photo.jpg"),undefined);
  assert.equal(safeGuideImage("https://example.supabase.co/storage/v1/object/public/guide-images/photo.webp"),"https://example.supabase.co/storage/v1/object/public/guide-images/photo.webp");
  assert.equal(safeGuideImage("https://example.supabase.co/storage/v1/object/public/other/private.jpg"),undefined);
});

test("new public routes respect exact hostname, slug and UUID formats; no query strings", () => {
  const origin="https://gaurmarble.com";
  assert.equal(publicLocation(origin,"/guides/stone-care"), origin+"/guides/stone-care");
  assert.equal(publicLocation(origin,"/catalogue/stone/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"),origin+"/catalogue/stone/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
  for(const path of ["/guides/name?email=test","/guides/a/b","/catalogue/stone/secret","/admin/guides"]) assert.equal(publicLocation(origin,path),null);
});
