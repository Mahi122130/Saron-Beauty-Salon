import { Link } from "@/i18n/navigation";

export type SummaryRow = { label: string; value: string; more?: string; change?: string };

/** What has been chosen so far. A row with `change` links back to that step. */
export function Summary({ title, rows, changeLabel, className = "", compact = false }: {
  title: string;
  rows: SummaryRow[];
  changeLabel: string;
  className?: string;
  /** Leaves out the title and labels on small screens, where the values speak for themselves. */
  compact?: boolean;
}) {
  return (
    <section className={`rounded-4xl bg-rose px-5 py-4 lg:p-6 ${className}`}>
      <h2 className={`text-item ${compact ? "max-lg:sr-only" : ""}`}>{title}</h2>
      <dl className="lg:mt-3">
        {rows.map(({ label, value, more, change }) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-t border-white py-1 first:border-t-0">
            <dt className={`text-sm ${compact ? "max-lg:sr-only" : ""}`}>{label}</dt>
            <dd className="col-start-1 font-semibold tabular-nums">
              {value}
              {more && <span className="block font-normal">{more}</span>}
            </dd>
            {change && (
              <dd className={`col-start-2 row-start-1 ${compact ? "lg:row-span-2" : "row-span-2"}`}>
                <Link href={change} prefetch={false} aria-label={`${changeLabel}: ${label}`} className="link">
                  {changeLabel}
                </Link>
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}
