import assert from "node:assert/strict";
import test from "node:test";
import { publicLocation, eventParams, CONSENT_KEY, MEASUREMENT_ID, readConsent, setConsent, syncAnalytics, stopAnalytics, trackAnalytics } from "../lib/analytics/events.ts";
import { pageMetadata, publicPages, SITE_URL } from "../lib/seo.ts";

test("only public production routes may be measured", () => {
  assert.equal(publicLocation(SITE_URL, "/catalogue"), SITE_URL + "/catalogue");
  for (const path of ["/admin", "/api/contact", "/catalogue?email=private@example.test", "/unknown"]) assert.equal(publicLocation(SITE_URL, path), null);
  assert.equal(publicLocation("https://gaur-marble.vercel.app", "/"), null);
  assert.equal(publicLocation("http://localhost:3000", "/"), null);
});

test("event parameters use constants and strip unexpected properties", () => {
  assert.deepEqual(eventParams("generate_lead", { lead_channel: "contact_form", email: "private@example.test" }), { lead_channel: "contact_form" });
  assert.deepEqual(eventParams("shortlist_add", { item_type: "stone", serial: "123" }), { item_type: "stone" });
  assert.deepEqual(eventParams("contact_click", { contact_method: "phone", contact_placement: "footer", url: "tel:123" }), { contact_method: "phone", contact_placement: "footer" });
  assert.equal(eventParams("contact_click", { contact_method: "sms", contact_placement: "footer" }), null);
  assert.equal(eventParams("generate_lead", { lead_channel: "private@example.test" }), null);
});

test("consent and route gate: no pre-consent analytics, sanitized pageviews and events, revocation", () => {
  const data = new Map();
  const appended = [];
  let cookie = "";
  globalThis.window = new EventTarget();
  window.location = { origin: SITE_URL, pathname: "/", search: "?email=private@example.test" };
  globalThis.localStorage = { getItem: (key) => data.get(key) || null, setItem: (key, value) => data.set(key, value) };
  globalThis.document = { createElement: () => ({}), head: { appendChild: (node) => appended.push(node) }, get cookie() { return cookie; }, set cookie(value) { cookie = value; } };
  const rows = () => (window.dataLayer || []).map((row) => Array.from(row));
  const events = () => rows().filter(([kind]) => kind === "event");
  try {
    assert.equal(readConsent(), null);
    syncAnalytics("/");
    trackAnalytics("generate_lead", { lead_channel: "contact_form" });
    assert.equal(appended.length, 0, "no optional script pre-consent");
    setConsent("necessary");
    syncAnalytics("/");
    assert.equal(appended.length, 0);
    setConsent("accepted");
    syncAnalytics("/");
    syncAnalytics("/");
    assert.equal(appended.length, 1);
    assert.equal(events().length, 1);
    assert.equal(appended[0].referrerPolicy, "no-referrer");
    assert.equal(events()[0][2].page_location, SITE_URL + "/");
    trackAnalytics("generate_lead", { lead_channel: "contact_form", message: "SECRET" });
    assert.equal(events().length, 2);
    assert.equal(events()[1][2].send_to, MEASUREMENT_ID);
    window.location.pathname = "/catalogue";
    syncAnalytics("/catalogue");
    assert.equal(events().length, 3);
    trackAnalytics("shortlist_add", { item_type: "stone" });
    window.location.pathname = "/admin";
    trackAnalytics("generate_lead", { lead_channel: "contact_form" });
    syncAnalytics("/admin");
    assert.equal(events().length, 4);
    window.location.pathname = "/legacy";
    syncAnalytics("/legacy");
    assert.equal(events().length, 5);
    setConsent("necessary");
    trackAnalytics("contact_click", { contact_method: "phone", contact_placement: "footer" });
    assert.equal(events().length, 5);
    assert.equal(window["ga-disable-G-05S278BV47"], true);
    assert.equal(data.get(CONSENT_KEY), "necessary");
    assert.doesNotMatch(JSON.stringify(rows()), /private@example\.test|SECRET|\?email=/);
  } finally {
    stopAnalytics();
    delete globalThis.window; delete globalThis.localStorage; delete globalThis.document;
  }
});
test("page metadata canonical and social URLs use production only", () => {
  for (const route of Object.keys(publicPages)) {
    const metadata = pageMetadata(route);
    const expectation = SITE_URL + (route === "/" ? "" : route);
    assert.equal(metadata.alternates.canonical, expectation);
    assert.equal(metadata.openGraph.url, expectation);
    assert.ok(metadata.title.length > 10);
  }
});
