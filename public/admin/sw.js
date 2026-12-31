self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request));
});

// Private by default. Only explicit, server-selected detailed payloads may reveal
// bounded customer details; opening either alert still requires admin access.
self.addEventListener("push", (event) => {
  let data;
  try { data = event.data.json(); } catch { return; }
  if (!data || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.requestId)) return;
  const body = data.preview === "detailed" && typeof data.body === "string" && data.body.length <= 1000
    ? data.body : "New website inquiry. Tap to open.";
  event.waitUntil(self.registration.showNotification("Gaur Marble & Granite", {
    body,
    icon: "/web-app-manifest-192x192.png",
    tag: "inquiry-" + data.requestId,
    data: { requestId: data.requestId }
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const id = event.notification.data?.requestId;
  const path = typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ? "/admin/messages?inquiry=" + encodeURIComponent(id) : "/admin/messages";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const admin = windows.find(c => new URL(c.url).origin === self.location.origin && new URL(c.url).pathname.startsWith("/admin/"));
    if (admin) { await admin.navigate(path); await admin.focus(); }
    else await self.clients.openWindow(path);
  })());
});
