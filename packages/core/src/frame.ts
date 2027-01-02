// One-shot after-frame scheduling backed by the native MyGo ui.AfterFrame
// hook. JS never runs a frame loop: the callback fires once after the next
// presented frame, frame-synchronously like frameSync events, so signal
// updates and their committed ops apply before the following frame's motion
// tick and layout.
import {
  subscribeAfterFrame as bridgeSubscribeAfterFrame,
  unsubscribeAfterFrame as bridgeUnsubscribeAfterFrame,
} from "__mygo_bridge";
import { registerCallback, unregisterCallback } from "./bridge-ops";
import { reportError } from "./errors";
import { getCurrentOwner, type Owner } from "./reactive";

interface Disposable {
  dispose(): void;
}

/**
 * Schedule `fn` to run once after the next presented native frame
 * (MyGo `ui.AfterFrame`, after layout/present). The callback runs
 * frame-synchronously on the JS event loop; signal updates and their UI ops
 * commit before the following frame's motion tick and layout. Returns a cancel
 * function; scheduling inside a component/effect owner is also cancelled
 * automatically when that owner is disposed.
 */
export function afterNextFrame(fn: () => void): () => void {
  if (typeof fn !== "function") return () => {};
  let active = true;
  let cbId = 0;
  let owner: Owner | null = null;
  let cleanup: Disposable | null = null;
  const detachOwner = () => {
    if (owner && cleanup) owner.removeDisposable(cleanup);
    owner = null;
    cleanup = null;
  };
  const cancel = () => {
    if (!active) return;
    active = false;
    detachOwner();
    if (cbId !== 0) {
      unregisterCallback(cbId);
      try {
        bridgeUnsubscribeAfterFrame(cbId);
      } catch (err) {
        reportError(err);
      }
    }
  };
  cbId = registerCallback(() => {
    if (!active) return;
    active = false;
    detachOwner();
    unregisterCallback(cbId);
    try {
      fn();
    } catch (err) {
      reportError(err);
    }
  });
  try {
    bridgeSubscribeAfterFrame(cbId);
  } catch (err) {
    active = false;
    unregisterCallback(cbId);
    reportError(err);
    return () => {};
  }
  const current = getCurrentOwner();
  if (current) {
    owner = current;
    cleanup = { dispose: cancel };
    current.addDisposable(cleanup);
  }
  return cancel;
}
