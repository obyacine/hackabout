import "server-only";
import { getEvents } from "./api";
import { monthRange } from "./calendar";
import { countriesAround, distance, findCity, readCity } from "./cities";
import { readDistance, toApiParams } from "./filters";
import type { EventDetails, EventPage } from "./types";

const MOST = 100;

/** Every event that matches, page after page, in one country or everywhere. */
// shortcut: 10 pages at most (1,000 events); ask the API for counts per day if a month grows past it.
async function everyEvent(params: URLSearchParams, country?: string): Promise<EventPage> {
  const read = (page: number) => {
    const query = new URLSearchParams(params);
    if (country) query.set("country", country);
    query.set("page", String(page));
    query.set("page_size", String(MOST));
    return getEvents(query);
  };
  const first = await read(1);
  const pages = Math.min(10, Math.ceil(first.total / MOST));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => read(i + 2)));
  return { items: [first, ...rest].flatMap((p) => p.items), total: first.total };
}

/** Every event around a city, the next ones first. */
async function around(params: URLSearchParams, values: Record<string, string>): Promise<EventDetails[]> {
  const city = readCity(values.near);
  if (!city) return [];
  const km = readDistance(values.within);
  const found = await Promise.all(countriesAround(city, km).map((code) => everyEvent(params, code)));
  return found
    .flatMap((page) => page.items)
    .filter((event) => {
      const place = event.format !== "online" && findCity(event.country?.code ?? null, event.city);
      return place && distance(city, place) <= km;
    })
    .sort((a, b) => (a.starts_at ?? "9").localeCompare(b.starts_at ?? "9"));
}

/** One page of events for the filters of an address, around a city when it names one. */
export async function listEvents(
  values: Record<string, string>,
  page: number,
  size: number,
): Promise<EventPage> {
  const params = toApiParams(values);
  if (!values.near) {
    params.set("page", String(page));
    params.set("page_size", String(size));
    return getEvents(params);
  }
  const items = await around(params, values);
  return { items: items.slice((page - 1) * size, page * size), total: items.length };
}

/** The events of the month of a calendar. `total` is larger when not all of them were read. */
export async function listMonth(values: Record<string, string>, month: string): Promise<EventPage> {
  const range = monthRange(month, values.from, values.to);
  // Dates of the filters outside this month: never ask for a range that ends before it starts.
  if (range.from > range.to) return { items: [], total: 0 };
  const params = toApiParams({ ...values, ...range });
  if (!values.near) return everyEvent(params);
  const items = await around(params, values);
  return { items, total: items.length };
}
