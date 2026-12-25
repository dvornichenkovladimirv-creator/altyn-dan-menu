import test from "node:test";
import assert from "node:assert/strict";
import { estimateBodyFat } from "./body-fat.ts";

test("мужчина: 180 см, талия 90, шея 40", () => {
  // density = 1.0324 - 0.19077*log10(50) + 0.15456*log10(180) = 1.05687; 495/1.05687 - 450 = 18.4
  assert.equal(estimateBodyFat({ sex: "male", heightCm: 180, neckCm: 40, waistCm: 90 }), 18.4);
});

test("женщина: 165 см, талия 75, бёдра 100, шея 33", () => {
  // density = 1.29579 - 0.35004*log10(142) + 0.221*log10(165) = 1.03244; 495/1.03244 - 450 = 29.4
  assert.equal(estimateBodyFat({ sex: "female", heightCm: 165, neckCm: 33, waistCm: 75, hipsCm: 100 }), 29.4);
});

test("больше талия — больше процент; не хватает данных — нет оценки", () => {
  const a = estimateBodyFat({ sex: "male", heightCm: 180, neckCm: 40, waistCm: 90 })!;
  const b = estimateBodyFat({ sex: "male", heightCm: 180, neckCm: 40, waistCm: 100 })!;
  assert.ok(b > a);
  assert.equal(estimateBodyFat({ sex: "female", heightCm: 165, neckCm: 33, waistCm: 75 }), null, "женщинам нужны бёдра");
  assert.equal(estimateBodyFat({ sex: "male", heightCm: 180, neckCm: 40, waistCm: 40 }), null);
  assert.equal(estimateBodyFat({ sex: "male", heightCm: 0, neckCm: 40, waistCm: 90 }), null);
});
