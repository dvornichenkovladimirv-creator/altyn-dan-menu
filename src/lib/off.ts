// Поиск товара по штрихкоду в Open Food Facts (открытая база, лицензия ODbL).
export type OffProduct = {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number | null;
  halal: boolean;
};

export function isBarcode(v: unknown): v is string {
  return typeof v === "string" && /^\d{8,14}$/.test(v);
}

// Грубая проверка состава: свинина и алкоголь на русском и английском.
const NOT_HALAL = /свин|бекон|ветчин|сало|шпик|алкогол|спирт|вино|коньяк|ликёр|ликер|pork|bacon|ham\b|lard|alcohol|wine|liqueur|rum\b|brandy/i;

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export type OffResult = { status: "found"; product: OffProduct } | { status: "missing" } | { status: "incomplete"; name: string } | { status: "error" };

export async function lookupBarcode(code: string): Promise<OffResult> {
  let data: { status?: number; product?: Record<string, unknown> };
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ru,brands,quantity,nutriments,ingredients_text,ingredients_text_ru`,
      { headers: { "User-Agent": "HealthApp/0.1" }, signal: AbortSignal.timeout(8000), cache: "no-store" },
    );
    if (res.status === 404) return { status: "missing" };
    if (!res.ok) return { status: "error" };
    data = await res.json();
  } catch {
    return { status: "error" };
  }
  const p = data.product;
  if (data.status !== 1 || !p) return { status: "missing" };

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
  const fiber = num(n["fiber_100g"]);
  return {
    status: "found",
    product: {
      name, kcal: Math.round(kcal * 10) / 10, protein, fat, carbs,
      fiber: fiber != null && fiber >= 0 && fiber <= 100 ? fiber : null,
      halal: !NOT_HALAL.test(ingredients),
    },
  };
}
