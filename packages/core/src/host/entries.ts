// Host tree entries: host nodes (with mirrored props and synced children),
// composite/show/for entries and the shared child reconciliation helper.
import { Owner, rootOwner } from "../reactive";
import {
  opCreateNode,
  opCreateText,
  opInsertChild,
  opRemoveChild,
  opSetProp,
} from "../bridge-ops";

export interface Entry {
  disposed: boolean;
  collectNodes(out: number[]): void;
  disposeTree(): void;
}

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
    super.dispose();
  }

  disposeTree(): void {
    this.dispose();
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
}

export class ForEntry extends Owner implements Entry {
  parentHost: HostNode;
  rows: ForRow[] = [];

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
      row.owner.dispose();
    }
    this.dispose();
  }
}
