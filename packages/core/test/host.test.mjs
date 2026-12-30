import assert from "node:assert/strict";
import * as core from "../src/index.ts";
import {
  __resetBridge,
  __setHostCapabilities,
  __setHostWindowState,
  __setHostClipboardText,
  __setHostPickFilesResult,
  __setHostZoomResult,
  hostWindowStateSubscriptions,
  hostFileDropSubscriptions,
  hostCalls,
} from "./bridge-stub.mjs";

const { host, __dispatchEvent } = core;

export function runHostCoreTests() {
  // Capabilities default to disabled and parse host JSON safely.
  __resetBridge();
  const disabled = host.capabilities();
  assert.deepEqual(disabled, {
    available: false,
    clipboard: false,
    openURL: false,
    pickFiles: false,
    fileDrop: false,
    window: false,
  });
  assert.equal(typeof host.onFileDrop(() => {}), "function");
  assert.equal(hostFileDropSubscriptions.length, 0, "disabled file drop does not subscribe");

  // Reactive window state: initial snapshot from a ready host, one
  // subscription, updates through __dispatchEvent and invalid payload ignored.
  __resetBridge();
  __setHostCapabilities({
    available: true,
    clipboard: true,
    openURL: true,
    pickFiles: true,
    fileDrop: true,
    window: true,
  });
  __setHostWindowState({
    ready: true,
    preferences: {
      reduceMotion: true,
      reduceTransparency: false,
      highContrast: true,
      alwaysShowScrollbars: true,
      accent: "#db2777",
      textScale: 1.25,
      pointer: "coarse",
      anyPointer: "fine",
      noHover: true,
      noAnyHover: false,
    },
    active: false,
    zoom: 1.5,
    vibrancy: true,
    hidden: true,
  });
  const caps = host.capabilities();
  assert.equal(caps.available, true);
  assert.equal(caps.fileDrop, true);
  const prefs = host.window.preferences();
  const active = host.window.active();
  const zoom = host.window.zoom();
  const vibrancy = host.window.vibrancy();
  const hidden = host.window.hidden();
  assert.equal(host.window.preferences(), prefs, "preferences signal is cached");
  assert.equal(hostWindowStateSubscriptions.length, 1);
  assert.equal(prefs.peek().reduceMotion, true);
  assert.equal(prefs.peek().accent, "#db2777");
  assert.equal(prefs.peek().textScale, 1.25);
  assert.equal(prefs.peek().pointer, "coarse");
  assert.equal(active.peek(), false);
  assert.equal(zoom.peek(), 1.5);
  assert.equal(vibrancy.peek(), true);
  assert.equal(hidden.peek(), true);

  let prefsRuns = 0;
  core.effect(() => {
    prefsRuns++;
    prefs.get();
  });
  assert.equal(prefsRuns, 1);
  const stateCb = hostWindowStateSubscriptions[0];
  const updated = {
    ready: true,
    preferences: {
      reduceMotion: false,
      reduceTransparency: true,
      highContrast: false,
      alwaysShowScrollbars: false,
      accent: "",
      textScale: 2,
      pointer: "none",
      anyPointer: "coarse",
      noHover: false,
      noAnyHover: true,
    },
    active: true,
    zoom: 2,
    vibrancy: false,
    hidden: false,
  };
  __dispatchEvent(stateCb, JSON.stringify(updated));
  core.__flushForTests();
  assert.equal(prefsRuns, 2);
  assert.equal(prefs.peek().reduceTransparency, true);
  assert.equal(prefs.peek().textScale, 2);
  assert.equal(prefs.peek().pointer, "none");
  assert.equal(active.peek(), true);
  assert.equal(zoom.peek(), 2);
  assert.equal(vibrancy.peek(), false);
  assert.equal(hidden.peek(), false);

  // Same preferences do not wake effects again.
  __dispatchEvent(stateCb, JSON.stringify(updated));
  core.__flushForTests();
  assert.equal(prefsRuns, 2);

  // Invalid / not-ready payloads are ignored.
  __dispatchEvent(stateCb, "not-json");
  __dispatchEvent(stateCb, JSON.stringify({ ready: false, active: false, zoom: 0.5 }));
  core.__flushForTests();
  assert.equal(active.peek(), true);
  assert.equal(zoom.peek(), 2);

  // File drop: subscribe, deliver paths, filter invalid entries, unsubscribe.
  const drops = [];
  const offDrop = host.onFileDrop((event) => drops.push(event.paths));
  assert.equal(hostFileDropSubscriptions.length, 1);
  const dropCb = hostFileDropSubscriptions[0];
  __dispatchEvent(dropCb, JSON.stringify({ paths: ["/a", "", 7, "/b"] }));
  assert.deepEqual(drops, [["/a", "/b"]]);
  __dispatchEvent(dropCb, JSON.stringify({ paths: [] }));
  assert.equal(drops.length, 1);
  offDrop();
  offDrop();
  assert.equal(hostFileDropSubscriptions.length, 0);
  __dispatchEvent(dropCb, JSON.stringify({ paths: ["/late"] }));
  assert.equal(drops.length, 1);

  // Async bridge calls dispatch with normalized arguments.
  __resetBridge();
  __setHostCapabilities({ available: true, clipboard: true, openURL: true, pickFiles: true, window: true });
  __setHostClipboardText("clip-text");
  __setHostPickFilesResult(["/picked/a.txt"]);
  __setHostZoomResult(2.5);
  let picked = null;
  let readResolved = null;
  let zoomResolved = null;
  const writeP = host.clipboard.writeText("hello");
  assert.equal(typeof writeP.then, "function");
  writeP.then(() => {}, () => {});
  const readP = host.clipboard.readText();
  assert.equal(typeof readP.then, "function");
  readP.then((v) => { readResolved = v; }, () => {});
  const openP = host.openURL("https://example.com/a?b=1");
  openP.then(() => {}, () => {});
  const pickP = host.pickFiles({ title: "Pick", multiple: true, filters: [{ name: "Text", extensions: ["txt"] }] });
  pickP.then((v) => { picked = v; }, () => {});
  const queryP = host.window.getPreferences();
  queryP.then(() => {}, () => {});
  const zoomP = host.window.setZoom(2.5);
  zoomP.then((v) => { zoomResolved = v; }, () => {});
  assert.deepEqual(
    hostCalls.map((c) => c.name),
    [
      "clipboardWriteText",
      "clipboardReadText",
      "openURL",
      "pickFiles",
      "windowStateQuery",
      "setWindowZoom",
    ]
  );
  assert.equal(hostCalls[0].text, "hello");
  assert.equal(hostCalls[2].url, "https://example.com/a?b=1");
  const pickArgs = JSON.parse(hostCalls[3].optionsJson);
  assert.equal(pickArgs.title, "Pick");
  assert.equal(pickArgs.multiple, true);
  assert.equal(pickArgs.filters[0].extensions[0], "txt");
  assert.equal(hostCalls[5].zoom, 2.5);
  assert.equal(readResolved, "clip-text");
  assert.deepEqual(picked, ["/picked/a.txt"]);
  assert.equal(zoomResolved, 2.5);
  assert.equal(zoom.peek(), 2.5);

  // Invalid core-side arguments reject instead of throwing synchronously.
  const badWrite = host.clipboard.writeText(123);
  const badOpen = host.openURL(null);
  const badZoom = host.window.setZoom(0);
  for (const p of [badWrite, badOpen, badZoom]) {
    assert.equal(typeof p.then, "function");
    p.then(() => {}, () => {});
  }
  assert.equal(hostCalls.length, 6, "invalid arguments do not reach the bridge");
}
