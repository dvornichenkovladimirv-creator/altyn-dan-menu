"use client";

import { signOut } from "@/app/login/actions";
import { clearDevice, pendingCount } from "@/lib/outbox";

// При выходе стираем с телефона копии экранов и очередь, чтобы следующий вошедший их не увидел.
export function SignOut() {
  return (
    <form action={signOut} onSubmit={(e) => {
      const n = pendingCount();
      if (n && !confirm(`Ещё не отправлено записей: ${n}. Если выйти сейчас, они пропадут. Выйти?`)) { e.preventDefault(); return; }
      clearDevice();
    }}>
      <button className="w-full py-3 text-sm font-semibold text-muted">Выйти</button>
    </form>
  );
}
