import { describe, expect, it } from "vitest";
import { byStartDay, countStarts, monthRange, pickDay, readMonth, shiftMonth, weeksOf } from "./calendar";

const now = new Date("2026-12-27T12:00:00Z");
const algeria = { code: "DZ", name: "Algeria", region: "africa", subregion: "North Africa" };

describe("readMonth", () => {
  it.each([
    ["2027-01", undefined, undefined, "2027-01"],
    [undefined, undefined, undefined, "2026-12"],
    ["2027-13", undefined, undefined, "2026-12"],
    ["9999-12", undefined, undefined, "2026-12"],
    [undefined, "2027-03-04", undefined, "2027-03"],
    ["2027-06", "2027-01-01", "2027-02-10", "2027-02"],
    ["2027-01", "nonsense", undefined, "2027-01"],
  ])("reads %s between %s and %s", (value, from, to, month) => {
    expect(readMonth(value, from, to, now)).toBe(month);
  });
});

it("moves over the years", () => {
  expect([shiftMonth("2026-12", 1), shiftMonth("2027-01", -1)]).toEqual(["2027-01", "2026-12"]);
});

it("starts weeks on Monday and fills them", () => {
  const weeks = weeksOf("2027-01");
  expect(weeks).toHaveLength(5);
  expect(weeks[0]![0]).toBe("2026-12-28");
  expect(weeks[4]![6]).toBe("2027-01-31");
  // A month that begins on Monday and has four weeks: nothing around it.
  expect(weeksOf("2027-02").flat()).toHaveLength(28);
});

it("asks for a day more on each side, but never outside the dates of the filters", () => {
  expect(monthRange("2027-01")).toEqual({ from: "2026-12-31", to: "2027-02-01" });
  expect(monthRange("2027-01", "2027-01-10", "2027-01-20")).toEqual({ from: "2027-01-10", to: "2027-01-20" });
});

it("ignores dates of the address that are not days, as the list does", () => {
  expect(monthRange("2027-01", "nope", "2027-99-99")).toEqual({ from: "2026-12-31", to: "2027-02-01" });
});

it("puts an event on the day it starts where it happens, in the month only", () => {
  const events = [
    { id: "late", starts_at: "2027-01-08T23:30:00Z", country: algeria },
    { id: "day", starts_at: "2027-01-09T00:00:00Z", country: algeria },
    { id: "before", starts_at: "2026-12-20T00:00:00Z", country: null },
    { id: "unknown", starts_at: null, country: null },
  ];
  const days = byStartDay(events, "2027-01");
  expect([...days.keys()]).toEqual(["2027-01-09"]);
  expect(days.get("2027-01-09")!.map((e) => e.id)).toEqual(["late", "day"]);
});

it("counts the events that start in the month, not the ones around it or already running", () => {
  const events = ["2026-12-20", "2026-12-31", "2027-01-01", "2027-01-31", "2027-02-01"].map((day) => ({
    starts_at: `${day}T00:00:00Z`,
    country: algeria,
  }));
  expect(countStarts(events, "2027-01")).toBe(2);
  expect(countStarts([], "2027-01")).toBe(0);
});

describe("pickDay", () => {
  const days = new Map([
    ["2026-12-02", []],
    ["2026-12-30", []],
  ]);
  it("keeps the day of the address when it is in the month", () => {
    expect(pickDay("2026-12-05", days, "2026-12", now)).toBe("2026-12-05");
  });
  it("otherwise takes the next day with events", () => {
    expect(pickDay(undefined, days, "2026-12", now)).toBe("2026-12-30");
    expect(pickDay("2027-01-01", days, "2026-12", now)).toBe("2026-12-30");
  });
  it("falls back to the first day with events, then to nothing", () => {
    expect(pickDay(undefined, new Map([["2026-12-02", []]]), "2026-12", now)).toBe("2026-12-02");
    expect(pickDay(undefined, new Map(), "2026-12", now)).toBeNull();
  });
});
