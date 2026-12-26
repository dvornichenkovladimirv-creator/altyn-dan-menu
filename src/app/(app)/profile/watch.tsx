"use client";

import { useState } from "react";
import { createImportKey, revokeImportKey } from "./actions";

// Подключение часов: личный адрес, на который приложение Health Connect Webhook на телефоне присылает сон.
export function Watch({ url, lastUsed, lastResult }: { url: string | null; lastUsed: string | null; lastResult: string | null }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* поле можно выделить вручную */ }
  }
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Часы</h2>
        <p className="text-sm text-muted">Сон и шаги с Galaxy Watch и других часов попадают в приложение сами. Работает на Android через Health Connect. Сайт сам читать часы не может — нужен посредник на телефоне. Без часов сон записывается кнопками «Ложусь» и «Проснулся».</p>
      </div>

      {url ? (
        <>
          <div>
            <label className="label" htmlFor="watch-url">Ваш адрес для данных</label>
            <div className="flex gap-2">
              <input id="watch-url" readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="field !py-2.5 text-xs" />
              <button type="button" onClick={copy} className="shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-accent">{copied ? "Готово" : "Копировать"}</button>
            </div>
            <p className="mt-1.5 text-xs text-muted">Адрес — как пароль: по нему можно записывать сон и шаги в ваш дневник. Никому не отправляйте.</p>
          </div>
          <p className="text-sm">{lastUsed ? `Последняя передача: ${lastUsed}. ${lastResult ?? ""}` : "Данные ещё не приходили."}</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">
            <li>В Samsung Health: Настройки → Health Connect → разрешите запись сна и шагов.</li>
            <li>Установите приложение-посредник <b>Health Connect Webhook</b>: в Google Play оно платное, бесплатная сборка — на <a className="font-semibold text-accent" href="https://github.com/mcnaveen/health-connect-webhook/releases" target="_blank" rel="noreferrer">странице выпусков автора</a>.</li>
            <li>В нём разрешите чтение сна и шагов и добавьте адрес выше в Webhook URLs.</li>
            <li>Включите типы данных Sleep и Steps и синхронизацию раз в час или по расписанию утром.</li>
          </ol>
          <form action={revokeImportKey}>
            <button className="text-sm font-semibold text-muted">Отключить и удалить адрес</button>
          </form>
        </>
      ) : (
        <form action={createImportKey}>
          <button className="btn">Подключить часы</button>
        </form>
      )}
    </section>
  );
}
