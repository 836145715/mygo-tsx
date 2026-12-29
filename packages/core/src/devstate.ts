// Dev state snapshot/injection is an explicit, coarse-grained development
// escape hatch for Reload. It is not module-level HMR: only state a component
// declares here is exported before Reload and offered to the rebuilt Session.
import { reportError } from "./errors";

export interface DevStateProvider {
  snapshot?: () => unknown;
  restore?: (state: any) => void;
}

let devStateProvider: DevStateProvider | null = null;
let pendingDevState: any = undefined;
let hasPendingDevState = false;

/**
 * Declares explicit developer state that may survive a development Reload
 * (coarse-grained snapshot/injection). Call inside app/component setup so the
 * provider sees any pending snapshot injected before mount. Not a general
 * signal store and not a substitute for host-owned state.
 */
export function defineDevState(provider: DevStateProvider | null): void {
  if (!provider) {
    devStateProvider = null;
    hasPendingDevState = false;
    pendingDevState = undefined;
    return;
  }
  devStateProvider = provider;
  if (hasPendingDevState) {
    const state = pendingDevState;
    hasPendingDevState = false;
    pendingDevState = undefined;
    if (typeof provider.restore === "function") {
      try {
        provider.restore(state);
      } catch (err) {
        reportError(err);
      }
    }
  }
}

/** @internal Called by the runtime to export the declared JS state snapshot. */
export function __mygo_export_dev_state(): any {
  const provider = devStateProvider;
  if (!provider || typeof provider.snapshot !== "function") return undefined;
  return provider.snapshot();
}

/** @internal Called by the runtime with a snapshot before mount or on restore. */
export function __mygo_restore_dev_state(state: any): void {
  if (state === undefined) return;
  const provider = devStateProvider;
  if (provider) {
    if (typeof provider.restore === "function") {
      try {
        provider.restore(state);
      } catch (err) {
        reportError(err);
      }
    }
    return;
  }
  pendingDevState = state;
  hasPendingDevState = true;
}
