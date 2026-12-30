import { ButtonBase, For, Input, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../headless/hooks";
import { asStringArray } from "../headless/collections/utils";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcInputFace, uiarcMotion, uiarcTheme } from "./styles";

export interface FilterOption {
  id: string;
  label: string;
}

export interface FilterSortOption {
  value: string;
  label: string;
}

export interface UIArcFilterToolbarProps {
  label?: Reactive<string>;
  query?: Reactive<string>;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  placeholder?: Reactive<string>;
  searchLabel?: Reactive<string>;
  filters?: Reactive<FilterOption[]>;
  activeFilters?: Reactive<string[]>;
  defaultActiveFilters?: string[];
  onFiltersChange?: (ids: string[]) => void;
  filtersLabel?: Reactive<string>;
  sortOptions?: Reactive<FilterSortOption[]>;
  sort?: Reactive<string>;
  defaultSort?: string;
  onSortChange?: (value: string) => void;
  sortLabel?: Reactive<string>;
  clearLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  searchStyle?: StyleSpec | (() => StyleSpec);
  chipsStyle?: StyleSpec | (() => StyleSpec);
  chipStyle?: StyleSpec | (() => StyleSpec);
  sortStyle?: StyleSpec | (() => StyleSpec);
  clearStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** UIArc filter toolbar: search input, toggleable filter chips and sort cycle. */
export function UIArcFilterToolbar(props: UIArcFilterToolbarProps): unknown {
  const { t, reduce } = uiarcTheme();
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: props.defaultQuery ?? "",
    onChange: props.onQueryChange,
  });
  const filtersCtrl = useValueControl<string[]>({
    value: props.activeFilters,
    defaultValue: props.defaultActiveFilters ?? [],
    onChange: props.onFiltersChange,
    normalize: asStringArray,
  });
  const sortCtrl = useStringControl({
    value: props.sort,
    defaultValue: props.defaultSort ?? "",
    onChange: props.onSortChange,
  });
  const filters = (): FilterOption[] => {
    const raw = readReactive<FilterOption[]>(props.filters, []);
    return Array.isArray(raw) ? (raw as FilterOption[]) : [];
  };
  const sortOptions = (): FilterSortOption[] => {
    const raw = readReactive<FilterSortOption[]>(props.sortOptions, []);
    return Array.isArray(raw) ? (raw as FilterSortOption[]) : [];
  };
  const activeIds = () => asStringArray(filtersCtrl.read());
  const isActive = (id: string) => activeIds().includes(id);
  const toggleFilter = (id: string) => {
    const cur = activeIds();
    filtersCtrl.sync(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };
  const currentSort = () => {
    const value = sortCtrl.read();
    const opts = sortOptions();
    if (!value) return "";
    const found = opts.find((opt) => opt.value === value);
    return found ? found.label : value;
  };
  const cycleSort = () => {
    const opts = sortOptions();
    if (opts.length === 0) return;
    const cur = sortCtrl.read();
    const idx = opts.findIndex((opt) => opt.value === cur);
    const next = opts[(idx + 1) % opts.length];
    sortCtrl.sync(next.value);
  };
  const canClear = () => queryCtrl.read() !== "" || activeIds().length > 0;
  const clearAll = () => {
    if (queryCtrl.read() !== "") queryCtrl.sync("");
    if (activeIds().length > 0) filtersCtrl.sync([]);
  };
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fill",
      minW: 0,
      gap: 8,
      wrap: true,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const searchStyle = mergeStyle(
    () => uiarcInputFace(t(), reduce(), { w: 170, minW: 120, h: 34, minH: 34, px: 10 }),
    props.searchStyle
  );
  const chipsStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      wrap: true,
      shrink: 0,
    }),
    props.chipsStyle
  );
  const chipStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 30,
      minH: 30,
      px: 10,
      py: 0,
      radius: 15,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      checked: {
        bg: t().accentSubtle,
        borderColor: t().accent,
        fg: t().foreground,
      },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.chipStyle
  );
  const sortStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 30,
      minH: 30,
      px: 10,
      py: 0,
      radius: 15,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceHover },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.sortStyle
  );
  const clearStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 30,
      minH: 30,
      px: 8,
      py: 0,
      radius: 15,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      animate: uiarcMotion(reduce()),
    }),
    props.clearStyle
  );
  const searchLabel = () => (props.searchLabel !== undefined ? strOf(props.searchLabel) : "Search");
  const placeholder = () => (props.placeholder !== undefined ? strOf(props.placeholder) : "Search...");
  return (
    <Row
      role="toolbar"
      label={props.label ?? "Filter toolbar"}
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Input
        label={searchLabel}
        placeholder={placeholder}
        value={queryCtrl.read}
        disabled={props.disabled}
        style={searchStyle}
        onChange={(e: EventPayload) =>
          queryCtrl.sync(e.value === undefined ? "" : String(e.value))
        }
      />
      <Row role="group" label={props.filtersLabel ?? "Filters"} style={chipsStyle}>
        <For each={filters} key={(filter: FilterOption) => filter.id}>
          {(filter: FilterOption) => (
            <ButtonBase
              label={filter.label}
              role="button"
              checked={() => isActive(filter.id)}
              accessSelected={() => isActive(filter.id)}
              disabled={props.disabled}
              style={chipStyle}
              onClick={() => toggleFilter(filter.id)}
            >
              <Text style={{ noWrap: true }}>{filter.label}</Text>
            </ButtonBase>
          )}
        </For>
      </Row>
      <Show when={() => sortOptions().length > 0}>
        <ButtonBase
          label={props.sortLabel ?? "Sort"}
          role="button"
          disabled={props.disabled}
          style={sortStyle}
          onClick={cycleSort}
        >
          <Text style={{ noWrap: true }}>{() => "Sort: " + (currentSort() || "Default")}</Text>
        </ButtonBase>
      </Show>
      <Show when={canClear}>
        <ButtonBase
          label={props.clearLabel ?? "Clear filters"}
          role="button"
          disabled={props.disabled}
          style={clearStyle}
          onClick={clearAll}
        >
          <Text style={{ noWrap: true }}>{() => strOf(props.clearLabel) || "Clear filters"}</Text>
        </ButtonBase>
      </Show>
    </Row>
  );
}
