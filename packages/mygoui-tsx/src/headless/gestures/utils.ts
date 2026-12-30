// Pure helpers shared by gesture Headless components.
import type { EventPayload } from "@mygo-tsx/core";

export function clampValue(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

export function consumeGestureKey(event: EventPayload): true {
  if (typeof event.preventDefault === "function") event.preventDefault();
  else if (typeof event.consume === "function") event.consume();
  return true;
}

/** Pointer position in window coordinates with element-local fallback. */
export function pointerPoint(event: EventPayload): { x: number; y: number } {
  const wx = Number(event.windowX);
  const wy = Number(event.windowY);
  if (Number.isFinite(wx) && Number.isFinite(wy)) return { x: wx, y: wy };
  return { x: Number(event.x) || 0, y: Number(event.y) || 0 };
}

export function pointerKind(event: EventPayload): string {
  return String(event.kind || "");
}

export function isPrimaryPointer(event: EventPayload): boolean {
  if (event.button === undefined) return true;
  return Number(event.button) === 0;
}

export function asStringList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((v) => String(v)) : [];
}
