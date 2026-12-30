// Shared responsive breakpoints and layout metrics for the Gallery shell.
// Width/height come from the native MyGo window signal bridged by core
// windowSize() (ui.Context.Size), never from fixed window assumptions.
import { windowSize } from "@mygo-tsx/core";

export const BREAKPOINTS = {
  /** Phone layout: icon-only topbar actions, compact page padding. */
  phone: 640,
  /** Compact shell: floating sidebar drawer instead of a docked column. */
  compact: 780,
  /** Narrow top bar: compact icon buttons and narrower search trigger. */
  narrowBar: 900,
  /** Stacked navigation: section tabs move below the top bar. */
  stackedTabs: 1000,
  /** Wide desktop: full 248px sidebar. */
  wide: 1100,
  /** Right "On this page" inspector appears at this width. */
  inspector: 1180,
} as const;

export interface Viewport {
  width: () => number;
  height: () => number;
  isPhone: () => boolean;
  isCompact: () => boolean;
  isNarrowBar: () => boolean;
  isStackedTabs: () => boolean;
  isWide: () => boolean;
  showInspector: () => boolean;
}

export function useViewport(): Viewport {
  const size = windowSize();
  const width = () => size.get().width;
  const height = () => size.get().height;
  return {
    width,
    height,
    isPhone: () => width() < BREAKPOINTS.phone,
    isCompact: () => width() < BREAKPOINTS.compact,
    isNarrowBar: () => width() < BREAKPOINTS.narrowBar,
    isStackedTabs: () => width() < BREAKPOINTS.stackedTabs,
    isWide: () => width() >= BREAKPOINTS.wide,
    showInspector: () => width() >= BREAKPOINTS.inspector,
  };
}

export interface PageLayout {
  pt: number;
  pb: number;
  px: number;
  gap: number;
  titleSize: number;
  titleTracking: number;
  sectionTitleSize: number;
  summarySize: number;
  cardPadding: number;
  cardMinHeight: number;
  cardRadius: number;
  tableStacked: boolean;
}

export function pageLayout(width: number): PageLayout {
  const compact = width < 600;
  const docked = width >= BREAKPOINTS.compact;
  const inspector = width >= BREAKPOINTS.inspector;
  const pt = compact ? 14 : width < 1024 ? 22 : 28;
  const pb = compact ? 14 : width < 1024 ? 40 : 64;
  const px = compact ? 12 : width < 1024 ? 24 : 36;
  const gap = compact ? 20 : width < 1024 ? 24 : 32;
  const contentWidth =
    width - (docked ? 248 : 0) - (inspector ? 188 : 0) - px * 2;
  return {
    pt,
    pb,
    px,
    gap,
    titleSize: compact ? 26 : 32,
    titleTracking: -0.9,
    sectionTitleSize: 22,
    summarySize: 15,
    cardPadding: compact ? 11 : 28,
    cardMinHeight: compact ? 148 : 240,
    cardRadius: 22,
    tableStacked: contentWidth < 640,
  };
}

export function sidebarWidthFor(_width: number): number {
  return 248;
}

export function drawerWidthFor(width: number): number {
  return Math.min(280, Math.max(220, Math.round(width - 32)));
}
