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
} as const;

export interface Viewport {
  width: () => number;
  height: () => number;
  isPhone: () => boolean;
  isCompact: () => boolean;
  isNarrowBar: () => boolean;
  isStackedTabs: () => boolean;
  isWide: () => boolean;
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
    isNarrowBar: () => width() <= BREAKPOINTS.narrowBar,
    isStackedTabs: () => width() < BREAKPOINTS.stackedTabs,
    isWide: () => width() >= BREAKPOINTS.wide,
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
  if (width < 600) {
    return {
      pt: 14,
      pb: 32,
      px: 12,
      gap: 20,
      titleSize: 26,
      titleTracking: -0.7,
      sectionTitleSize: 18,
      summarySize: 14,
      cardPadding: 11,
      cardMinHeight: 148,
      cardRadius: 16,
      tableStacked: true,
    };
  }
  if (width < 1024) {
    const medium = width < 900;
    return {
      pt: 22,
      pb: 40,
      px: 24,
      gap: 24,
      titleSize: medium ? 28 : 32,
      titleTracking: medium ? -0.8 : -0.9,
      sectionTitleSize: medium ? 20 : 22,
      summarySize: 15,
      cardPadding: medium ? 20 : 24,
      cardMinHeight: medium ? 200 : 220,
      cardRadius: medium ? 18 : 20,
      tableStacked: width < 840,
    };
  }
  return {
    pt: 28,
    pb: 56,
    px: 28,
    gap: 28,
    titleSize: 32,
    titleTracking: -0.9,
    sectionTitleSize: 22,
    summarySize: 15,
    cardPadding: 28,
    cardMinHeight: 240,
    cardRadius: 22,
    tableStacked: false,
  };
}

export function sidebarWidthFor(width: number): number {
  if (width >= BREAKPOINTS.wide) return 248;
  if (width >= BREAKPOINTS.narrowBar) return 232;
  return 216;
}

export function drawerWidthFor(width: number): number {
  return Math.max(220, Math.min(296, Math.round(width - 32)));
}
