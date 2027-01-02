import assert from "node:assert/strict";
import {
  afterNextFrame,
  signal,
  Show,
  Text,
  __flushForTests,
  __mountComponent,
  __dispatchEvent,
} from "../src/index.ts";
import {
  __resetBridge,
  afterFrameSubscriptions,
  afterFrameUnsubscribes,
  errors,
} from "./bridge-stub.mjs";

export function runAfterFrameCoreTests() {
  // One-shot registration and auto-unsubscribe after the callback fires.
  __resetBridge();
  let calls = 0;
  const off = afterNextFrame(() => {
    calls++;
  });
  assert.equal(afterFrameSubscriptions.length, 1);
  const cbId = afterFrameSubscriptions[0];
  assert.equal(typeof cbId, "number");
  __dispatchEvent(cbId, "{}");
  assert.equal(calls, 1);
  __dispatchEvent(cbId, "{}");
  assert.equal(calls, 1, "callback must be one-shot");
  assert.equal(afterFrameUnsubscribes.length, 0, "fired callback is auto-unsubscribed by the host");
  off();
  off();
  assert.equal(afterFrameUnsubscribes.length, 0, "cancel after fire is a no-op");

  // Cancel before the frame unsubscribes and suppresses the callback.
  let cancelled = 0;
  const offCancel = afterNextFrame(() => {
    cancelled++;
  });
  const cancelId = afterFrameSubscriptions[1];
  offCancel();
  offCancel();
  assert.deepEqual(afterFrameUnsubscribes, [cancelId]);
  __dispatchEvent(cancelId, "{}");
  assert.equal(cancelled, 0);
  assert.equal(afterFrameSubscriptions.length, 2);

  // Multiple subscriptions are independent and dispatch in registration order.
  const order = [];
  const offA = afterNextFrame(() => order.push("a"));
  const offB = afterNextFrame(() => order.push("b"));
  const ids = afterFrameSubscriptions.slice(-2);
  __dispatchEvent(ids[0], "{}");
  __dispatchEvent(ids[1], "{}");
  assert.deepEqual(order, ["a", "b"]);
  offA();
  offB();

  // Invalid callbacks are safe no-ops without touching the bridge.
  const before = afterFrameSubscriptions.length;
  const offInvalid = afterNextFrame(null);
  assert.equal(typeof offInvalid, "function");
  offInvalid();
  assert.equal(afterFrameSubscriptions.length, before);

  // Callback errors are reported and do not escape.
  __resetBridge();
  afterNextFrame(() => {
    throw new Error("after-frame-boom");
  });
  const errCb = afterFrameSubscriptions[0];
  __dispatchEvent(errCb, "{}");
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /after-frame-boom/);

  // Component/owner disposal cancels a pending callback (unsubscribe bridge).
  __resetBridge();
  const show = signal(true);
  let ownerCalls = 0;
  function Child() {
    afterNextFrame(() => {
      ownerCalls++;
    });
    return Text({ children: "child" });
  }
  function App() {
    return Show({
      when: () => show.get(),
      fallback: Text({ children: "hidden" }),
      children: { kind: "component", component: Child, props: {} },
    });
  }
  __mountComponent(App);
  assert.equal(afterFrameSubscriptions.length, 1);
  const ownerCb = afterFrameSubscriptions[0];
  show.set(false);
  __flushForTests();
  assert.deepEqual(afterFrameUnsubscribes, [ownerCb]);
  __dispatchEvent(ownerCb, "{}");
  assert.equal(ownerCalls, 0);
}
