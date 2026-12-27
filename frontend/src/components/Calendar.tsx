import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { byStartDay, pickDay, shiftMonth, weeksOf } from "@/lib/calendar";
import { plural, toView, TYPES } from "@/lib/format";
import type { EventPage } from "@/lib/types";
import { EventCard } from "./EventCard";
import { typeDot } from "./TypeTag";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DOTS = 4;
const STEP = "grid size-11 place-items-center rounded-full border border-line bg-white";

const written = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

export const monthName = (month: string) => written(`${month}-01`, { month: "long", year: "numeric" });

/** One month: a dot per event on the day it starts, and the events of the day that is pressed. */
export function Calendar({
  page,
  month,
  day,
  values,
  from,
  to,
}: {
  page: EventPage;
  month: string;
  /** The day of the address, if any. */
  day?: string;
  /** The filters of the address, with the view. */
  values: Record<string, string>;
  /** Dates of the filters: no month outside them. */
  from?: string;
  to?: string;
}) {
  const days = byStartDay(page.items, month);
  const picked = pickDay(day, days, month);
  const events = (picked && days.get(picked)) || [];
  const address = (part: Record<string, string>) => `/explore?${new URLSearchParams({ ...values, ...part })}`;
  const today = new Date().toISOString().slice(0, 10);
  const steps = [
    { by: -1, name: "Previous month", Icon: ChevronLeft, open: !from || month > from.slice(0, 7) },
    { by: 1, name: "Next month", Icon: ChevronRight, open: !to || month < to.slice(0, 7) },
  ];
  const types = [...new Set([...days.values()].flat().map((e) => e.type))].sort();

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
      <section aria-labelledby="month">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="month" className="font-display text-part-s md:text-part">
            {monthName(month)}
          </h2>
          <div className="flex gap-2">
            {steps.map(({ by, name, Icon, open }) =>
              open ? (
                <Link
                  key={by}
                  href={address({ month: shiftMonth(month, by) })}
                  scroll={false}
                  aria-label={name}
                  className={`${STEP} hover:bg-hover`}
                >
                  <Icon size={20} strokeWidth={1.75} aria-hidden />
                </Link>
              ) : (
                <span key={by} aria-hidden className={`${STEP} opacity-40`}>
                  <Icon size={20} strokeWidth={1.75} />
                </span>
              ),
            )}
          </div>
        </div>
        <div aria-hidden className="mb-1.5 grid grid-cols-7 gap-1 text-[13px] font-medium text-faint md:gap-1.5">
          {WEEKDAYS.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1 md:gap-1.5">
          {weeksOf(month)
            .flat()
            .map((date) => {
              const inside = date.startsWith(month);
              const list = days.get(date) ?? [];
              const box = `flex h-16 flex-col justify-between rounded-[14px] border p-1.5 md:h-[100px] md:p-3 ${
                date === picked ? "border-blue bg-window ring-1 ring-blue" : "border-line"
              } ${inside ? "" : "bg-pale text-faint"}`;
              const number = (
                <span className={`text-base leading-5 md:text-lg ${date === today ? "font-bold text-blue underline" : "font-semibold"}`}>
                  {Number(date.slice(8))}
                </span>
              );
              if (!inside || list.length === 0) {
                return (
                  <li key={date} className={box}>
                    {number}
                  </li>
                );
              }
              return (
                <li key={date} className="contents">
                  <Link
                    href={address({ month, day: date })}
                    scroll={false}
                    prefetch={false}
                    aria-current={date === picked ? "date" : undefined}
                    aria-label={`${written(date, { day: "numeric", month: "long" })}, ${plural(list.length, "event")}`}
                    className={`${box} hover:border-field`}
                  >
                    {number}
                    <span className="flex flex-col gap-1.5">
                      <span className="flex gap-1">
                        {list.slice(0, DOTS).map((e) => (
                          <span key={e.id} className={`size-1.5 rounded-full md:size-2 ${typeDot(e.type)}`} />
                        ))}
                      </span>
                      <span className="text-xs leading-4 text-soft max-md:hidden">{plural(list.length, "event")}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
        </ol>
        {types.length > 0 && (
          <ul aria-label="Colors of the dots" className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">
            {types.map((type) => (
              <li key={type} className="flex items-center gap-2">
                <span aria-hidden className={`size-2 rounded-full ${typeDot(type)}`} />
                {TYPES[type] ?? "Event"}
              </li>
            ))}
          </ul>
        )}
        {page.total > page.items.length && (
          <p className="mt-3 text-sm text-soft">
            Only the first {page.items.length.toLocaleString("en-GB")} of {plural(page.total, "event")} of this month
            are shown. Add a filter to see the others.
          </p>
        )}
      </section>
      <section aria-live="polite" className="rounded-panel bg-pale p-5 md:p-6">
        <h3 className="font-display text-sub">
          {picked ? written(picked, { weekday: "long", day: "numeric", month: "long" }) : "Nothing this month"}
        </h3>
        <p className="mt-2 mb-4 text-soft">
          {events.length > 0
            ? `${plural(events.length, "event")} ${events.length === 1 ? "starts" : "start"} this day`
            : "Try another month, or remove a filter"}
        </p>
        <div className="grid gap-3">
          {events.map((e) => (
            <EventCard key={e.id} event={toView(e)} />
          ))}
        </div>
      </section>
    </div>
  );
}
