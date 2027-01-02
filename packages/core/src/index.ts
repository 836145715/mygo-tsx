// @mygo-tsx/core runtime: fine-grained reactivity (signals/memos/effects),
// JSX descriptor runtime, control flow (Show/For/Dynamic), first-batch
// components and the JS side of the __mygo_bridge protocol.
//
// This module is bundled by the Go CLI/compiler into dist/ui.js; it imports
// only the virtual __mygo_bridge module which Go resolves at Load time.
//
// Public entry barrel: implementation lives in focused modules and this file
// only re-exports the stable runtime surface (keep in sync with index.d.ts).

export { __mygo_tsx_meta__, Fragment } from "./meta";

export { onCleanup, signal, effect, memo, batch } from "./reactive";
export type { Signal } from "./reactive";

export { createContext, useContext } from "./context";
export type { Context } from "./context";

export { jsx, jsxs, jsxDEV, widget } from "./jsx";

export * from "./components/basic";
export { ScrollView } from "./components/scroll";
export * from "./components/controls";
export * from "./components/overlays";
export * from "./components/overlay";
export { Portal } from "./components/portal";
export { Presence } from "./components/presence";
export * from "./components/theme";
export * from "./components/graphics";
export * from "./components/draw";
export * from "./components/controlflow";
export * from "./components/richtext";

export { useTheme, useTokens, useThemeToken } from "./theme-context";
export type { ThemeScopeValue } from "./theme-context";

export { windowSize } from "./window";
export type { WindowSize } from "./window";
export { afterNextFrame } from "./frame";
export { animatedNumber } from "./animated";
export type { AnimatedNumberOptions } from "./animated";

export type {
  ScrollByOptions,
  ScrollEdges,
  ScrollFadeOptions,
  ScrollFadeSpec,
  ScrollMetrics,
  ScrollMetricsEvent,
  ScrollOffset,
  ScrollSize,
  ScrollToOptions,
} from "./scroll";

/** Limits forwarded to the native Split element. */
export type SplitLimitsSpec = {
  firstMin?: number;
  firstMax?: number;
  secondMin?: number;
  secondMax?: number;
};

/** Optional painted divider grip overlay for the native Split element. */
export type SplitGripSpec = {
  always?: boolean;
  dividerColor?: string;
  dividerHoverColor?: string;
  gripColor?: string;
  gripActiveColor?: string;
};
export { host } from "./host";
export type {
  HostAPI,
  HostCapabilities,
  HostClipboardAPI,
  HostFileDropEvent,
  HostFileFilter,
  HostPickFilesOptions,
  HostPointerAccuracy,
  HostWindowAPI,
  HostWindowPreferences,
} from "./host";

export { createRef, ref } from "./ref";
export type {
  FocusOptions,
  InputSelection,
  NodeBounds,
  NodeHandle,
  Ref,
  RefCallback,
  RefObject,
  ScrollIntoViewOptions,
} from "./ref";

export { measureText } from "./measure";
export type { TextMeasureLine, TextMeasureOptions, TextMetrics } from "./measure";

export {
  buildVirtualOffsets,
  virtualRange,
  virtualGridRange,
  virtualScrollToIndex,
} from "./virtual";
export type {
  VirtualGridRange,
  VirtualGridRangeOptions,
  VirtualOffsets,
  VirtualRange,
  VirtualRangeOptions,
  VirtualScrollToIndexOptions,
  VirtualSizeAt,
} from "./virtual";

export { projectVelocity, rubberBand, nearestPoint } from "./gesture";

export { defineDevState, __mygo_export_dev_state, __mygo_restore_dev_state } from "./devstate";
export type { DevStateProvider } from "./devstate";

// Phase 5 M2: explicit instance-level stores, Provider scopes and top-level
// state-cell runtime helper (used by HMR-instrumented modules).
export {
  createStore,
  resetStore,
  resetAllStores,
  listStores,
  StoreProvider,
  useStore,
  __mygo_store_apply,
  __mygo_store_reset,
} from "./store";
export type { Store, StoreOptions, StoreResetOn, ProviderScope } from "./store";
export { __mygo_hmr_state } from "./hmr/state";
export { __mygo_hmr_style } from "./style-sites";
export { __mygo_devtools_set_enabled, __mygo_core_metrics } from "./metrics";

export { __mountComponent, __dispatchEvent, __flushForTests } from "./entry";

// Internal Phase 5 HMR bootstrap entry: builds the same-Runtime module registry
// kernel bound to the core namespace. Hot updates run through Go-compiled
// classic scripts (no eval/new Function).
export { createHMRKernel as __createHMRKernel } from "./hmr/kernel";
