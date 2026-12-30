// Generic host actions: clipboard, URL opening, native file picker, OS file
// drop and reactive window preferences/zoom/active state. Capabilities are
// opt-in per host (EngineOptions.EnableHostActions); when disabled every
// capability is false and async actions reject with a clear error.
import {
  hostCapabilities as bridgeHostCapabilities,
  hostWindowState as bridgeHostWindowState,
  hostSubscribeWindowState as bridgeHostSubscribeWindowState,
  hostSubscribeFileDrop as bridgeHostSubscribeFileDrop,
  hostUnsubscribeFileDrop as bridgeHostUnsubscribeFileDrop,
  hostClipboardWriteText as bridgeClipboardWriteText,
  hostClipboardReadText as bridgeClipboardReadText,
  hostOpenURL as bridgeOpenURL,
  hostPickFiles as bridgePickFiles,
  hostWindowStateQuery as bridgeHostWindowStateQuery,
  hostSetWindowZoom as bridgeHostSetWindowZoom,
} from "__mygo_bridge";
import { registerCallback, unregisterCallback } from "./bridge-ops";
import { reportError } from "./errors";
import { SignalImpl, type Signal } from "./reactive";

export type HostPointerAccuracy = "fine" | "coarse" | "none";

export interface HostCapabilities {
  readonly available: boolean;
  readonly clipboard: boolean;
  readonly openURL: boolean;
  readonly pickFiles: boolean;
  readonly fileDrop: boolean;
  readonly window: boolean;
}

export interface HostWindowPreferences {
  readonly reduceMotion: boolean;
  readonly reduceTransparency: boolean;
  readonly highContrast: boolean;
  readonly alwaysShowScrollbars: boolean;
  /** Desktop accent color as #rrggbb/#rrggbbaa, or "" when unset. */
  readonly accent: string;
  readonly textScale: number;
  readonly pointer: HostPointerAccuracy;
  readonly anyPointer: HostPointerAccuracy;
  readonly noHover: boolean;
  readonly noAnyHover: boolean;
}

export interface HostFileFilter {
  name?: string;
  extensions?: string[];
  mimeTypes?: string[];
}

export interface HostPickFilesOptions {
  title?: string;
  defaultPath?: string;
  buttonLabel?: string;
  message?: string;
  directory?: boolean;
  multiple?: boolean;
  filters?: HostFileFilter[];
  showHiddenFiles?: boolean;
  createDirectories?: boolean;
  treatPackagesAsDirectories?: boolean;
}

export interface HostFileDropEvent {
  readonly paths: string[];
}

export interface HostClipboardAPI {
  writeText(text: string): Promise<void>;
  readText(): Promise<string>;
}

export interface HostWindowAPI {
  /** Reactive desktop preferences; updates when the system settings change. */
  preferences(): Signal<HostWindowPreferences>;
  /** Reactive whether the window is drawn/behaves active. */
  active(): Signal<boolean>;
  /** Reactive content zoom factor (1 = 100%). */
  zoom(): Signal<number>;
  /** Reactive whether the window shows a material behind transparent areas. */
  vibrancy(): Signal<boolean>;
  /** Reactive whether the window is hidden/occluded. */
  hidden(): Signal<boolean>;
  getPreferences(): Promise<HostWindowPreferences>;
  isActive(): Promise<boolean>;
  getZoom(): Promise<number>;
  /** Set content zoom (clamped by the host to 0.25..5) and resolve its value. */
  setZoom(zoom: number): Promise<number>;
}

export interface HostAPI {
  /** Which generic host actions the embedding host enabled. */
  capabilities(): HostCapabilities;
  readonly clipboard: HostClipboardAPI;
  /** Open an http/https/mailto/tel URL with the system handler. */
  openURL(url: string): Promise<void>;
  /** Open the native file/directory picker; resolves [] when canceled. */
  pickFiles(options?: HostPickFilesOptions): Promise<string[]>;
  /** Subscribe to OS file drops on the window content; returns unsubscribe. */
  onFileDrop(callback: (event: HostFileDropEvent) => void): () => void;
  readonly window: HostWindowAPI;
}

const DEFAULT_PREFERENCES: HostWindowPreferences = {
  reduceMotion: false,
  reduceTransparency: false,
  highContrast: false,
  alwaysShowScrollbars: false,
  accent: "",
  textScale: 1,
  pointer: "fine",
  anyPointer: "fine",
  noHover: false,
  noAnyHover: false,
};

const DEFAULT_CAPABILITIES: HostCapabilities = {
  available: false,
  clipboard: false,
  openURL: false,
  pickFiles: false,
  fileDrop: false,
  window: false,
};

function finiteNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asPointer(value: unknown): HostPointerAccuracy {
  return value === "coarse" || value === "none" ? value : "fine";
}

function normalizePreferences(raw: any): HostWindowPreferences {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFERENCES };
  const textScale = finiteNumber(raw.textScale, 1);
  return {
    reduceMotion: Boolean(raw.reduceMotion),
    reduceTransparency: Boolean(raw.reduceTransparency),
    highContrast: Boolean(raw.highContrast),
    alwaysShowScrollbars: Boolean(raw.alwaysShowScrollbars),
    accent: typeof raw.accent === "string" ? raw.accent : "",
    textScale: textScale > 0 ? textScale : 1,
    pointer: asPointer(raw.pointer),
    anyPointer: asPointer(raw.anyPointer),
    noHover: Boolean(raw.noHover),
    noAnyHover: Boolean(raw.noAnyHover),
  };
}

function samePreferences(a: HostWindowPreferences, b: HostWindowPreferences): boolean {
  return (
    a.reduceMotion === b.reduceMotion &&
    a.reduceTransparency === b.reduceTransparency &&
    a.highContrast === b.highContrast &&
    a.alwaysShowScrollbars === b.alwaysShowScrollbars &&
    a.accent === b.accent &&
    a.textScale === b.textScale &&
    a.pointer === b.pointer &&
    a.anyPointer === b.anyPointer &&
    a.noHover === b.noHover &&
    a.noAnyHover === b.noAnyHover
  );
}

function parseJSON(raw: unknown): any {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function parseCapabilities(raw: unknown): HostCapabilities {
  const v = typeof raw === "string" ? parseJSON(raw) : raw;
  if (!v || typeof v !== "object") return { ...DEFAULT_CAPABILITIES };
  return {
    available: Boolean(v.available),
    clipboard: Boolean(v.clipboard),
    openURL: Boolean(v.openURL),
    pickFiles: Boolean(v.pickFiles),
    fileDrop: Boolean(v.fileDrop),
    window: Boolean(v.window),
  };
}

interface WindowSignals {
  preferences: SignalImpl<HostWindowPreferences>;
  active: SignalImpl<boolean>;
  zoom: SignalImpl<number>;
  vibrancy: SignalImpl<boolean>;
  hidden: SignalImpl<boolean>;
}

let windowSignals: WindowSignals | null = null;

function applyWindowState(signals: WindowSignals, raw: any): void {
  if (!raw || typeof raw !== "object") return;
  const prefs = normalizePreferences(raw.preferences);
  if (!samePreferences(signals.preferences.peek(), prefs)) signals.preferences.set(prefs);
  signals.active.set(Boolean(raw.active));
  const zoom = finiteNumber(raw.zoom, 1);
  signals.zoom.set(zoom > 0 ? zoom : 1);
  signals.vibrancy.set(Boolean(raw.vibrancy));
  signals.hidden.set(Boolean(raw.hidden));
}

function ensureWindowSignals(): WindowSignals {
  if (windowSignals) return windowSignals;
  const signals: WindowSignals = {
    preferences: new SignalImpl<HostWindowPreferences>({ ...DEFAULT_PREFERENCES }),
    active: new SignalImpl<boolean>(true),
    zoom: new SignalImpl<number>(1),
    vibrancy: new SignalImpl<boolean>(false),
    hidden: new SignalImpl<boolean>(false),
  };
  windowSignals = signals;
  try {
    const initial = parseJSON(bridgeHostWindowState());
    if (initial && initial.ready === true) applyWindowState(signals, initial);
  } catch (err) {
    reportError(err);
  }
  const cbId = registerCallback((payload: any) => {
    if (!payload || typeof payload !== "object" || payload.ready !== true) return;
    applyWindowState(signals, payload);
  });
  try {
    bridgeHostSubscribeWindowState(cbId);
    // Re-read after subscribing to close the initial query/subscribe race.
    const latest = parseJSON(bridgeHostWindowState());
    if (latest && latest.ready === true) applyWindowState(signals, latest);
  } catch (err) {
    reportError(err);
  }
  return signals;
}

function callAsync<T>(fn: () => any): Promise<T> {
  try {
    const result = fn();
    if (result && typeof result.then === "function") return result as Promise<T>;
    return Promise.resolve(result as T);
  } catch (err) {
    return Promise.reject(err);
  }
}

export function hostCapabilities(): HostCapabilities {
  try {
    return parseCapabilities(bridgeHostCapabilities());
  } catch (err) {
    reportError(err);
    return { ...DEFAULT_CAPABILITIES };
  }
}

export function clipboardWriteText(text: string): Promise<void> {
  if (typeof text !== "string") {
    return Promise.reject(new Error("host.clipboard.writeText: text must be a string"));
  }
  return callAsync<void>(() => bridgeClipboardWriteText(text)).then(() => undefined);
}

export function clipboardReadText(): Promise<string> {
  return callAsync<string>(() => bridgeClipboardReadText()).then((text) =>
    typeof text === "string" ? text : String(text ?? "")
  );
}

export function openURL(url: string): Promise<void> {
  if (typeof url !== "string") {
    return Promise.reject(new Error("host.openURL: url must be a string"));
  }
  return callAsync<void>(() => bridgeOpenURL(url)).then(() => undefined);
}

export function pickFiles(options?: HostPickFilesOptions): Promise<string[]> {
  let json = "{}";
  try {
    json = JSON.stringify(options === undefined || options === null ? {} : options);
  } catch (err) {
    return Promise.reject(err);
  }
  return callAsync<string>(() => bridgePickFiles(json)).then((raw) => {
    const parsed = parseJSON(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("host.pickFiles: host returned an invalid result");
    }
    return parsed.map((p) => String(p));
  });
}

export function onFileDrop(callback: (event: HostFileDropEvent) => void): () => void {
  if (typeof callback !== "function") return () => {};
  if (!hostCapabilities().fileDrop) return () => {};
  const cbId = registerCallback((payload: any) => {
    if (!payload || typeof payload !== "object") return;
    const rawPaths = Array.isArray(payload.paths) ? payload.paths : [];
    const paths: string[] = [];
    for (const p of rawPaths) {
      if (typeof p === "string" && p !== "") paths.push(p);
    }
    if (paths.length === 0) return;
    callback({ paths });
  });
  try {
    bridgeHostSubscribeFileDrop(cbId);
  } catch (err) {
    unregisterCallback(cbId);
    reportError(err);
    return () => {};
  }
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    unregisterCallback(cbId);
    try {
      bridgeHostUnsubscribeFileDrop(cbId);
    } catch (err) {
      reportError(err);
    }
  };
}

