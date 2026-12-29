// Reactive hosting window size, pushed by the native window via the bridge.
import {
  windowSize as bridgeWindowSize,
  subscribeWindowSize as bridgeSubscribeWindowSize,
} from "__mygo_bridge";
import { reportError } from "./errors";
import { SignalImpl, type Signal } from "./reactive";
import { registerCallback } from "./bridge-ops";

export interface WindowSize {
  width: number;
  height: number;
}

const DEFAULT_WINDOW_SIZE: WindowSize = { width: 920, height: 700 };
let windowSizeSignal: SignalImpl<WindowSize> | null = null;

function parseHostWindowSize(raw: unknown): { width: number; height: number; ready: boolean } | null {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object") return null;
    return {
      width: Number(v.width) || 0,
      height: Number(v.height) || 0,
      ready: Boolean(v.ready),
    };
  } catch (_) {
    return null;
  }
}

/**
 * Reactive size of the hosting MyGo window content in DIPs (ui.Context.Size).
 * The runtime pushes resize events from the native window; no polling or
 * frame loop runs in JS. Before the window is bound it reports the default
 * 920x700 desktop size, then updates on the first rendered frame.
 */
export function windowSize(): Signal<WindowSize> {
  if (windowSizeSignal) return windowSizeSignal;
  const sig = new SignalImpl<WindowSize>({ ...DEFAULT_WINDOW_SIZE });
  windowSizeSignal = sig;
  try {
    const initial = parseHostWindowSize(bridgeWindowSize());
    if (initial && initial.ready && initial.width > 0 && initial.height > 0) {
      sig.value = { width: initial.width, height: initial.height };
    }
  } catch (err) {
    reportError(err);
  }
  const cbId = registerCallback((payload: any) => {
    if (!payload || typeof payload !== "object") return;
    const width = Number(payload.width);
    const height = Number(payload.height);
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
      sig.set({ width, height });
    }
  });
  try {
    bridgeSubscribeWindowSize(cbId);
  } catch (err) {
    reportError(err);
  }
  return sig;
}
