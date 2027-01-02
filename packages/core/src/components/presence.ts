// Animated presence host: keeps children mounted while they fade out, then
// unmounts them when the native opacity animation settles.
import { host } from "../jsx";

/**
 * Generic animated presence container. Controlled by `open`: while true children
 * mount and fade in; while false children stay mounted, painted and accessible
 * through the native opacity exit until the motion settles, then unmount.
 * `motion` is an AnimationSpec (duration/easing or spring) parsed natively by
 * the adapter; no JS timers or frame callbacks are used.
 */
export function Presence(props: any = {}): any {
  return host("Presence", { ...(props || {}) });
}
