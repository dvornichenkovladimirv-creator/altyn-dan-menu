import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { parseRef } from "./labs";

// Распознавание бланка анализов через Claude. Модель только переписывает то, что напечатано;
// пользователь проверяет таблицу перед сохранением.

const Row = z.object({
  name: z.string().describe("Название показателя, как на бланке; латинское сокращение в скобках, если есть"),
  value: z.string().describe("Результат точно как напечатан: число или текст вроде «отрицательно», «<0,5»"),
  unit: z.string().describe("Единицы измерения как на бланке; пустая строка, если их нет"),
  reference: z.string().describe("Референсные значения точно как на бланке; пустая строка, если не указаны"),
});
const Result = z.object({
  is_lab_report: z.boolean().describe("false, если это не бланк лабораторных анализов или текст не читается"),
  date: z.string().describe("Дата взятия или выполнения анализа в формате ГГГГ-ММ-ДД; пустая строка, если её нет"),
  lab_name: z.string().describe("Название лаборатории или клиники; пустая строка, если не указано"),
  results: z.array(Row),
});

export type LabRow = { name: string; value: string; unit: string; ref_low: string; ref_high: string; ref_text: string };
export type LabRecognition =
  | { status: "ok"; date: string; lab_name: string; rows: LabRow[] }
  | { status: "not_report" | "not_configured" | "busy" | "failed" };

const SYSTEM = `Ты переписываешь данные с бланка лабораторных анализов в таблицу.

Правила:
- Переписывай только то, что напечатано на бланке. Ничего не додумывай и не исправляй.
- Числа и единицы копируй точно, знак за знаком. Если цифра не читается — пропусти весь показатель.
- Референсные значения бери только с бланка. Если их нет, оставь поле пустым; не подставляй нормы из своих знаний.
- Если для показателя напечатано несколько референсов (по полу или возрасту), перепиши строку целиком как есть.
- Не добавляй оценок, комментариев и диагнозов.
- Если документ — не бланк анализов, верни is_lab_report: false и пустой список.`;

const IMAGES = ["image/jpeg", "image/png", "image/webp"] as const;
type ImageType = (typeof IMAGES)[number];
export type LabMedia = ImageType | "application/pdf";
export const isLabMedia = (v: string): v is LabMedia => v === "application/pdf" || (IMAGES as readonly string[]).includes(v);

const str = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));

export async function recognizeLab(base64: string, mediaType: LabMedia): Promise<LabRecognition> {
  if (!process.env.ANTHROPIC_API_KEY) return { status: "not_configured" };
  const client = new Anthropic();
  const file = mediaType === "application/pdf"
    ? { type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: base64 } }
    : { type: "image" as const, source: { type: "base64" as const, media_type: mediaType, data: base64 } };

  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-6",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "medium", format: betaZodOutputFormat(Result) },
      messages: [{ role: "user", content: [file, { type: "text", text: "Перепиши показатели с этого бланка." }] }],
    });
    if (response.stop_reason !== "end_turn" || !response.parsed_output) return { status: "failed" };
    const out = response.parsed_output;
    if (!out.is_lab_report) return { status: "not_report" };

    const rows = out.results
      .filter((r) => r.name.trim() && r.value.trim())
      .slice(0, 80)
      .map((r) => {
        const ref = parseRef(r.reference);
        return {
          name: r.name.trim().slice(0, 120), value: r.value.trim().slice(0, 120), unit: r.unit.trim().slice(0, 40),
          ref_low: str(ref.low), ref_high: str(ref.high), ref_text: r.reference.trim().slice(0, 120),
        };
      });
    if (!rows.length) return { status: "not_report" };
    // Число вместо текста даты или будущая дата — признак ошибки чтения, такую дату не подставляем.
    const date = /^\d{4}-\d{2}-\d{2}$/.test(out.date) && !Number.isNaN(Date.parse(out.date)) ? out.date : "";
    return { status: "ok", date, lab_name: out.lab_name.trim().slice(0, 120), rows };
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError)
      return { status: "not_configured" };
    if (error instanceof Anthropic.RateLimitError) return { status: "busy" };
    if (error instanceof Anthropic.APIError && error.status === 529) return { status: "busy" };
    if (error instanceof Anthropic.APIError) console.error("Claude API error", error.status, error.message);
    else console.error("Lab recognition failed", error);
    return { status: "failed" };
  }
}
