import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { Link } from "@/i18n/navigation";
import { assignLanes } from "@/lib/lanes";
import { addisTime } from "@/lib/slots";
import type { getSalonSchedule, ScheduledVisit } from "@/server/schedule";
import { texts } from "./parts";

const STEP = 15;
const MINUTE = 60_000;
const LOOK = {
  CONFIRMED: "bg-rose",
  HELD: "border border-dashed border-plum bg-white",
  COMPLETED: "bg-blush",
  NO_SHOW: "border border-danger bg-white",
} as Record<ScheduledVisit["status"], string>;

type Props = { date: string; opens?: number; closes?: number; schedule: Awaited<ReturnType<typeof getSalonSchedule>> };

/**
 * One day of the salon. On large screens a column for each stylist, with the hours beside them; on small ones a
 * list for each stylist. The rows grow with their text, so nothing is cut off in any language.
 */
export async function DayCalendar({ date, opens = 9 * 60, closes = 17 * 60, schedule }: Props) {
  const [t, visitText, text] = await Promise.all([getTranslations("Admin.calendar"), getTranslations("Visit"), texts()]);
  const midnight = addisTime(date).getTime();
  const minutes = (time: Date) => Math.min(24 * 60, Math.max(0, (time.getTime() - midnight) / MINUTE));
  const visits = schedule.visits.filter((v) => minutes(v.endsAt) > 0 && minutes(v.startsAt) < 24 * 60);
  const first = Math.floor(Math.min(opens, ...visits.map((v) => minutes(v.startsAt))) / 60) * 60;
  const last = Math.ceil(Math.max(closes, ...visits.map((v) => minutes(v.endsAt))) / 60) * 60;
  const row = (m: number) => 2 + Math.round((Math.min(last, Math.max(first, m)) - first) / STEP);
  const rows = (last - first) / STEP;

  const columns = schedule.stylists.map((stylist) => {
    const own = (id: string | null) => id === stylist.id || id === null;
    const blocks = [
      ...visits.filter((v) => v.stylistId === stylist.id).map((visit) => ({ startsAt: visit.startsAt, endsAt: visit.endsAt, visit, reason: null })),
      ...schedule.timeOff
        .filter((o) => own(o.stylistId) && minutes(o.endsAt) > first && minutes(o.startsAt) < last)
        .map((o) => ({ startsAt: o.startsAt, endsAt: o.endsAt, visit: null, reason: o.reason ?? "" })),
    ];
    return { ...stylist, ...assignLanes(blocks) };
  });
  const people = columns.map((c, i) => ({ ...c, start: 2 + columns.slice(0, i).reduce((sum, before) => sum + before.lanes, 0) }));

  const style = {
    "--rows": `auto repeat(${rows}, minmax(1.1rem, auto))`,
    "--cols": `5.5rem ${people.map((p) => `repeat(${p.lanes}, minmax(0, ${1 / p.lanes}fr))`).join(" ")}`,
  } as CSSProperties;
  const place = (cells: Record<"--r" | "--c", string>) => cells as CSSProperties;

  if (people.length === 0) return <p>{t("noStylists")}</p>;
  return (
    <div style={style} className="grid gap-8 lg:grid-cols-(--cols) lg:grid-rows-(--rows) lg:gap-x-2 lg:gap-y-0">
      {Array.from({ length: rows / (60 / STEP) }, (_, i) => (
        <div key={i} aria-hidden style={place({ "--r": String(2 + i * (60 / STEP)), "--c": "1 / -1" })} className="hidden border-t border-rose text-sm text-mauve tabular-nums lg:col-(--c) lg:row-(--r) lg:block">
          <span className="block w-22 pt-1">{text.clock(first + i * 60)}</span>
        </div>
      ))}
      {people.map((p) => (
        <section key={p.id} aria-label={p.name} className="lg:contents">
          <h3 style={place({ "--r": "1", "--c": `${p.start} / span ${p.lanes}` })} className="text-item max-lg:mb-3 lg:col-(--c) lg:row-(--r) lg:pb-3 lg:text-center">
            {p.name}
          </h3>
          {p.placed.length === 0 && <p className="text-mauve lg:hidden">{t("nothing")}</p>}
          <ul className="grid gap-2 lg:contents">
            {p.placed.map(({ block, lane }) => (
              <li
                key={block.visit?.id ?? `off-${block.startsAt.getTime()}-${lane}`}
                style={place({ "--r": `${row(minutes(block.startsAt))} / ${Math.max(row(minutes(block.endsAt)), row(minutes(block.startsAt)) + 1)}`, "--c": String(p.start + lane) })}
                className="relative lg:col-(--c) lg:row-(--r) lg:pb-1"
              >
                {block.visit ? (
                  <Link href={`/admin/bookings/${block.visit.id}`} prefetch={false} className={`block h-full rounded-2xl px-3 py-2 leading-snug hover:outline-2 hover:outline-plum ${LOOK[block.visit.status]}`}>
                    <span className="block text-sm tabular-nums">{text.clock(minutes(block.startsAt))}</span>
                    <span className="block font-semibold">{block.visit.contactName}</span>
                    <span className="block text-sm">{block.visit.serviceName}</span>
                    {block.visit.status !== "CONFIRMED" && <span className="block text-sm font-semibold">{visitText(block.visit.status)}</span>}
                  </Link>
                ) : (
                  <div className="h-full rounded-2xl border border-dashed border-mauve bg-white px-3 py-2 text-sm leading-snug">
                    <span className="block font-semibold">{t("off")}</span>
                    <span className="block lg:hidden">{t("range", { from: text.when(block.startsAt), to: text.when(block.endsAt) })}</span>
                    {block.reason}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
