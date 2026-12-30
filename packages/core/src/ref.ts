// Imperative node handles and refs.
//
// A `ref` prop on any host element (Box, Input, Button, Select, ...) receives a
// NodeHandle once the node mounts and `null` when it unmounts. Handle methods
// schedule the native MyGo action (focus / SetChanged) on the UI thread through
// the __mygo_bridge host functions; they are safe to call from event handlers.
import {
  focusNode as bridgeFocusNode,
  setChangedNode as bridgeSetChangedNode,
} from "__mygo_bridge";
import { reportError } from "./errors";

export interface FocusOptions {
  /** Leave surrounding scroll containers where they are (MyGo FocusOptions.PreventScroll). */
  preventScroll?: boolean;
  /** Show the focus ring as keyboard focus does, even after a pointer. */
  focusVisible?: boolean;
  /** Focus without a ring, FocusVisible style or tooltip. */
  noRing?: boolean;
}

export interface NodeHandle {
  /** Session-scoped node handle of the host element. */
  readonly id: number;
  /** Give this element keyboard focus (native ui.Element.Focus). */
  focus(options?: FocusOptions): void;
  /** Run the element's native change handler (native ui.Element.SetChanged). */
  setChanged(): void;
}

export interface RefObject<T = NodeHandle> {
  current: T | null;
}

export type RefCallback<T = NodeHandle> = (handle: T | null) => void;

export type Ref<T = NodeHandle> = RefObject<T> | RefCallback<T>;

/** Create a mutable ref object to attach with `<Input ref={inputRef} />`. */
export function createRef<T = NodeHandle>(): RefObject<T> {
  return { current: null };
}

/** Shorthand alias for createRef(). */
export function ref<T = NodeHandle>(): RefObject<T> {
  return { current: null };
}

class NodeHandleImpl implements NodeHandle {
  readonly id: number;

  constructor(id: number) {
    this.id = id;
  }

  focus(options?: FocusOptions): void {
    try {
      bridgeFocusNode(this.id, options);
    } catch (err) {
      reportError(err);
    }
  }

  setChanged(): void {
    try {
      bridgeSetChangedNode(this.id);
    } catch (err) {
      reportError(err);
    }
  }
}

/** @internal Create the handle stored in a host node's ref. */
export function __mygo_node_handle(id: number): NodeHandle {
  return new NodeHandleImpl(id);
}
