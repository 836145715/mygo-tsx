// JS side of the __mygo_bridge protocol: buffered op queue, flush and callback
// table shared by window-size subscriptions, events and public entry hooks.
import { batchCommit as bridgeBatchCommit } from "__mygo_bridge";
import { reportError } from "./errors";

let opsPending = false;
// All protocol operations are buffered and sent as one JSON batch at flush
// time. Node handles come from a per-runtime monotonic counter; the Go session
// validates uniqueness and bounds when it applies the batch.
let bufferedOps: any[] | null = null;
let nextNodeId = 1;

export function hasPendingOps(): boolean {
  return opsPending;
}

function markOps(): void {
  opsPending = true;
}

export function queueOp(op: any): void {
  markOps();
  if (bufferedOps === null) bufferedOps = [];
  bufferedOps.push(op);
}

export function opCreateNode(type: string, props: any, dynamic?: string[]): any {
  const id = nextNodeId++;
  const op: any = { op: "createNode", id, type, props: props === undefined ? {} : props };
  op.dynamic = dynamic || [];
  queueOp(op);
  return op;
}

export function opCreateText(initial: string, dynamic?: string[]): any {
  const id = nextNodeId++;
  const op: any = { op: "createText", id, text: initial };
  op.dynamic = dynamic || [];
  queueOp(op);
  return op;
}

export function opSetProp(id: number, key: string, value: any, rev?: number): void {
  queueOp({ op: "setProp", id, key, value, rev: rev === undefined || rev === null ? 0 : rev });
}

export function opInsertChild(parent: number, child: number, anchor?: number): void {
  queueOp({ op: "insertChild", parent, child, anchor: anchor === undefined ? 0 : anchor });
}

export function opRemoveChild(parent: number, child: number): void {
  queueOp({ op: "removeChild", parent, child });
}

export function opRemoveEvent(id: number, event: string, cbId: number): void {
  queueOp({ op: "removeEvent", id, event, cbId });
}

export function opAddEvent(id: number, event: string, cbId: number): void {
  queueOp({ op: "addEvent", id, event, cbId });
}

export interface OpsCheckpoint {
  /** Buffered op length at checkpoint (-1 when no buffer existed). */
  length: number;
  pending: boolean;
}

/** Capture the current buffered-op position so a failed reconcile can drop its ops. */
export function checkpointOps(): OpsCheckpoint {
  return {
    length: bufferedOps === null ? -1 : bufferedOps.length,
    pending: opsPending,
  };
}

/** Drop ops queued since checkpoint (used to avoid orphan nodes on failure). */
export function dropOpsSince(checkpoint: OpsCheckpoint | null): void {
  if (!checkpoint) return;
  if (checkpoint.length < 0) {
    bufferedOps = null;
    opsPending = checkpoint.pending;
    return;
  }
  if (bufferedOps === null) bufferedOps = [];
  if (bufferedOps.length > checkpoint.length) bufferedOps.length = checkpoint.length;
  opsPending = checkpoint.pending;
  if (checkpoint.length === 0 && !checkpoint.pending) bufferedOps = null;
}

export function flushOps(): void {
  if (!opsPending) return;
  opsPending = false;
  const ops = bufferedOps;
  bufferedOps = null;
  try {
    if (ops !== null && ops.length > 0) {
      bridgeBatchCommit(ops);
    } else {
      bridgeBatchCommit();
    }
  } catch (err) {
    reportError(err);
  }
}

// Event and window-size callbacks are addressed by id from the Go session.
let nextCallbackId = 1;
const callbacks = new Map<number, (payload: any) => void>();

export function registerCallback(fn: (payload: any) => void): number {
  const cbId = nextCallbackId++;
  callbacks.set(cbId, fn);
  return cbId;
}

export function unregisterCallback(cbId: number): void {
  callbacks.delete(cbId);
}

export function hasCallback(cbId: number): boolean {
  return callbacks.has(cbId);
}

export function getCallback(cbId: number): ((payload: any) => void) | undefined {
  return callbacks.get(cbId);
}
