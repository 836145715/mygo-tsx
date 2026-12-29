// Lightweight runtime counters for opt-in DevTools (Phase 5 M3).
//
// Counters are plain numbers (no object references), gated by an enabled flag
// that Sessions only set in DevMode. Release sessions leave the flag off, so
// counting adds no production work and retains no live objects.
export interface CoreRuntimeMetrics {
  enabled: boolean;
  signalsCreated: number;
  effectsCreated: number;
  activeEffects: number;
  ownersCreated: number;
  activeOwners: number;
  cleanupsRegistered: number;
  activeCleanups: number;
}

export const runtimeMetrics: CoreRuntimeMetrics = {
  enabled: false,
  signalsCreated: 0,
  effectsCreated: 0,
  activeEffects: 0,
  ownersCreated: 0,
  activeOwners: 0,
  cleanupsRegistered: 0,
  activeCleanups: 0,
};

/** @internal Enable/disable lightweight DevTools runtime counters. */
export function __mygo_devtools_set_enabled(enabled: boolean): void {
  runtimeMetrics.enabled = !!enabled;
}

/** @internal JSON snapshot of lightweight runtime counters. */
export function __mygo_core_metrics(): string {
  return JSON.stringify({
    enabled: runtimeMetrics.enabled,
    signalsCreated: runtimeMetrics.signalsCreated,
    effectsCreated: runtimeMetrics.effectsCreated,
    activeEffects: runtimeMetrics.activeEffects,
    ownersCreated: runtimeMetrics.ownersCreated,
    activeOwners: runtimeMetrics.activeOwners,
    cleanupsRegistered: runtimeMetrics.cleanupsRegistered,
    activeCleanups: runtimeMetrics.activeCleanups,
  });
}
