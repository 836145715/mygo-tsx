// Host tree entries: host nodes (with mirrored props and synced children),
// composite/show/for/provider entries and the shared child reconciliation
// helper. Entries carry stable identity metadata (kind/key/component) so an
// HMR parent rerender can reuse unchanged child entries and node handles.
import { Owner, rootOwner } from "../reactive";
import {
  opCreateNode,
  opCreateText,
  opInsertChild,
  opRemoveChild,
  opSetProp,
  unregisterCallback,
} from "../bridge-ops";

export interface Entry {
  disposed: boolean;
  collectNodes(out: number[]): void;
  disposeTree(): void;
}

export type EntryKind =
  | "host"
  | "text"
  | "component"
  | "fragment"
  | "show"
  | "for"
  | "dynamic"
  | "provider"
  | "context";

export const CONTROLLED_KEYS = new Set(["value", "checked", "selected", "index", "open", "size"]);

export class HostNode extends Owner implements Entry {
  id: number;
  type: string;
  entries: Entry[] | null = null;
  synced: number[] | null = null;
  mirror: Record<string, any> | null = null;
  mirrorShared = false;
  // Highest native user-edit revision received in a change event payload.
  lastNativeSeq = 0;
  // Temporary reference to the queued create op so mount can append the
  // "children" dynamic marker once child descriptors are mounted.
  createOp: any = null;
  dynamicChildren = false;
  // Identity metadata used by HMR tree reconciliation.
  entryKind: "host" | "text" = "host";
  key: any = undefined;
  // Dynamic prop markers actually sent in the create op, and whether
  // "children" was included in the dynamic marker list.
  dynamicKeys: string[] = [];
  hasDynamicChildren = false;
  // Prop keys written by the current bindings (for reset on removal).
  boundKeys: string[] = [];
  // Stable per-event callback bindings reused across host prop rebinding so
  // callback IDs/handle counts do not grow on HMR rerenders.
  eventBindings: Record<string, any> | null = null;

  constructor(
    type: string,
    initialProps: Record<string, any>,
    createText: boolean,
    dynamic?: string[],
    parentOwner?: Owner
  ) {
    super(parentOwner || rootOwner);
    this.type = type;
    // Mirrors back initial props only for dynamic nodes (static nodes never
    // call setProp, so they avoid allocating/copying a mirror object).
    if (dynamic !== undefined && dynamic.length > 0) {
      // Share the initial props object until the first write; the queued
      // create op is serialized before any later setProp can mutate it.
      this.mirror = initialProps;
      this.mirrorShared = true;
    }
    const op = createText
      ? opCreateText(String(initialProps.text ?? ""), dynamic)
      : opCreateNode(type, initialProps, dynamic);
    this.id = op.id;
    this.createOp = op;
  }

  sealCreate(): void {
    const op = this.createOp;
    if (op && this.dynamicChildren) {
      if (op.dynamic) {
        if (!op.dynamic.includes("children")) op.dynamic.push("children");
      } else {
        op.dynamic = ["children"];
      }
    }
    if (op && Array.isArray(op.dynamic)) {
      this.dynamicKeys = op.dynamic.filter((k: string) => k !== "children");
      this.hasDynamicChildren = op.dynamic.includes("children");
    }
    this.createOp = null;
    this.dynamicChildren = false;
  }

  collectNodes(out: number[]): void {
    if (this.disposed) return;
    out.push(this.id);
  }

  dispose(): void {
    if (this.disposed) return;
    const entries = this.entries;
    this.entries = null;
    this.synced = null;
    if (entries) {
      for (const entry of entries) entry.disposeTree();
    }
    if (this.eventBindings !== null) {
      for (const key of Object.keys(this.eventBindings)) {
        const b = this.eventBindings[key];
        if (b && typeof b.cbId === "number") unregisterCallback(b.cbId);
      }
      this.eventBindings = null;
    }
    super.dispose();
  }

  disposeTree(): void {
    this.dispose();
  }

  // Tear down prop/style/event bindings while keeping the node identity and
  // child entries alive (used before rebinding a reused host node).
  disposeBindings(): void {
    this.disposeCleanups();
  }

  updateMirror(key: string, value: any): void {
    let mirror = this.mirror;
    if (mirror === null) {
      mirror = {};
      this.mirror = mirror;
      this.mirrorShared = false;
    } else if (this.mirrorShared) {
      mirror = { ...mirror };
      this.mirror = mirror;
      this.mirrorShared = false;
    }
    mirror[key] = value;
  }

  setProp(key: string, value: any, force = false, rev = 0): void {
    if (this.disposed) return;
    if (
      !force &&
      this.mirror !== null &&
      Object.prototype.hasOwnProperty.call(this.mirror, key) &&
      Object.is(this.mirror[key], value)
    ) {
      return;
    }
    this.updateMirror(key, value);
    opSetProp(this.id, key, value, rev > 0 ? rev : undefined);
  }

