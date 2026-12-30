import { ButtonBase, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcPaginationProps {
  label?: Reactive<string>;
  totalPages: Reactive<number>;
  page?: Reactive<number>;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  siblingCount?: number;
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

function pageCells(current: number, total: number, sibling: number): PageCell[] {
  const pages = new Set<number>();
  pages.add(1);
  pages.add(total);
  for (let i = current - sibling; i <= current + sibling; i++) {
    if (i >= 1 && i <= total) pages.add(i);
  }
  const sorted = [...pages].sort((a, b) => a - b);
  const cells: PageCell[] = [];
  let previous = 0;
  for (const page of sorted) {
    if (previous > 0 && page - previous > 1) {
      cells.push({ kind: "ellipsis", id: "gap:" + previous + ":" + page });
    }
    cells.push({ kind: "page", page });
    previous = page;
  }
  return cells;
}

/**
 * UIArc pagination: numbered page buttons with ellipsis gaps, previous/next
 * navigation and accessible selected/disabled states. Page numbers are
 * 1-based; `page` is controlled via Signal/getter or uncontrolled.
 */
export function UIArcPagination(props: UIArcPaginationProps): unknown {
  const { t, reduce } = uiarcTheme();
  const internal = signal(props.defaultPage ?? 1);
  const totalPages = (): number => {
    const raw = Math.floor(Number(readReactive(props.totalPages, 1)));
    return Number.isFinite(raw) && raw > 0 ? raw : 1;
  };
  const current = (): number => {
    const raw = Math.floor(Number(props.page !== undefined ? readReactive(props.page, internal.get()) : internal.get()));
    if (!Number.isFinite(raw)) return 1;
    return Math.max(1, Math.min(totalPages(), raw));
  };
  const setPage = (next: number) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const value = Math.max(1, Math.min(totalPages(), Math.floor(next)));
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
  const sibling = Math.max(0, props.siblingCount ?? 1);
  const cells = (): PageCell[] => pageCells(current(), totalPages(), sibling);

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      w: "fit",
      minW: 0,
      wrap: true,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const pageStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: 30,
      minW: 30,
      h: 30,
      minH: 30,
      px: 0,
      py: 0,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      pressed: { bg: t().surfacePressed },
      checked: { bg: t().accentSubtle, fg: t().foreground },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.pageStyle
  );
  const activePageStyle = mergeStyle(
    (): StyleSpec => ({
      bg: t().accent,
      fg: t().accentForeground,
      fontWeight: 600,
      hover: { bg: t().accentStrong, fg: t().accentForeground },
    }),
    props.activePageStyle
  );
  const navButtonStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: 30,
      minW: 30,
      h: 30,
      minH: 30,
      px: 0,
      py: 0,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      pressed: { bg: t().surfacePressed },
      disabled: { opacity: 0.4, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.navButtonStyle
  );
  const ellipsisStyle = mergeStyle(
    (): StyleSpec => ({
      w: 22,
      align: "center",
      justify: "center",
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      noWrap: true,
    }),
    props.ellipsisStyle
  );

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
          <Text style={{ noWrap: true }}>‹</Text>
        </ButtonBase>
      </Show>
      <For each={cells} key={(cell: PageCell) => (cell.kind === "page" ? "page:" + cell.page : cell.id)}>
        {(cell: PageCell) =>
          cell.kind === "page" ? (
            <ButtonBase
              label={"Page " + cell.page}
              role="button"
              checked={() => current() === cell.page}
              accessSelected={() => current() === cell.page}
              disabled={props.disabled}
              style={() => {
                const base = pageStyle() as StyleSpec;
                if (current() !== cell.page) return base;
                return { ...base, ...(activePageStyle() as StyleSpec) };
              }}
              onClick={() => setPage(cell.page)}
            >
              <Text style={{ noWrap: true }}>{String(cell.page)}</Text>
            </ButtonBase>
          ) : (
            <Text style={ellipsisStyle} accessHidden>…</Text>
          )
        }
      </For>
      <Show when={() => props.showPrevNext !== false}>
        <ButtonBase
          label={nextLabel}
          role="button"
          disabled={() => Boolean(readReactive(props.disabled, false)) || current() >= totalPages()}
          style={navButtonStyle}
          onClick={() => setPage(current() + 1)}
        >
          <Text style={{ noWrap: true }}>›</Text>
        </ButtonBase>
      </Show>
    </Row>
  );
}
