"use client";

import { Globe, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const HALF =
  "flex h-[42px] min-w-[130px] flex-1 cursor-pointer items-center justify-center gap-[7px] rounded-full font-medium transition-colors duration-150 lg:w-[131px] lg:flex-none";
const ON = "bg-ink text-white";
const OFF = "text-soft hover:text-ink";

const position = () =>
  new Promise<GeolocationPosition>((done, failed) =>
    navigator.geolocation.getCurrentPosition(done, failed, { timeout: 8000, maximumAge: 600_000 }),
  );

/** Events around the visitor, or in the whole world. */
export function ScopeSwitch({
  near = false,
  keep = {},
  className = "",
}: {
  near?: boolean;
  /** What stays in the address when the scope changes: the view. */
  keep?: Record<string, string>;
  className?: string;
}) {
  const router = useRouter();
  const [searching, setSearching] = useState(false);

  const locate = async () => {
    if (near || searching) return;
    setSearching(true);
    try {
      const { coords } = await position();
      const response = await fetch("/data/cities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: coords.latitude, lon: coords.longitude }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { key } = (await response.json()) as { key: string };
      router.push(`/explore?${new URLSearchParams({ near: key, ...keep })}`);
    } catch {
      // Refused or unknown: the page asks for a city instead.
      router.push(`/explore?${new URLSearchParams({ near: "?", ...keep })}`);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div
      role="group"
      aria-label="Where to search"
      className={`flex shrink-0 rounded-full border border-line bg-pale p-1 ${className}`}
    >
      <button
        type="button"
        aria-pressed={near || searching}
        aria-busy={searching}
        onClick={locate}
        className={`${HALF} ${near || searching ? ON : OFF}`}
      >
        <MapPin size={17} strokeWidth={1.75} aria-hidden />
        {searching ? "Locating" : "Near me"}
      </button>
      <button
        type="button"
        aria-pressed={!near && !searching}
        onClick={() => near && router.push(`/explore?${new URLSearchParams(keep)}`)}
        className={`${HALF} ${near || searching ? OFF : ON}`}
      >
        <Globe size={17} strokeWidth={1.75} aria-hidden />
        Everywhere
      </button>
    </div>
  );
}
