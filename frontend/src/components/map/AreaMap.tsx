import Link from "next/link";
import { AREA, areaView, cityView } from "@/lib/areas";
import type { City } from "@/lib/cities";
import { locate, spotOf, type View } from "@/lib/geo";
import type { CountryWithCount } from "@/lib/types";
import { CountryChip } from "../CountryChip";

const percent = ([x, y]: [number, number]) => ({
  left: `${(x / AREA.width) * 100}%`,
  top: `${(y / AREA.height) * 100}%`,
});

function Frame({ picture, className, children }: { picture: string; className: string; children: React.ReactNode }) {
  return (
    <Link href="/globe" aria-label="Open the globe" className={`group/map relative block overflow-hidden rounded-panel bg-sea ${className}`}>
      {/* Keeps its proportions: a shorter frame cuts the top and the bottom. */}
      <div className="absolute inset-x-0 top-[25%] aspect-[500/860] -translate-y-[25%]">
        {/* eslint-disable-next-line @next/next/no-img-element -- an SVG has nothing to optimize */}
        <img src={picture} alt="" {...AREA} className="size-full" />
        {children}
      </div>
    </Link>
  );
}

/** The countries with events, sized by how many they have. Pressing the map opens the globe. */
export function AreaMap({
  countries,
  place,
  className = "",
}: {
  countries: CountryWithCount[];
  /** "world", a region or a country. */
  place: string;
  className?: string;
}) {
  const view: View = areaView(place) ?? areaView("world")!;
  const pins = countries
    .filter((c) => c.upcoming_events > 0)
    .flatMap((country) => {
      const spot = spotOf(country.code);
      if (!spot) return [];
      const at = locate(view, spot.lon, spot.lat);
      const inside = at[0] > 0 && at[0] < AREA.width && at[1] > 0 && at[1] < AREA.height;
      return inside ? [{ country, at }] : [];
    })
    // The large ones first: the small ones stay above them.
    .sort((a, b) => b.country.upcoming_events - a.country.upcoming_events);
  const top = pins.find((p) => p.country.code === place) ?? pins[0];
  return (
    <Frame picture={`/map/area/${place}`} className={className}>
      {pins.map((pin) => {
        const { country, at } = pin;
        const size = 4.8 + 4.4 * Math.sqrt(country.upcoming_events);
        const chip = at[0] < AREA.width * 0.6 ? "left-full ml-1.5" : "right-full mr-1.5";
        return (
          <span
            key={country.code}
            data-pin
            className={`group/pin absolute -translate-1/2 rounded-full before:absolute before:-inset-1.5 before:rounded-full hover:z-20 ${pin === top ? "z-10" : ""}`}
            style={{ ...percent(at), width: size, height: size }}
          >
            <span className="block size-full rounded-full bg-blue ring-2 ring-white transition-transform duration-150 group-hover/pin:scale-110" />
            <CountryChip
              code={country.code}
              name={country.name}
              detail={country.upcoming_events.toLocaleString("en-GB")}
              className={`pointer-events-none absolute top-1/2 z-20 -translate-y-1/2 ${chip} ${pin === top ? "group-has-[[data-pin]:hover]/map:hidden" : "hidden"} group-hover/pin:flex!`}
            />
          </span>
        );
      })}
    </Frame>
  );
}

/** A city and the distance around it. */
export function CityMap({ city, km, className = "" }: { city: City; km: number; className?: string }) {
  const view = cityView(city, km);
  return (
    <Frame
      picture={`/map/city/${city.country}?at=${city.lon},${city.lat}&km=${km}`}
      className={className}
    >
      <div
        className="absolute -translate-1/2 rounded-full border-2 border-blue bg-blue/18"
        style={{ ...percent([view.x, view.y]), width: view.radius * 2, height: view.radius * 2 }}
      />
      <div className="absolute flex h-0 items-center" style={percent([view.x, view.y])}>
        <span className="-ml-[11px] size-[22px] shrink-0 rounded-full border-3 border-white bg-blue" />
        <span style={{ width: Math.max(8, view.radius - 1) }} className="shrink-0" />
        <CountryChip code={city.country} name={city.name} detail={`${km} km`} />
      </div>
    </Frame>
  );
}
