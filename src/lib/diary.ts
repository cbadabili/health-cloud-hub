import { zonedTimeToDate } from "@/lib/locale";

export interface AvailabilityWindow {
  weekday: number;
  start_time: string;
  end_time: string;
}

export interface AvailabilityException {
  date: string;
  start_time: string | null;
  end_time: string | null;
}

const minutesOfDay = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};

/** Add calendar days without treating a local day as a fixed 24-hour duration. */
export const shiftLocalDate = (date: string, days: number): string => {
  const value = new Date(`${date}T12:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

/** The seven dates in the Monday-first week containing `date`. */
export const weekDates = (date: string): string[] => {
  const weekday = new Date(`${date}T12:00:00.000Z`).getUTCDay();
  const mondayOffset = (weekday + 6) % 7;
  const monday = shiftLocalDate(date, -mondayOffset);
  return Array.from({ length: 7 }, (_, index) => shiftLocalDate(monday, index));
};

/** Practice-local day bounds, including 23- and 25-hour days in DST zones. */
export const localDayRange = (date: string, timezone: string) => ({
  from: zonedTimeToDate(date, "00:00", timezone).toISOString(),
  to: zonedTimeToDate(shiftLocalDate(date, 1), "00:00", timezone).toISOString(),
});

/** Generate available starts; all-day exceptions close a date and timed exceptions replace weekly hours. */
export const generateAvailabilitySlots = (
  date: string,
  timezone: string,
  weekly: AvailabilityWindow[],
  exceptions: AvailabilityException[],
  durationMinutes = 30,
  stepMinutes = 30,
) => {
  const weekday = new Date(`${date}T12:00:00.000Z`).getUTCDay();
  const datedExceptions = exceptions.filter((exception) => exception.date === date);
  if (datedExceptions.some((exception) => exception.start_time === null || exception.end_time === null)) return [];

  const windows = datedExceptions.length
    ? datedExceptions.filter((exception) => exception.start_time && exception.end_time)
    : weekly.filter((window) => window.weekday === weekday);
  const slots: { startsAt: string; time: string }[] = [];
  for (const window of windows) {
    const start = minutesOfDay(window.start_time!);
    const end = minutesOfDay(window.end_time!);
    for (let minute = start; minute + durationMinutes <= end; minute += stepMinutes) {
      const time = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
      slots.push({ startsAt: zonedTimeToDate(date, time, timezone).toISOString(), time });
    }
  }
  return slots.sort((a, b) => a.time.localeCompare(b.time));
};