async function queryWindowState(): Promise<any> {
  const raw = await callAsync<string>(() => bridgeHostWindowStateQuery());
  const parsed = parseJSON(raw);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("host.window: host returned an invalid state");
  }
  return parsed;
}

export function windowPreferences(): Signal<HostWindowPreferences> {
  return ensureWindowSignals().preferences;
}

export function windowActive(): Signal<boolean> {
  return ensureWindowSignals().active;
}

export function windowZoom(): Signal<number> {
  return ensureWindowSignals().zoom;
}

export function windowVibrancy(): Signal<boolean> {
  return ensureWindowSignals().vibrancy;
}

export function windowHidden(): Signal<boolean> {
  return ensureWindowSignals().hidden;
}

export function getWindowPreferences(): Promise<HostWindowPreferences> {
  return queryWindowState().then((state) => {
    const signals = ensureWindowSignals();
    if (state.ready === true) applyWindowState(signals, state);
    return normalizePreferences(state.preferences);
  });
}

export function windowIsActive(): Promise<boolean> {
  return queryWindowState().then((state) => {
    const signals = ensureWindowSignals();
    if (state.ready === true) applyWindowState(signals, state);
    return Boolean(state.active);
  });
}

export function getWindowZoom(): Promise<number> {
  return queryWindowState().then((state) => {
    const signals = ensureWindowSignals();
    if (state.ready === true) applyWindowState(signals, state);
    const zoom = finiteNumber(state.zoom, 1);
    return zoom > 0 ? zoom : 1;
  });
}

export function setWindowZoom(zoom: number): Promise<number> {
  if (typeof zoom !== "number" || !Number.isFinite(zoom) || zoom <= 0) {
    return Promise.reject(new Error("host.window.setZoom: zoom must be a finite positive number"));
  }
  return callAsync<number>(() => bridgeHostSetWindowZoom(zoom)).then((value) => {
    const next = finiteNumber(value, zoom);
    const resolved = next > 0 ? next : 1;
    ensureWindowSignals().zoom.set(resolved);
    return resolved;
  });
}

export const host: HostAPI = {
  capabilities: hostCapabilities,
  clipboard: {
    writeText: clipboardWriteText,
    readText: clipboardReadText,
  },
  openURL,
  pickFiles,
  onFileDrop,
  window: {
    preferences: windowPreferences,
    active: windowActive,
    zoom: windowZoom,
    vibrancy: windowVibrancy,
    hidden: windowHidden,
    getPreferences: getWindowPreferences,
    isActive: windowIsActive,
    getZoom: getWindowZoom,
    setZoom: setWindowZoom,
  },
};
