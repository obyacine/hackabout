import { CalendarDays, List, Map } from "lucide-react";
import Link from "next/link";

const VIEWS = [
  { view: "list", name: "List", Icon: List },
  { view: "map", name: "Map", Icon: Map },
  { view: "calendar", name: "Calendar", Icon: CalendarDays },
] as const;

export type ViewName = (typeof VIEWS)[number]["view"];

export const readView = (value: unknown): ViewName => (value === "map" || value === "calendar" ? value : "list");

/**
 * The same events as a list or in a month. The filters stay.
 * "Map" is for small screens only: large ones already have the map beside the list.
 */
export function ViewSwitch({ current, values }: { current: ViewName; values: Record<string, string> }) {
  return (
    <nav aria-label="View" className="on-white flex rounded-full bg-white p-1 max-md:w-full">
      {VIEWS.map(({ view, name, Icon }) => {
        const query = new URLSearchParams(view === "list" ? values : { ...values, view }).toString();
        const active = view === current ? "bg-ink text-white" : "text-soft hover:text-ink";
        // A link to the phone map, opened on a large screen, is the list there.
        const size = view === "map" ? "lg:hidden" : view === "list" && current === "map" ? "lg:bg-ink lg:text-white" : "";
        return (
          <Link
            key={view}
            href={query ? `/explore?${query}` : "/explore"}
            scroll={false}
            aria-current={view === current ? "page" : undefined}
            className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-2 font-medium md:px-4 transition-colors duration-150 ${active} ${size}`}
          >
            <Icon size={17} strokeWidth={1.75} aria-hidden className="md:hidden" />
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
