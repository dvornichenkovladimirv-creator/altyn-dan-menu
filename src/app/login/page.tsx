"use client";

import { useActionState, useState } from "react";
import { authenticate, type AuthState } from "./actions";

const initial: AuthState = {};

export default function LoginPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [state, action, pending] = useActionState(authenticate, initial);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Здоровье</h1>
      <p className="mt-2 text-muted">Питание, вес, тренировки, замеры и анализы в одном месте.</p>

      <form action={action} className="mt-8 space-y-4">
        <input type="hidden" name="mode" value={mode} />
        <div>
          <label className="label" htmlFor="email">Почта</label>
          <input id="email" name="email" type="email" autoComplete="email" required
            defaultValue={state.email} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="password">Пароль</label>
          <input id="password" name="password" type="password" required minLength={mode === "signup" ? 8 : undefined}
            autoComplete={mode === "signup" ? "new-password" : "current-password"} className="field" />
        </div>

        {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
        {state.notice && <p role="status" className="rounded-xl bg-accent-soft p-3 text-sm">{state.notice}</p>}

        <button className="btn" disabled={pending}>
          {pending ? "Подождите…" : mode === "signin" ? "Войти" : "Создать аккаунт"}
        </button>
      </form>

      <button type="button" className="mt-5 text-sm font-medium text-accent"
        onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
        {mode === "signin" ? "Нет аккаунта? Создать" : "Уже есть аккаунт? Войти"}
      </button>
    </main>
  );
}
