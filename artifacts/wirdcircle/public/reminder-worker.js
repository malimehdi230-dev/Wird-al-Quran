const readerUrl = new URL("/?tab=read", self.location.origin).href;

self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("A moment for your daily Wird", {
      body: "Your Quran reading goal is waiting. Tap to open the reader.",
      icon: "/quran-icon-192.png",
      tag: "daily-wird",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const app = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (app) {
      const reader = await app.navigate(readerUrl).catch(() => null);
      if (reader) return reader.focus();
    }
    return self.clients.openWindow(readerUrl);
  })());
});
