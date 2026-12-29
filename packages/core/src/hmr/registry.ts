// Phase 5 HMR component identity and mounted-instance registry. The HMR kernel
// (hmr/kernel.ts) creates stable component proxies tagged with
// __mygoHmrProxy; the descriptor runtime in host/mount.ts tracks each mounted
// proxy instance so a hot update can rerender only instances whose proxy
// signature changed.
import type { CompositeEntry } from "../host/entries";
import type { Owner } from "../reactive";

export interface HmrProxy {
  (...args: any[]): any;
  __mygoHmrProxy: true;
  __mygoHmrId: string;
  __mygoHmrTarget: any;
  __mygoHmrSignature: string;
  __mygoHmrRenders: number;
  __mygoHmrOwner?: any;
}

export function isHmrProxy(value: any): value is HmrProxy {
  return typeof value === "function" && value.__mygoHmrProxy === true;
}

export function createHmrProxy(id: string, owner?: any): HmrProxy {
  const proxy = function (this: any, ...args: any[]) {
    proxy.__mygoHmrRenders = (proxy.__mygoHmrRenders || 0) + 1;
    return proxy.__mygoHmrTarget.apply(this, args);
  } as HmrProxy;
  proxy.__mygoHmrProxy = true;
  proxy.__mygoHmrId = id;
  proxy.__mygoHmrTarget = null;
  proxy.__mygoHmrSignature = "";
  proxy.__mygoHmrRenders = 0;
  proxy.__mygoHmrOwner = owner;
  return proxy;
}

export function functionText(target: any): string {
  try {
    return Function.prototype.toString.call(target);
  } catch (_) {
    return String(target);
  }
}

export interface HmrInstance {
  entry: CompositeEntry;
  proxy: HmrProxy;
  props: Record<string, any>;
  signature: string;
  renderOwner: Owner | null;
  renders: number;
  failed: boolean;
  /** Provider scope captured at mount so rerenders resolve useStore(). */
  scope: any;
}

const instances = new Set<HmrInstance>();

export function registerHmrInstance(inst: HmrInstance): void {
  instances.add(inst);
}

export function unregisterHmrInstance(inst: HmrInstance): void {
  instances.delete(inst);
}

export function hasHmrInstance(inst: HmrInstance): boolean {
  return instances.has(inst);
}

export function hmrInstanceSnapshot(): HmrInstance[] {
  return Array.from(instances);
}

export function hmrInstanceCount(): number {
  return instances.size;
}

export function hmrFailedInstanceCount(owner?: any): number {
  let count = 0;
  for (const inst of instances) {
    if (owner !== undefined && inst.proxy.__mygoHmrOwner !== owner) continue;
    if (inst.failed) count++;
  }
  return count;
}
