// Сервис-воркер: уведомления и копии экранов для работы без сети.
const PAGES = "pages-v1", FILES = "files-v1";
const SLOW = 6000; // мс: если сеть еле живая, показываем сохранённую копию
const isFile = (url) => /^\/_next\/(static|image)/.test(url.pathname) || /\.(webp|png|jpg|svg|woff2)$/.test(url.pathname);

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Сохраняет экран и всё, что нужно ему для запуска. Страницу входа и ошибки не сохраняем.
async function keep(path) {
  const res = await fetch(path, { credentials: "same-origin", redirect: "manual" });
  if (!res.ok || !res.headers.get("content-type")?.includes("text/html")) return;
  const html = await res.clone().text();
  const files = await caches.open(FILES);
  if ((await files.keys()).length > 400) await caches.delete(FILES); // остатки старых версий
  const store = await caches.open(FILES);
  const urls = [...new Set([...(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? []), ...Array.from(html.matchAll(/<img[^>]* src="(\/[^"]+)"/g), (m) => m[1].replaceAll("&amp;", "&"))])];
  await Promise.all(urls.map(async (u) => {
    if (await store.match(u)) return;
    const f = await fetch(u).catch(() => null); if (f?.ok) await store.put(u, f); // без одной картинки экран всё равно нужен
  }));
  await (await caches.open(PAGES)).put(path, res);
}

let last = 0;
self.addEventListener("message", (event) => {
  const { type, urls = [], now, all } = event.data ?? {};
  if (type === "clear") event.waitUntil(caches.delete(PAGES));
  if (type === "keep") {
    // Текущий экран обновляем всегда, остальные — не чаще раза в пять минут.
    const rest = all || Date.now() - last > 300_000;
    if (rest) last = Date.now();
    event.waitUntil(Promise.allSettled(urls.filter((u) => rest || u === now).map(keep)));
  }
});

const EMPTY = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Нет сети</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#08080a;color:#f6f1e9;font:16px system-ui;text-align:center"><div style="padding:24px">
<h1 style="font-size:22px">Нет сети</h1><p style="color:#a19a8f">Этот экран без связи не открыть.</p>
<p><a href="/" style="color:#ff7a1a">Сегодня</a> &nbsp;·&nbsp; <a href="/workouts" style="color:#ff7a1a">Тренировки</a></p></div>`;

async function page(request, url) {
  const saved = await (await caches.open(PAGES)).match(url.pathname);
  const net = fetch(request);
  net.catch(() => {});
  try {
    if (!saved) return await net;
    return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error("slow")), SLOW))]);
  } catch {
    return saved ?? new Response(EMPTY, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

async function file(request) {
  const store = await caches.open(FILES);
  const saved = await store.match(request);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.status === 200 && res.type === "basic") store.put(request, res.clone()).catch(() => {});
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || request.headers.has("range")) return;
  if (request.mode === "navigate") {
    if (!/^\/(report|auth|login)/.test(url.pathname)) event.respondWith(page(request, url));
  } else if (isFile(url)) event.respondWith(file(request));
});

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
