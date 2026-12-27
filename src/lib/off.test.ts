import test from "node:test";
import assert from "node:assert/strict";
import { isHalalText, parseProduct, pickHits, rankByName } from "./off.ts";

const p = (code: string, name: string, kcal: number | null, extra: object = {}) => ({
  code, product_name: name, brands: "Марка", quantity: "",
  nutriments: { ...(kcal == null ? {} : { "energy-kcal_100g": kcal }), proteins_100g: 10, fat_100g: 5, carbohydrates_100g: 3 }, ...extra,
});

test("халяль: виноград — не вино, Graham — не ветчина", () => {
  assert.ok(isHalalText("Сок виноградный, сахар"));
  assert.ok(isHalalText("Graham flour, milk serum"));
  for (const t of ["вино белое", "свинина", "сало", "smoked ham", "rum flavour", "red wine"]) assert.ok(!isHalalText(t), t);
});

test("поиск по названию: без калорий, повторы и странные коды отбрасываются", () => {
  const hits = pickHits([
    p("4600605029343", "Творог 2%", 99), p("4600605029344", "Творог 2%", 99.2), p("4600605029345", "Творог без данных", null),
    p("12", "Короткий код", 50), p("4810268050954", "Колбаса", 300, { ingredients_text_ru: "свинина, соль" }),
  ]);
  assert.deepEqual(hits.map((h) => h.code), ["4600605029343", "4810268050954"]);
  assert.equal(hits[0].name, "Творог 2%, Марка");
  assert.equal(hits[1].halal, false);
  assert.equal(pickHits([p("4600605029343", "А1", 1), p("4600605029344", "Б2", 2)], 1).length, 1);
});

test("товары со словами запроса в названии идут первыми", () => {
  const list = [p("1", "Strawberry quark", 66), p("2", "Творог 2%", 99), p("3", "Творог 5%", 117), p("4", "Сырок творожный", 200)];
  assert.deepEqual(rankByName("творог 5%", list).map((x) => x.code), ["3", "2", "4", "1"]);
  assert.deepEqual(rankByName("сгущёнка", [p("1", "Молоко", 60), p("2", "Сгущёнки банка", 320)]).map((x) => x.code), ["2", "1"]);
});

test("сахар и соль берутся с карточки, невозможные значения отбрасываются", () => {
  const card = (extra: object) => parseProduct({ product_name: "Батончик", nutriments: { "energy-kcal_100g": 400, proteins_100g: 5, fat_100g: 10, carbohydrates_100g: 60, ...extra } });
  const good = card({ sugars_100g: 40, salt_100g: 0.35 });
  assert.ok(good.status === "found" && good.product.sugar === 40 && good.product.salt === 0.35 && good.product.fiber === null);
  const bad = card({ sugars_100g: 90, salt_100g: 350 });
  assert.ok(bad.status === "found" && bad.product.sugar === null && bad.product.salt === null);
});
