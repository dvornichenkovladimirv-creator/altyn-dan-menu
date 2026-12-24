export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Загрузка">
      <div className="h-8 w-2/3 rounded-lg bg-line" />
      <div className="h-48 rounded-2xl bg-line" />
      <div className="h-32 rounded-2xl bg-line" />
    </div>
  );
}
