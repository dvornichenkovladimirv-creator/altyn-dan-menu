// Заглушка в форме будущего экрана: шапка раздела и карточки.
export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Загрузка">
      <div className="flex items-center gap-3">
        <div className="shimmer size-18 rounded-2xl" />
        <div className="flex-1 space-y-2"><div className="shimmer h-6 w-1/2 rounded-lg" /><div className="shimmer h-4 w-2/3 rounded-lg" /></div>
      </div>
      <div className="shimmer h-44 rounded-2xl" />
      <div className="shimmer h-28 rounded-2xl" />
      <div className="shimmer h-28 rounded-2xl" />
    </div>
  );
}
