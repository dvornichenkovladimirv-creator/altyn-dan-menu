"use server";

import { sendShoppingList } from "@/lib/todoist";
import { amount, loadShopping, spanOf } from "./data";

export type TodoistState = { ok?: boolean; message?: string };

export async function sendToTodoist(_prev: TodoistState, formData: FormData): Promise<TodoistState> {
  const list = await loadShopping(spanOf(String(formData.get("days") ?? "")));
  const items = (list?.groups ?? []).flatMap((g) => g.items.map((i) => `${i.name} — ${amount(i.grams)}`));
  if (!list || !items.length) return { message: "Список пуст — отправлять нечего." };

  const result = await sendShoppingList(`Покупки на ${list.days} дн.`, items);
  if (result.status === "ok") return { ok: true, message: `Отправлено в Todoist: ${result.count} позиций одной задачей с подзадачами.` };
  if (result.status === "not_configured") return { message: "Todoist не подключён: в настройках сайта нет ключа TODOIST_API_TOKEN." };
  if (result.status === "unauthorized") return { message: "Todoist не принял ключ. Проверьте TODOIST_API_TOKEN в настройках сайта." };
  return { message: "Не удалось отправить в Todoist. Попробуйте ещё раз; часть позиций могла уже создаться." };
}
