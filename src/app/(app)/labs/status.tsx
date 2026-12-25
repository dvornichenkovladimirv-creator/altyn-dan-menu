import { STATUS_LABEL, type LabStatus } from "@/lib/labs";

// Отклонение показывается значком и текстом, а не только цветом.
export function StatusMark({ status }: { status: LabStatus }) {
  if (status === "unknown") return null;
  const out = status !== "normal";
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${out ? "text-protein" : "text-muted"}`}>
      <span aria-hidden>{status === "high" ? "↑" : status === "low" ? "↓" : "✓"}</span>{STATUS_LABEL[status]}
    </span>
  );
}
