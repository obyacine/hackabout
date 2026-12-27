import type { MetadataRoute } from "next";
import { getCountries, getEvents } from "@/lib/api";

export const dynamic = "force-dynamic";

const SITE = process.env.SITE_URL ?? "http://localhost:3010";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [countries, first] = await Promise.all([getCountries(), getEvents({ page_size: "100" })]);
  const pages = Math.min(100, Math.ceil(first.total / 100));
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
      getEvents({ page_size: "100", page: String(i + 2) }),
    ),
  );
  return [
    { url: SITE },
    { url: `${SITE}/explore` },
    { url: `${SITE}/map` },
    { url: `${SITE}/globe` },
    { url: `${SITE}/submit` },
    ...countries
      .filter((c) => c.upcoming_events > 0)
      .map((c) => ({ url: `${SITE}/country/${c.code.toLowerCase()}` })),
    ...[first, ...rest].flatMap((p) => p.items.map((e) => ({ url: `${SITE}/event/${e.slug}` }))),
  ];
}
