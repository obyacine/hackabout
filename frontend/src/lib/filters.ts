import { REGIONS } from "./regions";
import type { CountryWithCount, Tag } from "./types";
import { TYPES } from "./format";

export type Option = { value: string; label: string };
export type Group = { key: string; label: string; options: Option[]; multiple?: boolean; required?: boolean };
export type SearchParams = Record<string, string | string[] | undefined>;

export const LEVELS: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  all: "All levels",
};
export const FORMATS: Record<string, string> = {
  onsite: "On site",
  online: "Online",
  hybrid: "On site and online",
};

const options = (names: Record<string, string>): Option[] =>
  Object.entries(names).map(([value, label]) => ({ value, label }));

const GROUPS = {
  type: { key: "type", label: "Event type", options: options(TYPES) },
  price: {
    key: "price",
    label: "Price",
    options: [
      { value: "free", label: "Free" },
      { value: "paid", label: "Paid" },
    ],
  },
  level: { key: "level", label: "Level", options: options(LEVELS).slice(0, 3) },
  format: { key: "format", label: "Format", options: options(FORMATS) },
  audience: {
    key: "audience",
    label: "Who can attend",
    options: [{ value: "everyone", label: "Open to everyone" }],
  },
  region: {
    key: "region",
    label: "Region",
    options: REGIONS.map((r) => ({ value: r.id, label: r.name })),
  },
} satisfies Record<string, Group>;

/** Filters of a country page, or of "Explore" when the list of countries is given. */
export function filterGroups(tags: Tag[], countries?: CountryWithCount[]): Group[] {
  const { type, price, level, format, audience, region } = GROUPS;
  const where: Group[] = countries
    ? [
        region,
        {
          key: "country",
          label: "Country",
          options: countries
            .filter((c) => c.upcoming_events > 0)
            .map((c) => ({ value: c.code, label: c.name }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        },
      ]
    : [];
  const topics: Group = {
    key: "tags",
    label: "Tags",
    multiple: true,
    options: tags.map((t) => ({ value: t.slug, label: t.name })),
  };
  return countries
    ? [...where, type, price, topics, level, format, audience]
    : [type, price, format, topics, level, audience];
}

/** Distances of "Near me", in kilometers. */
export const DISTANCES = [25, 50, 100, 250, 500];
export const DISTANCE = 50;

export function readDistance(value: string | undefined): number {
  return DISTANCES.includes(Number(value)) ? Number(value) : DISTANCE;
}

export const WITHIN: Group = {
  key: "within",
  label: "Distance",
  required: true,
  options: DISTANCES.map((km) => ({ value: String(km), label: `Within ${km} km` })),
};

const KEYS = ["near", "within", "region", "country", "type", "price", "tags", "level", "format", "audience", "q", "from", "to"];

/** Only the filters we know, as they are in the address. */
export function readFilters(params: SearchParams): Record<string, string> {
  const found = Object.fromEntries(
    KEYS.flatMap((key) => {
      const text = first(params[key]);
      return text ? [[key, text]] : [];
    }),
  );
  // Around a city, the region and the country say nothing more.
  if (found.near) {
    delete found.region;
    delete found.country;
  } else delete found.within;
  return found;
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
export const isDay = (value: string | undefined): value is string =>
  value !== undefined && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value));

/** Address of the page to API parameters. Anything unknown is ignored, never an error. */
export function toApiParams(params: SearchParams): URLSearchParams {
  const out = new URLSearchParams();
  const pick = (key: keyof typeof GROUPS) => {
    const value = first(params[key]);
    return GROUPS[key].options.some((o) => o.value === value) ? value! : null;
  };
  for (const key of ["type", "level", "format", "region"] as const) {
    const value = pick(key);
    if (value) out.set(key, value);
  }
  const price = pick("price");
  if (price) out.set("is_free", String(price === "free"));
  if (pick("audience")) out.set("open_to_all", "true");
  const country = first(params.country);
  if (country && /^[A-Za-z]{2}$/.test(country)) out.set("country", country.toUpperCase());
  const tags = first(params.tags)?.split(",").filter((t) => /^[a-z0-9-]{1,40}$/.test(t)) ?? [];
  for (const tag of tags.slice(0, 20)) out.append("tags", tag);
  const q = first(params.q)?.trim().slice(0, 100);
  if (q) out.set("q", q);
  const [from, to] = [first(params.from), first(params.to)];
  if (isDay(from)) out.set("date_from", `${from}T00:00:00Z`);
  if (isDay(to)) out.set("date_to", `${to}T23:59:59Z`);
  return out;
}
