import { createClient } from "@/lib/supabase/server";
import { MAX_OPS, cleanOp } from "@/lib/ops";

export type SyncResult = { id: string; result: "done" | "gone" | "rejected" | "retry" };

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
    const op = cleanOp(raw);
    if (!op) { results.push({ id, result: "rejected" }); continue; }
    const { data, error } = await db.rpc("apply_op", { op: op.id, kind: op.kind, p: op.data });
    // Классы 22 и 23 — сами данные негодны, повторять бесполезно. Остальное — временный сбой.
    if (error) results.push({ id, result: /^2[23]/.test(error.code ?? "") ? "rejected" : "retry" });
    else results.push({ id, result: data === "gone" ? "gone" : "done" });
    if (error && results[results.length - 1].result === "retry") break; // порядок подходов сохраняем
  }
  return Response.json({ results });
}
