/** The month of "Explore": its grid, and the day of each event. Days are written 2027-01-31. */

import { isDay } from "./filters";
import { localDay } from "./format";
import type { ApiEvent } from "./types";

const MONTH = /^20\d\d-(0[1-9]|1[0-2])$/;

const toDay = (date: Date) => date.toISOString().slice(0, 10);
const firstOf = (month: string) => new Date(`${month}-01T00:00:00Z`);

export function shiftMonth(month: string, by: number): string {
  const date = firstOf(month);
  date.setUTCMonth(date.getUTCMonth() + by);
  return toDay(date).slice(0, 7);
}

/** The month of an address: this one by default, always within the dates of the filters. */
export function readMonth(value: string | undefined, from?: string, to?: string, now = new Date()): string {
  const month = value && MONTH.test(value) ? value : toDay(now).slice(0, 7);
  const [first, last] = [from?.slice(0, 7), to?.slice(0, 7)];
  if (first && MONTH.test(first) && month < first) return first;
  if (last && MONTH.test(last) && month > last) return last;
  return month;
}

/** The weeks of a month, from Monday, with the days of its neighbors that complete them. */
export function weeksOf(month: string): string[][] {
  const date = firstOf(month);
  date.setUTCDate(1 - ((date.getUTCDay() + 6) % 7));
  const weeks: string[][] = [];
  do {
    weeks.push(
      Array.from({ length: 7 }, () => {
        const day = toDay(date);
        date.setUTCDate(date.getUTCDate() + 1);
        return day;
      }),
    );
  } while (toDay(date).startsWith(month));
  return weeks;
}

/** Dates to ask the API for: a day wider than the month, for time zones, within the filters. */
export function monthRange(month: string, from?: string, to?: string): { from: string; to: string } {
  const start = firstOf(month);
  start.setUTCDate(0);
  const end = firstOf(shiftMonth(month, 1));
  return {
    from: isDay(from) && from > toDay(start) ? from : toDay(start),
    to: isDay(to) && to < toDay(end) ? to : toDay(end),
  };
}

/** The events that start in this month, by day, where they happen. */
export function byStartDay<T extends Pick<ApiEvent, "starts_at" | "country">>(
  events: T[],
  month: string,
): Map<string, T[]> {
  const days = new Map<string, T[]>();
  for (const event of events) {
    if (!event.starts_at) continue;
    const day = localDay(event.starts_at, event.country?.code ?? null);
    if (!day.startsWith(month)) continue;
    const same = days.get(day);
    if (same) same.push(event);
    else days.set(day, [event]);
  }
  return days;
}

/** How many events the grid of this month shows: the API also returns the ones already running. */
export const countStarts = (events: Pick<ApiEvent, "starts_at" | "country">[], month: string): number =>
  [...byStartDay(events, month).values()].reduce((sum, day) => sum + day.length, 0);

/** The day whose events are listed: the one asked for, else the next one with events. */
export function pickDay(
  value: string | undefined,
  days: ReadonlyMap<string, unknown>,
  month: string,
  now = new Date(),
): string | null {
  if (value && value.startsWith(month) && weeksOf(month).flat().includes(value)) return value;
  const busy = [...days.keys()].sort();
  const today = toDay(now);
  return busy.find((day) => day >= today) ?? busy[0] ?? null;
}
