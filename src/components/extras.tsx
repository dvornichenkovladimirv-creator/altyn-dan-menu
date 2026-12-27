import { fmt } from "@/lib/meals";
import { EXTRAS, type Extras } from "@/lib/extras";

// Клетчатка, сахар и соль одной строкой под калориями и БЖУ. k — множитель к значениям.
export function ExtrasRow({ value, k = 1, className = "" }: { value: Extras; k?: number; className?: string }) {
  return (
    <div className={`grid grid-cols-3 gap-2 border-t border-line pt-3 text-center ${className}`}>
      {EXTRAS.map(({ key, label, digits }) => (
        <div key={key}>
          <dd className="font-semibold">{value[key] == null ? "—" : `${fmt(value[key]! * k, digits + 1)} г`}</dd>
          <dt className="text-xs text-muted">{label}</dt>
        </div>
      ))}
    </div>
  );
}
