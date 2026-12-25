import Link from "next/link";
import { today } from "@/lib/dates";
import { LabEditor } from "./editor";

export const maxDuration = 60;

export default function NewLabPage() {
  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <Link href="/labs" aria-label="Назад" className="grid size-10 place-items-center rounded-full border border-line bg-surface text-lg">‹</Link>
        <h1 className="text-xl font-bold tracking-tight">Новый анализ</h1>
      </header>
      <LabEditor today={today()} />
    </div>
  );
}
