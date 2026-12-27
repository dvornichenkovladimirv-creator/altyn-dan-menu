"use client";

export default function ErrorScreen({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="card space-y-3 text-center">
      <h1 className="text-lg font-semibold">Не получилось</h1>
      <p className="text-sm text-muted">Скорее всего, пропала связь. Последнее действие могло не сохраниться — проверьте его после обновления.</p>
      <button type="button" className="btn" onClick={() => { reset(); location.reload(); }}>Обновить экран</button>
    </section>
  );
}
