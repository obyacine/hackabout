"use client";

import { ChevronDown, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { WITHIN, type Group } from "@/lib/filters";
import { CityPicker } from "./CityPicker";
import { ActionButton } from "./ui";

type Values = Record<string, string>;

const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

function Dates({ values, set }: { values: Values; set: (part: Values) => void }) {
  const box = "mt-2 h-11 w-full rounded-[14px] border border-field px-3 focus:border-ink outline-none";
  return (
    <div className="w-full space-y-3 p-2 md:w-64">
      <div className="flex gap-2">
        {[7, 30].map((days) => (
          <button
            key={days}
            type="button"
            onClick={() => set({ from: day(0), to: day(days) })}
            className="h-11 flex-1 rounded-full border border-line font-medium hover:bg-hover"
          >
            Next {days} days
          </button>
        ))}
      </div>
      {(["from", "to"] as const).map((key) => (
        <label key={key} className="block font-medium">
          {key === "from" ? "From" : "To"}
          <input
            type="date"
            value={values[key] ?? ""}
            min={key === "to" ? values.from : undefined}
            onChange={(e) => set({ [key]: e.target.value })}
            className={box}
          />
        </label>
      ))}
    </div>
  );
}

function Options({
  group,
  value,
  onChange,
}: {
  group: Group;
  value: string;
  onChange: (value: string) => void;
}) {
  const name = useId();
  const chosen = value ? value.split(",") : [];
  const option = (v: string, label: string, checked: boolean, next: string) => (
    <label
      key={v}
      className="flex min-h-10 cursor-pointer items-center gap-3 rounded-[14px] px-2.5 hover:bg-hover"
    >
      <input
        type={group.multiple ? "checkbox" : "radio"}
        name={name}
        checked={checked}
        onChange={() => onChange(next)}
        className="size-4 accent-blue"
      />
      {label}
    </label>
  );
  return (
    <div className="max-h-80 overflow-y-auto md:min-w-52">
      {!group.multiple && !group.required && option("", "Any", !value, "")}
      {group.options.map((o) => {
        const on = chosen.includes(o.value);
        const next = group.multiple
          ? (on ? chosen.filter((c) => c !== o.value) : [...chosen, o.value]).join(",")
          : o.value;
        return option(o.value, o.label, on, next);
      })}
    </div>
  );
}

function Dropdown({
  label,
  active,
  outlined,
  startOpen = false,
  children,
}: {
  label: string;
  active: boolean;
  /** On a white page. */
  outlined: boolean;
  startOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  const button = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1.5 rounded-full pr-3.5 pl-[18px] font-medium whitespace-nowrap transition-colors duration-150 ${outlined ? "h-11 border" : "h-[42px]"} ${active ? "border-ink bg-ink text-white hover:bg-ink-hover" : "border-line bg-white text-ink hover:bg-hover"}`}
      >
        {label}
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden />
      </button>
      {open && (
        <div
          id={id}
          className="absolute top-full left-0 z-30 mt-2 rounded-card bg-white p-1.5 text-ink shadow-panel transition-opacity duration-150 ease-out starting:opacity-0"
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** The filters live in the address of the page: a filtered list can be shared. */
export function FilterBar({
  groups,
  values,
  city,
  outlined = false,
}: {
  groups: Group[];
  values: Values;
  /** Around this city: "Paris, France". Empty while it is not chosen yet. */
  city?: string;
  outlined?: boolean;
}) {
  const router = useRouter();
  const path = usePathname();
  const panel = useRef<HTMLDialogElement>(null);
  const near = city !== undefined;

  const set = (part: Values) => {
    const next = Object.entries({ ...values, ...part }).filter(([, v]) => v);
    const query = new URLSearchParams(next).toString();
    router.push(query ? `${path}?${query}` : path, { scroll: false });
  };

  const labelOf = (group: Group) => {
    const value = values[group.key];
    if (!value) return group.label;
    if (group.multiple) return `${group.label} (${value.split(",").length})`;
    return group.options.find((o) => o.value === value)?.label ?? group.label;
  };
  const dated = Boolean(values.from || values.to);
  const active = groups.filter((g) => !g.required && values[g.key]).length + Number(dated);
  const clear = () => {
    // Clearing the filters does not change the view.
    const stay = near ? ["near", "within", "view", "month"] : ["view", "month"];
    const kept = new URLSearchParams(stay.flatMap((k) => (values[k] ? [[k, values[k]]] : [])));
    router.push(kept.size ? `${path}?${kept}` : path, { scroll: false });
  };
  const all = near && city ? [WITHIN, ...groups] : groups;

  return (
    <div className="on-white flex flex-wrap items-center gap-2">
      <div className="contents max-md:hidden">
        {near && (
          <Dropdown
            key={city}
            label={city || "Choose a city"}
            active={Boolean(city)}
            outlined={outlined}
            startOpen={!city}
          >
            <CityPicker onPick={(key) => set({ near: key })} />
          </Dropdown>
        )}
        {all.map((group) => (
          <Dropdown
            key={group.key}
            label={labelOf(group)}
            active={Boolean(values[group.key])}
            outlined={outlined}
          >
            <Options
              group={group}
              value={values[group.key] ?? ""}
              onChange={(v) => set({ [group.key]: v })}
            />
          </Dropdown>
        ))}
        <Dropdown label={dated ? "Dates (1)" : "Dates"} active={dated} outlined={outlined}>
          <Dates values={values} set={set} />
        </Dropdown>
      </div>
      <ActionButton
        look="secondary"
        className="flex-1 md:hidden"
        onClick={() => panel.current?.showModal()}
      >
        {active ? `Filters (${active})` : "Filters"}
      </ActionButton>
      {(active > 0 || values.q) && (
        <button
          type="button"
          onClick={clear}
          className={`h-11 rounded-full px-3 font-medium underline-offset-4 hover:underline ${outlined ? "text-blue" : "text-white"}`}
        >
          Clear
        </button>
      )}
      <dialog
        ref={panel}
        aria-label="Filters"
        className="mt-auto mb-0 max-h-[88dvh] w-full max-w-none rounded-t-panel bg-white text-ink backdrop:bg-ink/40 md:hidden"
      >
        <div className="p-5 pb-28">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-part-s">Filters</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => panel.current?.close()}
              className="-mr-2 grid size-11 place-items-center rounded-full"
            >
              <X size={24} strokeWidth={1.75} />
            </button>
          </div>
          {near && (
            <details key={city} open={!city} className="border-b border-line">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between font-medium">
                {city || "Choose a city"}
                <ChevronDown size={18} strokeWidth={1.75} aria-hidden />
              </summary>
              <CityPicker onPick={(key) => set({ near: key })} />
            </details>
          )}
          {all.map((group) => (
            <details key={group.key} open={Boolean(values[group.key])} className="border-b border-line">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between font-medium">
                {labelOf(group)}
                <ChevronDown size={18} strokeWidth={1.75} aria-hidden />
              </summary>
              <div className="pb-3">
                <Options
                  group={group}
                  value={values[group.key] ?? ""}
                  onChange={(v) => set({ [group.key]: v })}
                />
              </div>
            </details>
          ))}
          <p className="pt-3 font-medium">Dates</p>
          <Dates values={values} set={set} />
        </div>
        <div className="fixed inset-x-0 bottom-0 bg-white p-4">
          <ActionButton className="w-full" onClick={() => panel.current?.close()}>
            Show the events
          </ActionButton>
        </div>
      </dialog>
    </div>
  );
}
