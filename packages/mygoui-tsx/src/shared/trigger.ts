// Overlay components wrap arbitrary trigger elements (UIArcButton, ButtonBase,
// custom widgets) without adding an accessibility wrapper node. These helpers
// let a component attach overlay-owned ARIA/event props to the trigger
// descriptor itself so the trigger element stays the single semantic anchor.

export interface TriggerDescriptor {
  kind: string;
  props?: Record<string, unknown>;
  [key: string]: unknown;
}

export function triggerDescriptor(trigger: unknown): TriggerDescriptor | null {
  if (!trigger || typeof trigger !== "object" || Array.isArray(trigger)) return null;
  const d = trigger as TriggerDescriptor;
  if (typeof d.kind !== "string" || !d.props || typeof d.props !== "object") return null;
  return d;
}

export function triggerPropsOf(trigger: unknown): Record<string, unknown> | null {
  return triggerDescriptor(trigger)?.props ?? null;
}

export function triggerHasProp(trigger: unknown, key: string): boolean {
  return triggerPropsOf(trigger)?.[key] !== undefined;
}

/**
 * Clone a host/component descriptor with extra props injected. Non-descriptor
 * triggers (for example native elements or callbacks) are returned unchanged.
 */
export function withTriggerProps(trigger: unknown, extra: Record<string, unknown>): unknown {
  const d = triggerDescriptor(trigger);
  if (!d) return trigger;
  return { ...d, props: { ...(d.props || {}), ...extra } };
}