  syncChildren(): void {
    if (this.disposed) return;
    const desired: number[] = [];
    if (this.entries) {
      for (const entry of this.entries) {
        entry.collectNodes(desired);
      }
    }
    // Double-check uniqueness defensively (children lists are small).
    const unique: number[] = [];
    for (const id of desired) {
      if (!unique.includes(id)) {
        unique.push(id);
      }
    }
    syncNodeChildren(this.id, this.synced || [], unique);
    this.synced = unique;
  }
}

function syncNodeChildren(parentID: number, prev: number[], desired: number[]): void {
  const current = prev.slice();
  for (const id of prev) {
    if (desired.indexOf(id) < 0) {
      opRemoveChild(parentID, id);
      const idx = current.indexOf(id);
      if (idx >= 0) current.splice(idx, 1);
    }
  }
  for (let i = 0; i < desired.length; i++) {
    const target = desired[i];
    const idx = current.indexOf(target);
    if (idx === i) continue;
    if (idx >= 0) {
      const anchor = i < current.length ? current[i] : 0;
      opInsertChild(parentID, target, anchor || undefined);
      current.splice(idx, 1);
      current.splice(i, 0, target);
    } else {
      const anchor = i < current.length ? current[i] : 0;
      opInsertChild(parentID, target, anchor || undefined);
      current.splice(i, 0, target);
    }
  }
  for (const id of current) {
    if (desired.indexOf(id) < 0) {
      opRemoveChild(parentID, id);
    }
  }
}

export class CompositeEntry extends Owner implements Entry {
  parentHost: HostNode;
  children: Entry[] = [];
  entryKind: EntryKind = "fragment";
  key: any = undefined;
  // Plain component identity (for reconciliation under HMR trees).
  componentFn: any = null;
  componentProps: any = null;
  renderOwner: Owner | null = null;

  constructor(parentOwner: Owner, parentHost: HostNode) {
    super(parentOwner);
    this.parentHost = parentHost;
  }

  collectNodes(out: number[]): void {
    if (this.disposed) return;
    for (const entry of this.children) {
      entry.collectNodes(out);
    }
  }

  disposeTree(): void {
    if (this.disposed) return;
    const children = this.children;
    this.children = [];
    for (const entry of children) entry.disposeTree();
    this.dispose();
  }
}

export class ShowEntry extends Owner implements Entry {
  parentHost: HostNode;
  branch: Entry[] = [];
  entryKind: EntryKind = "show";
  key: any = undefined;
  when: any = undefined;
  childrenDesc: any = undefined;
  fallbackDesc: any = undefined;
  providerScope: any = null;
  effect: { dispose(): void } | null = null;
  lastOn = false;
  hasBranch = false;
  reconcileCapable = false;

  constructor(parentOwner: Owner, parentHost: HostNode) {
    super(parentOwner);
    this.parentHost = parentHost;
  }

  collectNodes(out: number[]): void {
    if (this.disposed) return;
    for (const entry of this.branch) entry.collectNodes(out);
  }

  disposeTree(): void {
    if (this.disposed) return;
    const branch = this.branch;
    this.branch = [];
    for (const entry of branch) entry.disposeTree();
    this.dispose();
  }
}

export interface ForRow {
  key: any;
  item: any;
  owner: Owner;
  entries: Entry[];
  // Separate owner for the row render function's own effects/cleanups so row
  // content can be reconciled in place (HMR trees).
  renderOwner?: Owner | null;
}

export class ForEntry extends Owner implements Entry {
  parentHost: HostNode;
  rows: ForRow[] = [];
  entryKind: EntryKind = "for";
  key: any = undefined;
  each: any = undefined;
  keyFn: any = undefined;
  render: any = undefined;
  providerScope: any = null;
  effect: { dispose(): void } | null = null;
  reconcileCapable = false;

  constructor(parentOwner: Owner, parentHost: HostNode) {
    super(parentOwner);
    this.parentHost = parentHost;
  }

  collectNodes(out: number[]): void {
    if (this.disposed) return;
    for (const row of this.rows) {
      for (const entry of row.entries) entry.collectNodes(out);
    }
  }

  disposeTree(): void {
    if (this.disposed) return;
    const rows = this.rows;
    this.rows = [];
    for (const row of rows) {
      for (const entry of row.entries) entry.disposeTree();
      if (row.renderOwner && row.renderOwner !== row.owner) row.renderOwner.dispose();
      row.owner.dispose();
    }
    this.dispose();
  }
}

export class ProviderEntry extends CompositeEntry {
  stores: any = null;
  scope: any = null;

  constructor(parentOwner: Owner, parentHost: HostNode) {
    super(parentOwner, parentHost);
    this.entryKind = "provider";
  }
}

export class ContextEntry extends CompositeEntry {
  context: any = null;
  value: any = undefined;
  valueDesc: any = undefined;
  childrenDesc: any = undefined;
  hasMounted = false;
  reconcileCapable = false;
  effect: { dispose(): void } | null = null;

  constructor(parentOwner: Owner, parentHost: HostNode) {
    super(parentOwner, parentHost);
    this.entryKind = "context";
  }
}
