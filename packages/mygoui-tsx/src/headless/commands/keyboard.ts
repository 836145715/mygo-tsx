// Small keyboard helpers for consumable G25 key handlers in command/menu
// components.

import type { EventPayload } from "@mygo-tsx/core";

export function consumeKey(event: EventPayload): true {
  if (typeof event.preventDefault === "function") event.preventDefault();
  else if (typeof event.consume === "function") event.consume();
  return true;
}

export type NavKey = "down" | "up" | "home" | "end";

export function isNavKey(key: string): key is NavKey {
  return key === "down" || key === "up" || key === "home" || key === "end";
}

export function nextNavIndex(key: NavKey, current: number, count: number): number {
  if (count <= 0) return -1;
  if (key === "home") return 0;
  if (key === "end") return count - 1;
  const cur = current < 0 || current >= count ? -1 : current;
  if (key === "down") return cur < 0 ? 0 : (cur + 1) % count;
  return cur < 0 ? count - 1 : (cur - 1 + count) % count;
}
