self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request));
});

// No customer details on the lock screen. Opening the inquiry still requires admin access.
self.addEventListener("push", (event) => {
  let data;
  try { data = event.data.json(); } catch { return; }
  if (!data || !/^[0-9a-f-]{36}$/i.test(data.requestId)) return;
  event.waitUntil(self.registration.showNotification("Gaur Marble & Granite", {
    body: "New website inquiry. Tap to open.",
    icon: "/web-app-manifest-192x192.png",
    tag: "inquiry-" + data.requestId,
    data: { requestId: data.requestId }
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const id = event.notification.data?.requestId;
  const path = typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)
    ? "/admin/messages?inquiry=" + encodeURIComponent(id) : "/admin/messages";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const admin = windows.find(c => new URL(c.url).origin === self.location.origin && new URL(c.url).pathname.startsWith("/admin/"));
    if (admin) { await admin.navigate(path); await admin.focus(); }
    else await self.clients.openWindow(path);
  })());
});
