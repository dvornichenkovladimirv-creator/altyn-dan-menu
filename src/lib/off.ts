// Поиск товара по штрихкоду и названию в Open Food Facts (открытая база, лицензия ODbL).
export type OffProduct = {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number | null;
  sugar: number | null;
  salt: number | null;
  halal: boolean;
};

export function isBarcode(v: unknown): v is string {
  return typeof v === "string" && /^\d{8,14}$/.test(v);
}

// Грубая проверка состава: свинина и алкоголь на русском и английском.
// «вино» не должно срабатывать на «виноград», ham и rum — на Graham и serum.
const NOT_HALAL = /свин|бекон|ветчин|сало(?!м)|шпик|алкогол|спирт|вино(?!град)|коньяк|ликёр|ликер|pork|bacon|\bham\b|\blard\b|alcohol|wine|liqueur|\brum\b|brandy/i;
export const isHalalText = (text: string) => !NOT_HALAL.test(text);

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export type OffResult = { status: "found"; product: OffProduct } | { status: "missing" } | { status: "incomplete"; name: string } | { status: "error" };

const FIELDS = "code,product_name,product_name_ru,brands,quantity,nutriments,ingredients_text,ingredients_text_ru";

// База бесплатная и под нагрузкой часто отвечает 503 — поэтому одна повторная попытка.
async function offFetch(path: string): Promise<{ status: number; data: unknown }> {
  let status = 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1500));
    try {
      const res = await fetch(`https://world.openfoodfacts.org${path}`, { headers: { "User-Agent": "HealthApp/0.1" }, signal: AbortSignal.timeout(9000), cache: "no-store" });
      status = res.status;
      if (res.ok) return { status, data: await res.json() };
      if (status === 404) break;
    } catch { status = 0; }
  }
  return { status, data: null };
}

export type OffHit = { code: string; name: string; kcal: number; protein: number; fat: number; carbs: number; halal: boolean };

// Поиск по названию. null — база не ответила; товары без калорий и повторы отбрасываются.
export async function searchOff(query: string): Promise<OffHit[] | null> {
  const params = new URLSearchParams({ search_terms: query, search_simple: "1", action: "process", json: "1", page_size: "40", sort_by: "unique_scans_n", fields: FIELDS });
  const { data } = await offFetch(`/cgi/search.pl?${params}`);
  if (!data) return null;
  return pickHits(rankByName(query, (data as { products?: Record<string, unknown>[] }).products ?? []));
}

// База ищет и по категориям, поэтому на «творог» первым может прийти иностранный десерт.
// Поднимаем товары, в названии которых больше слов запроса; порядок популярности внутри сохраняется.
export function rankByName(query: string, products: Record<string, unknown>[]): Record<string, unknown>[] {
  const words = query.toLowerCase().split(/[\s,]+/).filter((w) => w.length >= 2).map((w) => (w.length > 5 ? w.slice(0, -1) : w));
  const score = (p: Record<string, unknown>) => {
    const name = `${p.product_name_ru ?? ""} ${p.product_name ?? ""} ${p.brands ?? ""}`.toLowerCase();
    return words.filter((w) => name.includes(w)).length;
  };
  return products.map((p, i) => ({ p, i, s: score(p) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.p);
}

export function pickHits(products: Record<string, unknown>[], limit = 15): OffHit[] {
  const seen = new Set<string>();
  const hits: OffHit[] = [];
  for (const p of products) {
    const code = String(p.code ?? "");
    const r = parseProduct(p);
    if (!isBarcode(code) || r.status !== "found") continue;
    const { name, kcal, protein, fat, carbs, halal } = r.product;
    const key = `${name.toLowerCase()}|${Math.round(kcal)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ code, name, kcal, protein, fat, carbs, halal });
    if (hits.length === limit) break;
  }
  return hits;
}

export async function lookupBarcode(code: string): Promise<OffResult> {
  const res = await offFetch(`/api/v2/product/${code}.json?fields=${FIELDS}`);
  if (res.status === 404) return { status: "missing" };
  const data = res.data as { status?: number; product?: Record<string, unknown> } | null;
  if (!data) return { status: "error" };
  if (data.status !== 1 || !data.product) return { status: "missing" };
  return parseProduct(data.product);
}

// Разбор карточки товара: название с маркой и объёмом, калории и БЖУ на 100 г.
export function parseProduct(p: Record<string, unknown>): Extract<OffResult, { status: "found" | "incomplete" }> {
  const title = String(p.product_name_ru || p.product_name || "").trim();
  const brand = String(p.brands || "").split(",")[0].trim();
  const name = [title, brand && !title.toLowerCase().includes(brand.toLowerCase()) ? brand : "", String(p.quantity || "").trim()]
    .filter(Boolean).join(", ").slice(0, 120);

  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const kj = num(n["energy_100g"]);
  const kcal = num(n["energy-kcal_100g"]) ?? (kj != null ? kj / 4.184 : null);
  const protein = num(n["proteins_100g"]);
  const fat = num(n["fat_100g"]);
  const carbs = num(n["carbohydrates_100g"]);

  const ok = (v: number | null, max: number): v is number => v != null && v >= 0 && v <= max;
  if (name.length < 2 || !ok(kcal, 950) || !ok(protein, 100) || !ok(fat, 100) || !ok(carbs, 100))
    return { status: "incomplete", name };

  const ingredients = `${p.ingredients_text_ru ?? ""} ${p.ingredients_text ?? ""} ${title}`;
  // Дополнительные показатели: сомнительное значение лучше считать неизвестным.
  const extra = (key: string, max: number) => { const v = num(n[key]); return ok(v, max) ? Math.round(v * 1000) / 1000 : null; };
  return {
    status: "found",
    product: {
      name, kcal: Math.round(kcal * 10) / 10, protein, fat, carbs,
      fiber: extra("fiber_100g", 100), sugar: extra("sugars_100g", Math.min(100, carbs + 1)), salt: extra("salt_100g", 100),
      halal: isHalalText(ingredients),
    },
  };
}
