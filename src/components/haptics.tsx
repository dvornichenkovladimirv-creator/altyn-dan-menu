"use client";

import { useEffect } from "react";

// Короткая вибрация при нажатии на кнопки — на телефонах, где она поддерживается.
export function Haptics() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.("button, .btn, nav a");
      if (el && !(el as HTMLButtonElement).disabled && "vibrate" in navigator) navigator.vibrate(8);
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  return null;
}
