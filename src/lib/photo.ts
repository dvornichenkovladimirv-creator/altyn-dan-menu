// Фото блюд лежат в репозитории: public/dishes/<имя>.webp, имя хранится в recipes.photo_path.
export function photoUrl(path: string | null): string | null {
  return path ? `/dishes/${path}` : null;
}
