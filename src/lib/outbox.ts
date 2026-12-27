"use client";

import { useSyncExternalStore } from "react";
import { MAX_OPS, type Op } from "./ops";
import type { SyncResult } from "@/app/sync/route";

// Очередь записей на телефоне. Лежит в localStorage, поэтому переживает закрытие приложения.
// Запись убирается, только когда сервер её принял и экран получил свежие данные.
const OPS = "outbox", NOTES = "food-notes";
export type FoodNote = { id: string; day: string; text: string };

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string; list: unknown[] }>();
const EMPTY: never[] = [];

function read<T>(key: string): T[] {
  let raw = "[]";
  try { raw = localStorage.getItem(key) ?? "[]"; } catch {}
  const hit = cache.get(key);
  if (hit?.raw === raw) return hit.list as T[];
  let list: unknown[] = [];
  try { const v = JSON.parse(raw); if (Array.isArray(v)) list = v; } catch {}
  cache.set(key, { raw, list });
  return list as T[];
}
// false — телефон не дал сохранить (память переполнена или закрыта).
function write(key: string, list: unknown[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(list)); } catch { return false; }
  listeners.forEach((l) => l());
  return true;
}
function subscribe(l: () => void) {
  listeners.add(l); window.addEventListener("storage", l);
  return () => { listeners.delete(l); window.removeEventListener("storage", l); };
}

export const useOps = () => useSyncExternalStore(subscribe, () => read<Op>(OPS), () => EMPTY as Op[]);
export const useFoodNotes = () => useSyncExternalStore(subscribe, () => read<FoodNote>(NOTES), () => EMPTY as FoodNote[]);

function netSubscribe(l: () => void) {
  window.addEventListener("online", l); window.addEventListener("offline", l);
  return () => { window.removeEventListener("online", l); window.removeEventListener("offline", l); };
}
export const useOnline = () => useSyncExternalStore(netSubscribe, () => navigator.onLine, () => true);

type NewOp = Op extends infer O ? (O extends Op ? Omit<O, "id"> : never) : never;
export function addOp(op: NewOp): boolean {
  const ok = write(OPS, [...read<Op>(OPS), { ...op, id: crypto.randomUUID() }]);
  if (ok) window.dispatchEvent(new Event("outbox"));
  return ok;
}
export const pendingCount = () => read<Op>(OPS).length;
export const dropOps = (ids: string[]) => write(OPS, read<Op>(OPS).filter((o) => !ids.includes(o.id)));
export const addNote = (day: string, text: string) => write(NOTES, [...read<FoodNote>(NOTES), { id: crypto.randomUUID(), day, text }]);
export const dropNote = (id: string) => write(NOTES, read<FoodNote>(NOTES).filter((n) => n.id !== id));

export type Flush = { status: "ok" | "wait" | "auth"; done: string[]; lost: number };
let running: Promise<Flush> | null = null;

// Отправляет очередь. Принятые записи не удаляет сам: это делает вызвавший после обновления экрана.
export function flush(): Promise<Flush> {
  running ??= send().finally(() => { running = null; });
  return running;
}
async function send(): Promise<Flush> {
  const ops = read<Op>(OPS).slice(0, MAX_OPS);
  if (!ops.length) return { status: "ok", done: [], lost: 0 };
  try {
    const res = await fetch("/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ops }), redirect: "manual", signal: AbortSignal.timeout(15000) });
    // Без входа сервер перенаправляет на страницу входа: записи остаются в очереди.
    if (res.status === 401 || res.type === "opaqueredirect") return { status: "auth", done: [], lost: 0 };
    if (!res.ok) return { status: "wait", done: [], lost: 0 };
    const { results } = (await res.json()) as { results: SyncResult[] };
    const settled = results.filter((r) => r.result !== "retry");
    return { status: settled.length === ops.length ? "ok" : "wait", done: settled.map((r) => r.id), lost: settled.filter((r) => r.result !== "done").length };
  } catch {
    return { status: "wait", done: [], lost: 0 };
  }
}

export function clearDevice() {
  try { localStorage.removeItem(OPS); localStorage.removeItem(NOTES); } catch {}
  listeners.forEach((l) => l());
  navigator.serviceWorker?.controller?.postMessage({ type: "clear" });
}
