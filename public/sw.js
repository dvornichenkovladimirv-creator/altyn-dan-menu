// Сервис-воркер только для уведомлений: показывает пришедшее напоминание и открывает нужный экран по нажатию.
self.addEventListener("push", (event) => {
  let note = { title: "Здоровье", body: "", url: "/", tag: "note" };
  try { note = { ...note, ...event.data.json() }; } catch {}
  event.waitUntil(self.registration.showNotification(note.title, {
    body: note.body, tag: note.tag, icon: "/icon-192.png", badge: "/icon-192.png", data: { url: note.url },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => "focus" in c);
    return open ? open.navigate(url).then((c) => (c || open).focus()) : self.clients.openWindow(url);
  }));
});
