// Run after a local production build configured with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
// and dummy keys only. This mock server never contacts a database or email provider.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
const stone = { id: "550e8400-e29b-41d4-a716-446655440000", name: "Test Stone", serial_number: "TEST-001" };
const stored = [];
const fixture = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:54321");
  function send(data, status = 200) { res.writeHead(status, {"Content-Type": "application/json"}); res.end(JSON.stringify(data)); }
  if (url.pathname === "/rest/v1/contact_messages") {
    if (req.method === "GET") return send(stored.filter(x => x.request_id === url.searchParams.get("request_id")?.slice(3)).map(x => ({request_hash:x.request_hash})));
    if (req.method === "HEAD") { res.writeHead(200, {"Content-Range":"0-0/0"}); return res.end(); }
    let raw = ""; for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    if (req.method === "POST") {
      if (stored.some(x => x.request_id === body.request_id)) return send({code:"23505",message:"duplicate"}, 409);
      stored.push(body); return send({}, 201);
    }
    if (req.method === "PATCH") {
      const row = stored.find(x => x.request_id === url.searchParams.get("request_id")?.slice(3));
      if (row) Object.assign(row,body);
      return send({}, 204);
    }
  }
  if (url.pathname === "/rest/v1/catalogue_entries") {
    const ids = url.searchParams.get("id") || "";
    return send(ids.includes(stone.id) ? [stone] : []);
  }
  if (url.pathname === "/rest/v1/system_settings") {
    // Simulated unavailable SMTP config: no actual mail can be sent.
    return send({ code: "PGRST116", message: "No settings in test" }, 406);
  }
  return send({error:"Unexpected test request"}, 404);
});
test("production-style inquiry API: validation, quote snapshot, SMTP failure durability, duplicate retry", { timeout: 45000 }, async () => {
  fixture.listen(54321, "127.0.0.1"); await once(fixture,"listening");
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","54322"], {
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-only", SUPABASE_SERVICE_ROLE_KEY: "test-only", NEXT_TELEMETRY_DISABLED:"1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = ""; app.stdout.on("data", chunk => log += chunk); app.stderr.on("data", chunk => log += chunk);
  try {
    for (let i=0;i<100;i++) {
      try { if ((await fetch("http://127.0.0.1:54322/")).ok) break; } catch { /* waiting */ }
      await new Promise(r => setTimeout(r,200));
    }
    const post = async body => {
      const r = await fetch("http://127.0.0.1:54322/api/contact", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      return [r.status,await r.json()];
    };
    const body = {requestId:randomUUID(),name:"Fixture User",email:"test@example.invalid",phone:"",message:"Hello",items:[{id:stone.id,quantity:"2 slabs",notes:"<test>"}]};
    assert.equal((await post({...body,email:"bad"}))[0],400);
    assert.equal((await post({...body,items:[{id:randomUUID()}]}))[0],422);
    assert.equal(stored.length,0);
    assert.deepEqual(await post(body),[200,{success:true}]);
    assert.equal(stored.length,1);
    assert.equal(stored[0].quote_items[0].name,stone.name);
    assert.equal(stored[0].quote_items[0].quantity,"2 slabs");
    assert.equal(stored[0].notification_status,"failed");
    assert.deepEqual(await post(body),[200,{success:true,duplicate:true}]);
    assert.equal(stored.length,1);
    assert.equal((await post({...body,message:"different"}))[0],409);
  } catch (err) { throw new Error(`Integration failed: ${err.message}\n${log}`); }
  finally { app.kill("SIGTERM"); fixture.close(); }
});
