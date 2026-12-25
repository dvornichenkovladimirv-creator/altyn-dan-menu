// Показатели анализов: разбор чисел с бланка и сравнение с референсом той же лаборатории.
// Приложение не ставит диагнозов и не использует «средние нормы»: границы берутся только с бланка.

export type LabStatus = "low" | "high" | "normal" | "unknown";

// «5,4», « 5.4 », «1 250» -> число; «<0,5», «отрицательно», «» -> null.
export function parseLabNumber(raw: string | null | undefined): number | null {
  const s = String(raw ?? "").replace(/[\s\u00a0]/g, "").replace(",", ".");
  if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Разбор текста референса: «3,9 - 6,1», «3.9–6.1», «< 5,2», «до 5,2», «> 1,0», «от 40».
export function parseRef(text: string | null | undefined): { low: number | null; high: number | null } {
  const s = String(text ?? "").trim().replace(/,/g, ".");
  const range = /^(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/.exec(s);
  if (range) return { low: Number(range[1]), high: Number(range[2]) };
  const upper = /^(?:<=?|≤|до|менее|не более)\s*(\d+(?:\.\d+)?)/i.exec(s);
  if (upper) return { low: null, high: Number(upper[1]) };
  const lower = /^(?:>=?|≥|от|более|не менее)\s*(\d+(?:\.\d+)?)/i.exec(s);
  if (lower) return { low: Number(lower[1]), high: null };
  return { low: null, high: null };
}

export function labStatus(value: number | null, low: number | null, high: number | null): LabStatus {
  if (value == null || (low == null && high == null)) return "unknown";
  if (low != null && value < low) return "low";
  if (high != null && value > high) return "high";
  return "normal";
}

export const STATUS_LABEL: Record<LabStatus, string> = {
  low: "ниже референса", high: "выше референса", normal: "в пределах референса", unknown: "",
};

export function formatRef(low: number | null, high: number | null, text: string | null): string {
  const n = (v: number) => String(v).replace(".", ",");
  if (low != null && high != null) return `${n(low)} – ${n(high)}`;
  if (high != null) return `до ${n(high)}`;
  if (low != null) return `от ${n(low)}`;
  return text ?? "";
}

export const labNumber = (v: number) => v.toLocaleString("ru-RU", { maximumFractionDigits: 3 });
