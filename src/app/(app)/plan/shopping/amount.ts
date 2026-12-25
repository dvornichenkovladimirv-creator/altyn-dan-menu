// Вес для списка покупок: килограммы от 1 кг, иначе граммы с шагом 5.
export const amount = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} кг` : `${Math.round(g / 5) * 5 || 5} г`);
