"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Подсказка на главном экране, когда на этом телефоне нет подписки на уведомления:
// после переустановки приложения она пропадает молча, и напоминания перестают приходить.
export function PushHint() {
  const [off, setOff] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    navigator.serviceWorker.getRegistration("/sw.js")
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setOff(!sub))
      .catch(() => {});
  }, []);

  if (!off) return null;
  return (
    <Link href="/profile" className="flex items-center justify-between gap-3 rounded-2xl border border-accent/60 bg-accent-soft px-4 py-3 text-sm">
      <span><b>Напоминания выключены</b> на этом телефоне: вода, сон и тренировка не придут.</span>
      <span className="shrink-0 font-semibold text-accent">Включить</span>
    </Link>
  );
}
