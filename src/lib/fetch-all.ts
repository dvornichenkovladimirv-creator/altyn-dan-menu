// База отдаёт не больше 1000 строк за запрос. Читаем страницами, чтобы отчёт и копия данных были полными.
const PAGE = 1000;

export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message); // неполную копию молча не отдаём
    out.push(...((data ?? []) as T[]));
    if ((data?.length ?? 0) < PAGE) return out;
  }
}
