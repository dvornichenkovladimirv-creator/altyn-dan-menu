"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { dropOps, flush, pendingCount, useOnline, useOps } from "@/lib/outbox";

// Экраны, которые нужны без сети. Их свежую копию держит сервис-воркер.
const KEEP = /^\/(workouts(\/(\d+|daily))?)?$/;

// Работа без сети: отправка очереди, копии экранов, полоса состояния и защита остальных форм.
export function Offline() {
  const online = useOnline(), ops = useOps(), path = usePathname(), router = useRouter();
  const [message, setMessage] = useState("");
  const [stuck, setStuck] = useState(false); // сеть будто есть, но отправить не вышло
  const [refreshing, start] = useTransition();
  const sent = useRef<string[]>([]);
  const changed = useRef(false); // после отправки очереди устарели копии всех экранов, а не только открытого
  const count = ops.length;

  const push = useCallback(async () => {
    if (!navigator.onLine) return;
    const r = await flush();
    setStuck(r.status !== "ok");
    if (r.status === "auth") setMessage("Войдите заново — записи сохранены на телефоне и отправятся после входа.");
    if (r.lost) setMessage(`Не принято записей: ${r.lost}. Скорее всего, упражнение уже удалено.`);
    if (r.done.length) { sent.current = r.done; start(() => router.refresh()); }
  }, [router]);

  // Принятые записи убираем из очереди, когда экран уже показывает данные с сервера.
  useEffect(() => {
    if (refreshing || !sent.current.length) return;
    const ids = sent.current; sent.current = [];
    changed.current = true;
    dropOps(ids);
    // Пока шла отправка, могли добавить ещё: остаток отправляем сразу, не дожидаясь повтора по таймеру.
    if (pendingCount()) window.dispatchEvent(new Event("outbox"));
  }, [refreshing]);

  useEffect(() => {
    const go = () => void push();
    const seen = () => { if (document.visibilityState === "visible") go(); };
    queueMicrotask(go);
    window.addEventListener("outbox", go); window.addEventListener("online", go); document.addEventListener("visibilitychange", seen);
    return () => { window.removeEventListener("outbox", go); window.removeEventListener("online", go); document.removeEventListener("visibilitychange", seen); };
  }, [push]);
  useEffect(() => {
    if (!count) return;
    const t = setInterval(() => void push(), 15000);
    return () => clearInterval(t);
  }, [count, push]);

  // Копия текущего экрана: после перехода и после каждой отправки очереди.
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !online || count) return;
    const t = setTimeout(async () => {
      try {
        await navigator.serviceWorker.register("/sw.js");
        const reg = await navigator.serviceWorker.ready;
        const urls = ["/", "/workouts", "/workouts/daily", path].filter((u, i, a) => KEEP.test(u) && a.indexOf(u) === i);
        reg.active?.postMessage({ type: "keep", urls, now: KEEP.test(path) ? path : "/", all: changed.current });
        changed.current = false;
      } catch {}
    }, 1500);
    return () => clearTimeout(t);
  }, [path, online, count]);

  // Остальные формы без сети не сработают: предупреждаем, а не теряем введённое.
  useEffect(() => {
    const guard = (e: SubmitEvent) => {
      if (navigator.onLine || (e.target as HTMLElement | null)?.closest?.("form[data-offline]")) return;
      e.preventDefault(); e.stopPropagation();
      setMessage("Нет сети. Это действие сработает, когда появится связь.");
    };
    document.addEventListener("submit", guard, true);
    return () => document.removeEventListener("submit", guard, true);
  }, []);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(t);
  }, [message]);

  const text = message || (!online ? `Нет сети. ${count ? `Ждут отправки: ${count}.` : "Подходы и вода сохранятся на телефоне."}` : stuck && count ? `Связь слабая. Ждут отправки: ${count}.` : "");
  if (!text) return null;
  return <p role="status" className="sticky top-0 z-30 -mx-4 -mt-6 mb-4 border-b border-line bg-accent-soft px-4 py-2 text-center text-sm font-medium">{text}</p>;
}
