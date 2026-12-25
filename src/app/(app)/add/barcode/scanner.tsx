"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { findByBarcode, type BarcodeState } from "./actions";

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (options: { formats: string[] }) => Detector;

export function Scanner({ day, meal }: { day: string; meal: string }) {
  const [state, action, pending] = useActionState<BarcodeState, FormData>(findByBarcode, {});
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<"starting" | "on" | "unsupported" | "denied">("starting");

  useEffect(() => {
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
    if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
      queueMicrotask(() => setCamera("unsupported"));
      return;
    }
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    let done = false;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      } catch {
        setCamera("denied");
        return;
      }
      if (done || !videoRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => {});
      setCamera("on");
      const detector = new Ctor({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
      timer = setInterval(async () => {
        if (done || !videoRef.current || !inputRef.current) return;
        const found = await detector.detect(videoRef.current).catch(() => []);
        if (found[0]?.rawValue) {
          done = true;
          clearInterval(timer);
          inputRef.current.value = found[0].rawValue;
          formRef.current?.requestSubmit();
        }
      }, 400);
    })();

    return () => {
      done = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="space-y-4">
      {camera !== "unsupported" && camera !== "denied" && (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video ref={videoRef} playsInline muted className="aspect-[4/3] w-full object-cover" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-xl border-2 border-white/80" />
          <p className="absolute inset-x-0 bottom-2 text-center text-sm text-white">
            {camera === "on" ? "Наведите рамку на штрихкод" : "Включаем камеру…"}
          </p>
        </div>
      )}
      {camera === "unsupported" && <p className="card text-sm text-muted">Этот браузер не умеет читать штрихкоды камерой. Введите цифры под штрихкодом вручную.</p>}
      {camera === "denied" && <p className="card text-sm text-muted">Нет доступа к камере. Разрешите его в настройках браузера или введите цифры вручную.</p>}

      <form ref={formRef} action={action} className="space-y-3">
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="meal" value={meal} />
        <div>
          <label className="label" htmlFor="code">Цифры под штрихкодом</label>
          <input ref={inputRef} id="code" name="code" inputMode="numeric" required defaultValue={state.code}
            placeholder="например, 4870001234567" className="field" />
        </div>
        {state.error && <p role="alert" className="text-sm text-protein">{state.error}</p>}
        <button className="btn" disabled={pending}>{pending ? "Ищем…" : "Найти товар"}</button>
      </form>
    </div>
  );
}
