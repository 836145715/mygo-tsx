// Timer helpers for long-press and deferred UI state. The runtime eventloop
// installs setTimeout/clearTimeout; callers always clear handles on cleanup so
// no callback runs after the owning component unmounts.

export type TimerHandle = unknown;

/** Schedule fn after ms milliseconds; returns null when timers are absent. */
export function scheduleTimer(fn: () => void, ms: number): TimerHandle {
  if (typeof setTimeout !== "function") return null;
  const delay = Number.isFinite(ms) && ms > 0 ? ms : 0;
  const handle: any = setTimeout(fn, delay);
  // Node test runners expose unref(); never keep a headless test process alive
  // because a component mounted an ambient animation timer.
  if (handle && typeof handle.unref === "function") {
    try {
      handle.unref();
    } catch (_) {
      // ignore
    }
  }
  return handle;
}

/** Cancel a handle previously returned by scheduleTimer. */
export function cancelTimer(handle: TimerHandle): void {
  if (handle === null || handle === undefined) return;
  if (typeof clearTimeout === "function") clearTimeout(handle as any);
}
