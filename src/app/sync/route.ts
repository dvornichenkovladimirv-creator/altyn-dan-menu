import { createClient } from "@/lib/supabase/server";
import { MAX_OPS, cleanOp, type Op } from "@/lib/ops";
import { DAILY_SLUG, findProgram } from "@/lib/programs";

export type SyncResult = { id: string; result: "done" | "gone" | "rejected" | "retry" };

// Данные для базы. Состав ежедневной тренировки берём из программы, а не с телефона.
function payload(op: Op): object | null {
  if (op.kind !== "daily") return op.data;
  const plan = findProgram(DAILY_SLUG)?.days[0], item = plan?.items[op.data.item];
  return plan && item ? { ...op.data, title: plan.title, items: plan.items, ...item } : null;
}

// Принимает записи с телефона по порядку. Повтор той же записи безопасен: база узнаёт её по номеру.
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "type" }, { status: 415 });
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return Response.json({ error: "auth" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { ops?: unknown } | null;
  if (!Array.isArray(body?.ops) || body.ops.length > MAX_OPS) return Response.json({ error: "body" }, { status: 400 });

  const results: SyncResult[] = [];
  for (const raw of body.ops) {
    const id = String((raw as { id?: unknown } | null)?.id ?? "");
    const op = cleanOp(raw), p = op && payload(op);
    if (!op || !p) { results.push({ id, result: "rejected" }); continue; }
    const { data, error } = await db.rpc("apply_op", { op: op.id, kind: op.kind, p });
    // Классы 22 и 23 — сами данные негодны, повторять бесполезно. Остальное — временный сбой.
    if (error) results.push({ id, result: /^2[23]/.test(error.code ?? "") ? "rejected" : "retry" });
    else results.push({ id, result: data === "gone" ? "gone" : "done" });
    if (error && results[results.length - 1].result === "retry") break; // порядок подходов сохраняем
  }
  return Response.json({ results });
}
