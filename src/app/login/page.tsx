"use client";

import { useActionState } from "react";
import { authenticate, type AuthState } from "./actions";

const initial: AuthState = {};

// Регистрации здесь нет намеренно: приложение личное, новые аккаунты закрыты и в базе.
export default function LoginPage() {
  const [state, action, pending] = useActionState(authenticate, initial);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Здоровье</h1>
      <p className="mt-2 text-muted">Питание, вес, тренировки, замеры и анализы в одном месте.</p>

      <form action={action} className="mt-8 space-y-4">
        <div>
          <label className="label" htmlFor="email">Почта</label>
          <input id="email" name="email" type="email" autoComplete="email" required
            defaultValue={state.email} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="password">Пароль</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="field" />
        </div>

        {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}

        <button className="btn" disabled={pending}>{pending ? "Подождите…" : "Войти"}</button>
      </form>
    </main>
  );
}
