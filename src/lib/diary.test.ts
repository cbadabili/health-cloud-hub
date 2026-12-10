import { describe, expect, it } from "vitest";
import { formatTime } from "@/lib/locale";
import { generateAvailabilitySlots, weekDates } from "./diary";

describe("diary time helpers", () => {
  it("generates slots in the practice time zone independent of the browser zone", () => {
    const slots = generateAvailabilitySlots(
      "2026-12-10",
      "Africa/Johannesburg",
      [{ weekday: 4, start_time: "09:00", end_time: "10:00" }],
      [],
      30,
      30,
    );

    expect(slots.map((slot) => slot.time)).toEqual(["09:00", "09:30"]);
    expect(slots.map((slot) => formatTime(slot.startsAt, "UTC"))).toEqual(["07:00", "07:30"]);
    expect(slots.map((slot) => formatTime(slot.startsAt, "Africa/Johannesburg"))).toEqual(["09:00", "09:30"]);
  });

  it("uses Monday-first dates when a week crosses the year", () => {
    expect(weekDates("2027-01-01")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});
