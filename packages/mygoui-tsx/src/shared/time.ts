// Pure time utilities for the time picker. Values are "HH:MM" or
// "HH:MM:SS" strings in 24-hour form; display formatting can use 12-hour.

export type HourCycle = 12 | 24;
export type TimeSegment = "hours" | "minutes" | "seconds";

export interface TimeParts {
  hours: number;
  minutes: number;
  seconds: number;
}

export function padTime(value: number): string {
  const n = Math.max(0, Math.trunc(value));
  return n < 10 ? "0" + String(n) : String(n);
}

export function parseTimeValue(value?: string | null): TimeParts {
  const raw = value === undefined || value === null ? "" : String(value).trim();
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(raw);
  if (!match) return { hours: 9, minutes: 0, seconds: 0 };
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] === undefined ? 0 : Number(match[3]);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59 ||
    seconds < 0 ||
    seconds > 59
  ) {
    return { hours: 9, minutes: 0, seconds: 0 };
  }
  return { hours, minutes, seconds };
}

export function formatTimeValue(parts: TimeParts, showSeconds = false): string {
  const h = padTime(((Math.trunc(parts.hours) % 24) + 24) % 24);
  const m = padTime(((Math.trunc(parts.minutes) % 60) + 60) % 60);
  const s = padTime(((Math.trunc(parts.seconds) % 60) + 60) % 60);
  return showSeconds ? h + ":" + m + ":" + s : h + ":" + m;
}

export function isPm(parts: TimeParts): boolean {
  return (((Math.trunc(parts.hours) % 24) + 24) % 24) >= 12;
}

export function displayHour(parts: TimeParts, hourCycle: HourCycle = 24): number {
  const h = ((Math.trunc(parts.hours) % 24) + 24) % 24;
  if (hourCycle === 12) return h % 12 === 0 ? 12 : h % 12;
  return h;
}

export function timePeriodLabel(parts: TimeParts): "AM" | "PM" {
  return isPm(parts) ? "PM" : "AM";
}

export function formatTimeDisplay(
  parts: TimeParts,
  hourCycle: HourCycle = 24,
  showSeconds = false
): string {
  const hourText =
    hourCycle === 12 ? String(displayHour(parts, 12)) : padTime(displayHour(parts, 24));
  const base =
    hourText +
    ":" +
    padTime(((Math.trunc(parts.minutes) % 60) + 60) % 60) +
    (showSeconds ? ":" + padTime(((Math.trunc(parts.seconds) % 60) + 60) % 60) : "");
  return hourCycle === 12 ? base + " " + timePeriodLabel(parts) : base;
}

function keepSeconds(value: string | null | undefined, segment: TimeSegment, showSeconds?: boolean): boolean {
  if (showSeconds !== undefined) return showSeconds;
  return segment === "seconds" || /:\d{2}:\d{2}$/.test(String(value || ""));
}

export function adjustTimeValue(
  value: string | null | undefined,
  segment: TimeSegment,
  delta: number,
  minuteStep = 1,
  showSeconds?: boolean
): string {
  const parts = parseTimeValue(value);
  const step = Number.isFinite(minuteStep) && minuteStep > 0 ? Math.trunc(minuteStep) : 1;
  if (segment === "hours") {
    parts.hours = (((parts.hours + delta) % 24) + 24) % 24;
  } else if (segment === "minutes") {
    parts.minutes = (((parts.minutes + delta * step) % 60) + 60) % 60;
  } else {
    parts.seconds = (((parts.seconds + delta * step) % 60) + 60) % 60;
  }
  return formatTimeValue(parts, keepSeconds(value, segment, showSeconds));
}

export function setTimeSegment(
  value: string | null | undefined,
  segment: TimeSegment,
  amount: number,
  showSeconds?: boolean
): string {
  const parts = parseTimeValue(value);
  if (segment === "hours") {
    parts.hours = Math.max(0, Math.min(23, Math.trunc(amount)));
  } else if (segment === "minutes") {
    parts.minutes = Math.max(0, Math.min(59, Math.trunc(amount)));
  } else {
    parts.seconds = Math.max(0, Math.min(59, Math.trunc(amount)));
  }
  return formatTimeValue(parts, keepSeconds(value, segment, showSeconds));
}

export function toggleTimePeriod(value: string | null | undefined, showSeconds?: boolean): string {
  const parts = parseTimeValue(value);
  parts.hours = (parts.hours + 12) % 24;
  return formatTimeValue(parts, keepSeconds(value, "hours", showSeconds));
}
