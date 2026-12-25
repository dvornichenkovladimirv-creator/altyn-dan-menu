"use client";

import { useActionState } from "react";
import { sendToTodoist, type TodoistState } from "./actions";

export function TodoistButton({ span }: { span: string }) {
  const [state, action, pending] = useActionState<TodoistState, FormData>(sendToTodoist, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="days" value={span} />
      <button className="btn !bg-surface !text-accent border border-line !shadow-none" disabled={pending}>
        {pending ? "Отправляем…" : "Отправить в Todoist"}
      </button>
      {state.message && <p role="status" className={`text-sm ${state.ok ? "text-accent" : "text-muted"}`}>{state.message}</p>}
    </form>
  );
}
