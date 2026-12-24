// Фото блюд лежат в открытом хранилище Supabase, корзина recipes.
export function photoUrl(path: string | null): string | null {
  return path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/recipes/${path}` : null;
}
