// Pure date utilities for Calendar / RangeCalendar / date pickers.
// Date values are calendar dates serialized as "YYYY-MM-DD" (no timezone
// conversion); all arithmetic uses UTC internally so DST never shifts a day.

export interface DateParts {
  year: number;
  /** 0-based month (0 = January, 11 = December). */
  month: number;
  day: number;
}

export interface CalendarDate extends DateParts {
  /** Canonical "YYYY-MM-DD" value. */
  value: string;
  /** False for leading/trailing padding cells from adjacent months. */
  inMonth: boolean;
}

export interface DateRangeValue {
  /** "YYYY-MM-DD" or "" while no start is chosen. */
  start: string;
  /** "YYYY-MM-DD" or "" while the range is pending/cleared. */
  end: string;
}

export interface DateDisabledOptions {
  min?: string;
  max?: string;
  disabledDates?: string[];
  disabledDate?: (value: string) => boolean;
}

export const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
export const WEEKDAY_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function pad2(value: number): string {
  return value < 10 ? "0" + String(value) : String(value);
}

export function makeDateValue(year: number, month: number, day: number): string {
  return String(year).padStart(4, "0") + "-" + pad2(month + 1) + "-" + pad2(day);
}

function parseYearMonthDay(value?: string | null): DateParts | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1) return null;
  const utc = new Date(Date.UTC(year, month, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function parseDateValue(value?: string | null): DateParts | null {
  return parseYearMonthDay(value);
}

export function isValidDateValue(value?: string | null): boolean {
  return parseYearMonthDay(value) !== null;
}

export function dateParts(value?: string | null): DateParts {
  const parsed = parseYearMonthDay(value);
  if (parsed) return parsed;
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

export function toDateValue(parts: DateParts): string {
  return makeDateValue(parts.year, parts.month, parts.day);
}

export function todayDateValue(): string {
  const now = new Date();
  return makeDateValue(now.getFullYear(), now.getMonth(), now.getDate());
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function weekdayOfFirst(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 1)).getUTCDay();
}

export function weekdayLabels(weekStartsOn: 0 | 1 = 0): string[] {
  const start = weekStartsOn === 1 ? 1 : 0;
  return Array.from({ length: 7 }, (_, i) => WEEKDAY_LABELS[(start + i) % 7]);
}

export function monthKey(year: number, month: number): string {
  return String(year).padStart(4, "0") + "-" + pad2(month + 1);
}

export function currentMonthKey(): string {
  const now = new Date();
  return monthKey(now.getFullYear(), now.getMonth());
}

export function parseMonthKey(value?: string | null): { year: number; month: number } | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(String(value).trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (month < 0 || month > 11) return null;
  return { year, month };
}

export function normalizeMonthKey(value?: string | null, fallback?: string): string {
  const parsed = parseMonthKey(value);
  if (parsed) return monthKey(parsed.year, parsed.month);
  const fb = parseMonthKey(fallback);
  if (fb) return monthKey(fb.year, fb.month);
  return currentMonthKey();
}

export function monthTitle(year: number, month: number): string {
  return MONTH_NAMES[((month % 12) + 12) % 12] + " " + String(year);
}

export function compareDateValues(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function isDateInBounds(value: string, min?: string, max?: string): boolean {
  if (min && isValidDateValue(min) && compareDateValues(value, min) < 0) return false;
  if (max && isValidDateValue(max) && compareDateValues(value, max) > 0) return false;
  return true;
}

export function isDateDisabled(value: string, options: DateDisabledOptions = {}): boolean {
  if (!isValidDateValue(value)) return true;
  if (!isDateInBounds(value, options.min, options.max)) return true;
  if (options.disabledDates && options.disabledDates.indexOf(value) >= 0) return true;
  if (options.disabledDate) {
    try {
      if (options.disabledDate(value)) return true;
    } catch (_) {
      return true;
    }
  }
  return false;
}

export function addDays(value: string, amount: number): string {
  const parts = dateParts(value);
  const utc = new Date(Date.UTC(parts.year, parts.month, parts.day + Math.trunc(amount)));
  return makeDateValue(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

export function addMonthsToParts(parts: DateParts, delta: number): DateParts {
  const total = parts.year * 12 + parts.month + Math.trunc(delta);
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const day = Math.min(parts.day, daysInMonth(year, month));
  return { year, month, day };
}

export function addMonths(value: string, delta: number): string {
  return toDateValue(addMonthsToParts(dateParts(value), delta));
}

export function startOfWeek(value: string, weekStartsOn: 0 | 1 = 0): string {
  const parts = dateParts(value);
  const weekday = new Date(Date.UTC(parts.year, parts.month, parts.day)).getUTCDay();
  const start = weekStartsOn === 1 ? 1 : 0;
  const offset = (weekday - start + 7) % 7;
  return addDays(value, -offset);
}

export function endOfWeek(value: string, weekStartsOn: 0 | 1 = 0): string {
  return addDays(startOfWeek(value, weekStartsOn), 6);
}

/** Build the month grid; fixedWeeks=true always returns 6 rows for stable height. */
export function monthGrid(
  year: number,
  month: number,
  weekStartsOn: 0 | 1 = 0,
  fixedWeeks = true
): CalendarDate[][] {
  const start = weekStartsOn === 1 ? 1 : 0;
  const firstWeekday = weekdayOfFirst(year, month);
  const offset = (firstWeekday - start + 7) % 7;
  const count = daysInMonth(year, month);
  const totalCells = fixedWeeks ? 42 : Math.ceil((offset + count) / 7) * 7;
  const cells: CalendarDate[] = [];
  for (let i = 0; i < totalCells; i++) {
    const utc = new Date(Date.UTC(year, month, 1 - offset + i));
    const cy = utc.getUTCFullYear();
    const cm = utc.getUTCMonth();
    const cd = utc.getUTCDate();
    cells.push({
      year: cy,
      month: cm,
      day: cd,
      value: makeDateValue(cy, cm, cd),
      inMonth: cy === year && cm === month,
    });
  }
  const weeks: CalendarDate[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

export function formatDateLong(value?: string | null): string {
  const parts = parseYearMonthDay(value);
  if (!parts) return "";
  const weekday = new Date(Date.UTC(parts.year, parts.month, parts.day)).getUTCDay();
  return (
    WEEKDAY_LONG[weekday] +
    ", " +
    MONTH_NAMES[parts.month] +
    " " +
    parts.day +
    ", " +
    parts.year
  );
}

export function formatDateLabel(value?: string | null): string {
  const parts = parseYearMonthDay(value);
  if (!parts) return "";
  return MONTH_NAMES[parts.month] + " " + parts.day + ", " + parts.year;
}

export function formatDateUs(value?: string | null): string {
  const parts = parseYearMonthDay(value);
  if (!parts) return "";
  return String(parts.month + 1) + "/" + String(parts.day) + "/" + String(parts.year);
}

export function formatDateShort(value?: string | null): string {
  const parts = parseYearMonthDay(value);
  if (!parts) return "";
  return MONTH_NAMES[parts.month].slice(0, 3) + " " + parts.day + ", " + parts.year;
}

export function normalizeDateRange(raw: unknown): DateRangeValue {
  let start = "";
  let end = "";
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    start = typeof obj.start === "string" ? obj.start.trim() : "";
    end = typeof obj.end === "string" ? obj.end.trim() : "";
  }
  if (!isValidDateValue(start)) start = "";
  if (!isValidDateValue(end)) end = "";
  if (start && end && compareDateValues(start, end) > 0) {
    const swap = start;
    start = end;
    end = swap;
  }
  return { start, end };
}

export function isRangeComplete(range: DateRangeValue): boolean {
  return Boolean(range.start && range.end);
}

export function isInDateRange(range: DateRangeValue, value: string): boolean {
  const r = normalizeDateRange(range);
  if (!r.start) return false;
  if (!r.end) return false;
  return compareDateValues(value, r.start) >= 0 && compareDateValues(value, r.end) <= 0;
}

export function isRangeStart(range: DateRangeValue, value: string): boolean {
  return Boolean(range.start && range.start === value);
}

export function isRangeEnd(range: DateRangeValue, value: string): boolean {
  return Boolean(range.end && range.end === value);
}
