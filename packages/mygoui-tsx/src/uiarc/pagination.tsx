import { ButtonBase, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { ControlHeights, Radii, TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcPaginationProps {
  label?: Reactive<string>;
  totalPages: Reactive<number>;
  page?: Reactive<number>;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  /** Kept for API compatibility; the reference pagination always folds to 7 slots. */
  siblingCount?: number;
  /** Compact summary ("page / pages") instead of numbered buttons. */
  compact?: boolean;
  showPrevNext?: boolean;
  previousLabel?: Reactive<string>;
  nextLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  pageStyle?: StyleSpec | (() => StyleSpec);
  activePageStyle?: StyleSpec | (() => StyleSpec);
  navButtonStyle?: StyleSpec | (() => StyleSpec);
  ellipsisStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

type PageCell = { kind: "page"; page: number } | { kind: "ellipsis"; id: string };

/** Reference computePaginationSlots: at most 7 slots with 5-window folding. */
function pageCells(current: number, total: number): PageCell[] {
  const cells: PageCell[] = [];
  if (total <= 0) return cells;
  const addPage = (page: number) => cells.push({ kind: "page", page });
  const addEllipsis = (id: string) => cells.push({ kind: "ellipsis", id });
  if (total <= 7) {
    for (let i = 1; i <= total; i++) addPage(i);
    return cells;
  }
  if (current <= 4) {
    for (let i = 1; i <= 5; i++) addPage(i);
    addEllipsis("tail");
    addPage(total);
    return cells;
  }
  if (current >= total - 3) {
    addPage(1);
    addEllipsis("head");
    for (let i = 0; i < 5; i++) addPage(total - 4 + i);
    return cells;
  }
  addPage(1);
  addEllipsis("head");
  addPage(current - 1);
  addPage(current);
  addPage(current + 1);
  addEllipsis("tail");
  addPage(total);
  return cells;
}

/**
 * UIArc pagination: reference 36px radius-18 page bar with 7-slot ellipsis
 * folding, resting-surface current page, ghost chevron step buttons and an
 * optional compact "page / pages" summary.
 */
export function UIArcPagination(props: UIArcPaginationProps): unknown {
  const { t, reduce } = uiarcTheme();
  const internal = signal(props.defaultPage ?? 1);
  const totalPages = (): number => {
    const raw = Math.floor(Number(readReactive(props.totalPages, 1)));
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  };
  const current = (): number => {
    const raw = Math.floor(Number(props.page !== undefined ? readReactive(props.page, internal.get()) : internal.get()));
    if (!Number.isFinite(raw)) return 1;
    return Math.max(1, Math.min(Math.max(1, totalPages()), raw));
  };
  const setPage = (next: number) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const value = Math.max(1, Math.min(Math.max(1, totalPages()), Math.floor(next)));
    if (value === current()) return;
    if (props.page === undefined) {
      internal.set(value);
    } else if (isSignalLike<number>(props.page)) {
      props.page.set(value);
    }
    if (props.onPageChange) props.onPageChange(value);
  };
  const label = () => (props.label !== undefined ? strOf(props.label) : "Pagination");
  const previousLabel = () =>
    props.previousLabel !== undefined ? strOf(props.previousLabel) : "Previous page";
  const nextLabel = () => (props.nextLabel !== undefined ? strOf(props.nextLabel) : "Next page");
  const cells = (): PageCell[] => pageCells(current(), totalPages());
  const slotIndices = [0, 1, 2, 3, 4, 5, 6] as const;

  const pageChoiceMotion = reduce()
    ? { duration: -1, colors: true, shadow: true }
    : { spring: uiarcSpring("snappy"), colors: true, shadow: true };
  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      alignSelf: "start",
      gap: 4,
      wrap: true,
      shrink: 0,
    }),
    props.style
  );
  const pageStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: ControlHeights.small,
      minW: ControlHeights.small,
      h: ControlHeights.small,
      minH: ControlHeights.small,
      px: 0,
      py: 0,
      radius: Radii.control,
      borderWidth: 1,
      borderColor: "#00000000",
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.bodyWeight,
      fontFeatures: "tnum",
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, fg: t().foreground },
      pressed: { bg: t().surfaceMuted, fg: t().foreground },
      disabled: { opacity: 0.4, cursor: "default" },
      animate: pageChoiceMotion,
    }),
    props.pageStyle
  );
  const activePageStyle = mergeStyle(
    (): StyleSpec => ({
      bg: t().surface,
      borderColor: t().border,
      fg: t().foreground,
      fontWeight: TypeScale.labelWeight,
      shadow: t().shadows.resting,
      hover: { bg: t().surface, fg: t().foreground },
      pressed: { bg: t().surface, fg: t().foreground },
    }),
    props.activePageStyle
  );
  const navButtonStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      gap: 8,
      w: ControlHeights.small,
      minW: ControlHeights.small,
      h: ControlHeights.small,
      minH: ControlHeights.small,
      px: 0,
      py: 0,
      radius: Radii.control,
      borderWidth: 1,
      borderColor: "#00000000",
      bg: "#00000000",
      fg: t().textSecondary,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, fg: t().foreground },
      pressed: { bg: t().surfaceMuted, fg: t().foreground, scale: 0.97 },
      disabled: { opacity: 0.4, bg: "#00000000", fg: t().textMuted, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.navButtonStyle
  );
  const ellipsisStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      w: ControlHeights.small,
      minW: ControlHeights.small,
      h: ControlHeights.small,
      minH: ControlHeights.small,
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      noWrap: true,
    }),
    props.ellipsisStyle
  );
  const summaryStyle = mergeStyle(
    (): StyleSpec => ({
      px: 8,
      py: 0,
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      fontFeatures: "tnum",
      noWrap: true,
    }),
    undefined
  );
  const compact = () => props.compact === true;

  return (
    <Row
      role="navigation"
      label={label}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={() => props.showPrevNext !== false}>
        <ButtonBase
          label={previousLabel}
          role="button"
          disabled={() => Boolean(readReactive(props.disabled, false)) || current() <= 1}
          style={navButtonStyle}
          onClick={() => setPage(current() - 1)}
        >
          <UIArcIcon name="ChevronLeft" size={16} />
        </ButtonBase>
      </Show>
      <Show when={compact}>
        <Text style={summaryStyle}>{() => current() + " / " + totalPages()}</Text>
      </Show>
      <Show when={() => !compact()}>
        {slotIndices.map((slotIndex) => {
          const cell = (): PageCell => cells()[slotIndex] ?? { kind: "ellipsis", id: "empty-" + slotIndex };
          const page = () => (cell().kind === "page" ? (cell() as { kind: "page"; page: number }).page : 0);
          return (
            <>
              <Show when={() => cell().kind === "page"}>
                <ButtonBase
                  label={() => "Page " + page()}
                  role="button"
                  accessSelected={() => page() !== 0 && current() === page()}
                  disabled={props.disabled}
                  style={() => {
                    const base = pageStyle() as StyleSpec;
                    if (page() === 0 || current() !== page()) return base;
                    return { ...base, ...(activePageStyle() as StyleSpec) };
                  }}
                  onClick={() => {
                    if (page() !== 0) setPage(page());
                  }}
                >
                  <Text style={{ noWrap: true, fontSize: TypeScale.xs, fontFeatures: "tnum" }}>
                    {() => String(page())}
                  </Text>
                </ButtonBase>
              </Show>
              <Show when={() => cell().kind === "ellipsis"}>
                <Row style={ellipsisStyle} accessHidden>
                  <Text style={{ noWrap: true }}>…</Text>
                </Row>
              </Show>
            </>
          );
        })}
      </Show>
      <Show when={() => props.showPrevNext !== false}>
        <ButtonBase
          label={nextLabel}
          role="button"
          disabled={() => Boolean(readReactive(props.disabled, false)) || current() >= totalPages()}
          style={navButtonStyle}
          onClick={() => setPage(current() + 1)}
        >
          <UIArcIcon name="ChevronRight" size={16} />
        </ButtonBase>
      </Show>
    </Row>
  );
}
