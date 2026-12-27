import type { Metadata } from "next";
import { Calendar, monthName } from "@/components/Calendar";
import { FilterBar } from "@/components/FilterBar";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { AreaMap, CityMap } from "@/components/map/AreaMap";
import { Results } from "@/components/Results";
import { ScopeSwitch } from "@/components/ScopeSwitch";
import { SearchField } from "@/components/SearchField";
import { Band, Button, Column } from "@/components/ui";
import { readView, ViewSwitch } from "@/components/ViewSwitch";
import { getCountries, getTags } from "@/lib/api";
import { countStarts, readMonth } from "@/lib/calendar";
import { readCity } from "@/lib/cities";
import { DISTANCES, filterGroups, isDay, readDistance, readFilters, type SearchParams } from "@/lib/filters";
import { plural } from "@/lib/format";
import { listEvents, listMonth } from "@/lib/listing";
import { PAGE_SIZES, REGIONS } from "@/lib/regions";

export const metadata: Metadata = {
  title: "Explore tech events",
  description:
    "Every upcoming hackathon, conference, meetup, workshop and CTF we know of, by country, date, price and topic.",
  alternates: { canonical: "/explore" },
};

const SIZE = PAGE_SIZES[0]!;

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const values = readFilters(params);
  const view = readView(params.view);
  const month = readMonth(typeof params.month === "string" ? params.month : undefined, values.from, values.to);
  const day = typeof params.day === "string" ? params.day : undefined;
  const [page, tags, countries] = await Promise.all([
    view === "calendar" ? listMonth(values, month) : listEvents(values, 1, SIZE),
    getTags(),
    getCountries(),
  ]);
  const near = values.near !== undefined;
  const city = readCity(values.near);
  const km = readDistance(values.within);
  const cityCountry = countries.find((c) => c.code === city?.country);
  const country = countries.find((c) => c.code === values.country?.toUpperCase());
  const region = REGIONS.find((r) => r.id === values.region);
  const place = country?.name ?? region?.name;
  const wider = DISTANCES.find((d) => d > km);
  const widerQuery = new URLSearchParams({ ...values, within: String(wider) });
  const map = "h-[70svh] lg:sticky lg:top-28 lg:h-[min(860px,calc(100svh-136px))]";

  // What a change of filter or of scope keeps: the view, and the month being read.
  const stay: Record<string, string> = view === "list" ? {} : { view };
  if (view === "calendar" && params.month) stay.month = month;
  const shown = { ...values, ...stay };
  const inPlace = place ? ` in ${place}` : "";
  const when = view === "calendar" ? ` in ${monthName(month)}` : ", the next ones first";
  const starts = view === "calendar" ? countStarts(page.items, month) : 0;
  const count =
    view === "calendar"
      ? `${page.total > page.items.length ? "At least " : ""}${plural(starts, "event")} ${starts === 1 ? "starts" : "start"}`
      : plural(page.total, "event");
  const intro = !near
    ? `${count}${inPlace}${when}`
    : city
      ? `In and around ${city.name}${when}`
      : "Choose a city to see what happens around it";
  const nowhere = near && !city;
  const where = (
    <div className="min-h-60 rounded-card bg-pale p-6 md:p-8">
      <p className="font-display text-sub">Where are you?</p>
      <p className="mt-2 text-base text-soft">We could not find your position. Choose a city in the filters.</p>
    </div>
  );
  const list = nowhere ? (
    where
  ) : (
    <Results page={page} values={values} size={SIZE} columns={2}>
      {near && city && wider && (
        <Button href={`/explore?${widerQuery}`} look="secondary" className="max-md:w-full">
          Search a wider area
        </Button>
      )}
    </Results>
  );
  const onMap = view === "map";

  return (
    <>
      <Header current="/explore" />
      <main id="content">
        <Band className="flex flex-col gap-4 pt-[100px] pb-6 md:gap-6 md:pt-[136px] md:pb-10">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-6">
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-[42px] leading-[44px] tracking-[-0.03em] md:text-page">
                {near ? "Events near you" : "Explore events"}
              </h1>
              <p className="mt-4 text-base md:mt-5" role="status">
                {intro}
              </p>
            </div>
            <div className="on-white flex flex-col gap-4 md:flex-row md:items-center lg:gap-6">
              <ScopeSwitch near={near} keep={stay} />
              <SearchField
                values={shown}
                placeholder="Search events"
                className="md:flex-1 lg:w-[380px] lg:flex-none xl:w-[480px]"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="min-w-0 flex-1 max-md:basis-full">
              <FilterBar
                groups={near ? filterGroups(tags, countries).slice(2) : filterGroups(tags, countries)}
                values={near ? { ...shown, within: String(km) } : shown}
                city={near ? (city ? `${city.name}, ${cityCountry?.name ?? city.country}` : "") : undefined}
              />
            </div>
            <ViewSwitch current={view} values={values} />
          </div>
        </Band>
        <Column className="pt-5 pb-14 md:pt-10 md:pb-24">
          {view === "calendar" ? (
            nowhere ? (
              where
            ) : (
              <Calendar
                page={page}
                month={month}
                day={day}
                values={shown}
                from={isDay(values.from) ? values.from : undefined}
                to={isDay(values.to) ? values.to : undefined}
              />
            )
          ) : (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_500px]">
              <div className={onMap ? "max-lg:hidden" : ""}>{list}</div>
              <div className={onMap ? "" : "max-lg:hidden"}>
                {city ? (
                  <CityMap city={city} km={km} className={map} />
                ) : (
                  <AreaMap
                    countries={countries}
                    place={country?.code ?? region?.id ?? "world"}
                    className={map}
                  />
                )}
              </div>
            </div>
          )}
        </Column>
      </main>
      <Footer />
    </>
  );
}
