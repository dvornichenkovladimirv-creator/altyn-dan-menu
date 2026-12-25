// Отправка списка покупок в Todoist (единый API v1). Ключ хранится только на сервере:
// TODOIST_API_TOKEN в настройках Vercel. Создаётся одна задача-список и подзадачи по продуктам.

export type TodoistResult = { status: "ok"; count: number } | { status: "not_configured" | "unauthorized" | "failed" };

async function createTask(token: string, body: Record<string, unknown>): Promise<{ ok: boolean; status: number; id?: string }> {
  const res = await fetch("https://api.todoist.com/api/v1/tasks", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!res.ok) return { ok: false, status: res.status };
  const data = (await res.json()) as { id?: string | number };
  return { ok: true, status: res.status, id: data.id != null ? String(data.id) : undefined };
}

export async function sendShoppingList(title: string, items: string[]): Promise<TodoistResult> {
  const token = process.env.TODOIST_API_TOKEN;
  if (!token) return { status: "not_configured" };
  try {
    const parent = await createTask(token, { content: title });
    if (!parent.ok) return { status: parent.status === 401 || parent.status === 403 ? "unauthorized" : "failed" };
    let count = 0;
    // Небольшими пачками, чтобы не упереться в ограничение частоты запросов.
    for (let i = 0; i < items.length; i += 5) {
      const results = await Promise.all(items.slice(i, i + 5).map((content) => createTask(token, { content, parent_id: parent.id })));
      count += results.filter((r) => r.ok).length;
    }
    return count === items.length ? { status: "ok", count } : { status: "failed" };
  } catch {
    return { status: "failed" };
  }
}
