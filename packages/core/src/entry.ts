// Public entry hooks called by the CLI/wrapper or Go runtime.
import { reportError } from "./errors";
import {
  Owner,
  rootOwner,
  getCurrentOwner,
  setCurrentOwner,
  flushDirtyEffectsForTests,
} from "./reactive";
import { flushOps, getCallback } from "./bridge-ops";
import { flushPostMount } from "./host/props";
import { HostNode, type Entry } from "./host/entries";
import { mountDescriptor } from "./host/mount";

export function __mountComponent(app: any, props?: any): number {
  let host: HostNode | null = null;
  // props may arrive from Go MountOptions.Props as a plain object.
  const mountProps = props && typeof props === "object" ? props : {};
  const topOwner = new Owner(rootOwner);
  const prevOwner = getCurrentOwner();
  setCurrentOwner(topOwner);
  try {
    host = new HostNode("Box", {}, false, undefined, topOwner);
    const desc = { kind: "component", component: app, props: mountProps };
    const entries: Entry[] = [];
    host.entries = entries;
    setCurrentOwner(host);
    const child = mountDescriptor(desc, host);
    if (child) entries.push(child);
    host.syncChildren();
    host.sealCreate();
    return host.id;
  } catch (err) {
    reportError(err);
    if (host) return host.id;
    return 0;
  } finally {
    setCurrentOwner(prevOwner);
    flushPostMount();
    flushOps();
  }
}

export function __dispatchEvent(cbId: any, payloadJson: any): any {
  let result: any;
  try {
    const fn = getCallback(Number(cbId));
    if (!fn) return undefined;
    let payload: any = null;
    try {
      payload = JSON.parse(String(payloadJson));
    } catch (_) {
      payload = {};
    }
    // Keydown callbacks return whether they consumed the key; other callbacks
    // return undefined and the Go side ignores the result.
    result = fn(payload);
  } catch (err) {
    reportError(err);
    return undefined;
  } finally {
    // Handlers can queue host ops after an event (for example a rejected
    // controlled writeback) without changing a JS signal, so do not rely on
    // the reactive microtask flush to deliver them.
    flushOps();
  }
  return result;
}

// Test helper: run pending reactive flush synchronously. Used only by core
// unit tests with a stub bridge.
export function __flushForTests(): void {
  flushDirtyEffectsForTests();
  flushOps();
}
