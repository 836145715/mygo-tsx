// Phase 5 M3 style fast-refresh sites.
//
// HMR builds replace inline static style object literals with
// `__mygo_hmr_style("module#Component#styleN")`. The kernel registers style
// definitions from the style bundle (`__hmr.styles(...)`) and applies changed
// definitions to every host node bound to that site by interning a new style
// ID and updating only the node's style prop, without rerunning components or
// rebuilding the node tree.
import { reportError } from "./errors";
import { hmrValidateStyle } from "__mygo_bridge";

export interface StyleSiteToken {
  __mygoStyleSite: true;
  site: string;
}

export function isStyleSiteToken(value: any): value is StyleSiteToken {
  return !!value && typeof value === "object" && value.__mygoStyleSite === true && typeof value.site === "string";
}

/** @internal Runtime helper injected by HMR builds for static style literals. */
export function __mygo_hmr_style(site: string): StyleSiteToken | null {
  if (typeof site !== "string" || site === "") return null;
  return { __mygoStyleSite: true, site };
}

const siteSpecs = new Map<string, any>();

export interface StyleSiteBinding {
  active: boolean;
  update(): void;
}

const siteBindings = new Map<string, Set<StyleSiteBinding>>();

export function setHmrStyleSiteSpec(site: string, spec: any): void {
  siteSpecs.set(site, spec);
}

export function getHmrStyleSiteSpec(site: string): any {
  return siteSpecs.get(site);
}

export function validateHmrStyleSpec(spec: any): void {
  hmrValidateStyle(JSON.stringify(spec === undefined ? null : spec));
}

export function bindHmrStyleSite(site: string, binding: StyleSiteBinding): () => void {
  let set = siteBindings.get(site);
  if (!set) {
    set = new Set();
    siteBindings.set(site, set);
  }
  set.add(binding);
  return () => {
    binding.active = false;
    const current = siteBindings.get(site);
    if (!current) return;
    current.delete(binding);
    if (current.size === 0) siteBindings.delete(site);
  };
}

// applyHmrStyleSites updates site definitions and refreshes every active node
// binding for those sites. It returns the applied site IDs.
export function applyHmrStyleSites(defs: Record<string, any>): string[] {
  const applied: string[] = [];
  if (!defs || typeof defs !== "object") return applied;
  for (const site of Object.keys(defs)) {
    const raw = defs[site];
    let spec = raw;
    if (raw && typeof raw === "object" && !Array.isArray(raw) && Object.prototype.hasOwnProperty.call(raw, "spec")) {
      spec = raw.spec;
    }
    siteSpecs.set(site, spec);
    applied.push(site);
    const set = siteBindings.get(site);
    if (!set) continue;
    for (const binding of Array.from(set)) {
      if (!binding.active) continue;
      try {
        binding.update();
      } catch (err) {
        reportError(err);
      }
    }
  }
  return applied;
}

export function hmrStyleSiteCount(): number {
  return siteSpecs.size;
}

export function hmrStyleSiteStats(): Record<string, any> {
  const sites: Record<string, any> = {};
  for (const [site, spec] of siteSpecs) {
    sites[site] = {
      boundNodes: siteBindings.get(site)?.size || 0,
      hasSpec: spec !== undefined && spec !== null,
    };
  }
  return sites;
}
