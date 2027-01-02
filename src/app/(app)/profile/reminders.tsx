"use client";

import { useEffect, useState } from "react";
import { removeSubscription, saveReminders, saveSubscription, sendTestPush } from "./actions";

export type ReminderSettings = { water_enabled: boolean; water_from: number; water_to: number; water_step: number; weight_enabled: boolean; weight_hour: number; sleep_enabled: boolean; sleep_hour: number; workout_enabled: boolean; workout_hour: number; weekly_enabled: boolean; weekly_hour: number; supp_enabled: boolean; supp_morning: number; supp_day: number; supp_evening: number };

const keyBytes = (base64url: string) => {
  const raw = atob(base64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64url.length / 4) * 4, "="));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

export function Reminders({ publicKey, settings }: { publicKey: string | null; settings: ReminderSettings }) {
  // null — ещё проверяем; строка — адрес действующей подписки этого устройства.
  const [endpoint, setEndpoint] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  // Поддержку проверяем уже в браузере: на сервере её не узнать, а разный первый рендер ломает страницу.
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    Promise.resolve()
      .then(() => { setSupported(ok); return ok ? navigator.serviceWorker.getRegistration("/sw.js") : undefined; })
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setEndpoint(sub?.endpoint ?? null))
      .catch(() => setEndpoint(null));
  }, []);

  async function enable() {
    if (!publicKey) return setMessage("Сервер уведомлений не отвечает. Попробуйте позже.");
    setBusy(true); setMessage("");
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setMessage("Уведомления запрещены в настройках браузера. Разрешите их для этого сайта и нажмите ещё раз.");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
      const json = sub.toJSON();
      await saveSubscription(sub.endpoint, json.keys?.p256dh ?? "", json.keys?.auth ?? "");
      setEndpoint(sub.endpoint);
      setMessage("Включено на этом устройстве.");
    } catch {
      setMessage("Не удалось включить уведомления на этом устройстве.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true); setMessage("");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) { await removeSubscription(sub.endpoint); await sub.unsubscribe(); }
      setEndpoint(null);
      setMessage("Выключено на этом устройстве.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true); setMessage("");
    const r = await sendTestPush();
    setMessage(!r ? "Сервер уведомлений не ответил." : r.sent ? "Отправлено — уведомление придёт через несколько секунд." : "Не удалось доставить. Выключите и включите уведомления заново.");
    setBusy(false);
  }

  const select = "field !py-2";
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Напоминания</h2>
        <p className="text-sm text-muted">Вода, витамины, взвешивание, сон и тренировка. Приходят на телефон как обычные уведомления, даже когда приложение закрыто. Время — по Алматы.</p>
      </div>

      {!supported ? (
        <p className="text-sm text-muted">Этот браузер не поддерживает уведомления. На Android откройте сайт в Chrome; на iPhone сначала добавьте сайт на экран «Домой».</p>
      ) : endpoint ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn" onClick={test} disabled={busy}>Проверить</button>
          <button type="button" className="btn !bg-surface !text-muted border border-line !shadow-none" onClick={disable} disabled={busy}>Выключить</button>
        </div>
      ) : (
        <button type="button" className="btn" onClick={enable} disabled={busy || endpoint === undefined}>
          {busy ? "Включаем…" : "Включить на этом устройстве"}
        </button>
      )}
      {message && <p role="status" className="text-sm text-muted">{message}</p>}

      <form action={saveReminders} className="space-y-3 border-t border-line pt-3">
        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">Вода</span>
          <input type="checkbox" name="water_enabled" defaultChecked={settings.water_enabled} className="size-5 accent-(--accent)" />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs text-muted">с
            <select name="water_from" defaultValue={settings.water_from} className={select}>{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
          </label>
          <label className="text-xs text-muted">до
            <select name="water_to" defaultValue={settings.water_to} className={select}>{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
          </label>
          <label className="text-xs text-muted">каждые
            <select name="water_step" defaultValue={settings.water_step} className={select}>
              <option value={1}>1 час</option><option value={2}>2 часа</option><option value={3}>3 часа</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-muted">Если дневная норма воды уже выпита, напоминание не придёт.</p>

        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">Витамины</span>
          <input type="checkbox" name="supp_enabled" defaultChecked={settings.supp_enabled} className="size-5 accent-(--accent)" />
        </label>
        <div className="grid grid-cols-3 gap-2">
          {([["supp_morning", "утро"], ["supp_day", "день"], ["supp_evening", "вечер"]] as const).map(([name, label]) => (
            <label key={name} className="text-xs text-muted">{label}
              <select name={name} defaultValue={settings[name]} className={select}>{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">Придёт, только если в это время в списке есть непринятое.</p>

        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">Взвешивание</span>
          <input type="checkbox" name="weight_enabled" defaultChecked={settings.weight_enabled} className="size-5 accent-(--accent)" />
        </label>
        <label className="block text-xs text-muted">в
          <select name="weight_hour" defaultValue={settings.weight_hour} className={select}>{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
        </label>
        <p className="text-xs text-muted">Если вес за сегодня уже записан, напоминание не придёт.</p>

        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">Пора спать</span>
          <input type="checkbox" name="sleep_enabled" defaultChecked={settings.sleep_enabled} className="size-5 accent-(--accent)" />
        </label>
        <label className="block text-xs text-muted">в
          <select name="sleep_hour" defaultValue={settings.sleep_hour} className={select}>{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
        </label>
        <p className="text-xs text-muted">Напомнит отложить телефон и готовиться ко сну. Утром, если сон не записан, напомнит записать — вместе с взвешиванием.</p>

        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">Тренировка</span>
          <input type="checkbox" name="workout_enabled" defaultChecked={settings.workout_enabled} className="size-5 accent-(--accent)" />
        </label>
        <label className="block text-xs text-muted">в
          <select name="workout_hour" defaultValue={settings.workout_hour} className={select}>{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
        </label>
        <p className="text-xs text-muted">Если тренировка за сегодня уже записана, напоминание не придёт.</p>

        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">Итог недели</span>
          <input type="checkbox" name="weekly_enabled" defaultChecked={settings.weekly_enabled} className="size-5 accent-(--accent)" />
        </label>
        <label className="block text-xs text-muted">по воскресеньям в
          <select name="weekly_hour" defaultValue={settings.weekly_hour} className={select}>{HOURS.map((h) => <option key={h} value={h}>{hh(h)}</option>)}</select>
        </label>
        <p className="text-xs text-muted">Вес, калории, сон и тренировки за неделю одной строкой.</p>

        <button className="btn !bg-surface !text-accent border border-line !shadow-none">Сохранить расписание</button>
      </form>
    </section>
  );
}
