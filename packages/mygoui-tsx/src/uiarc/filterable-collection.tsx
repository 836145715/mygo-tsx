import { Box, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../headless/hooks";
import { asArray, asStringArray } from "../headless/collections/utils";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcFilterToolbar, type FilterOption, type FilterSortOption, type UIArcFilterToolbarProps } from "./filter-toolbar";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface FilterCollectionItem {
  id: string;
  label: string;
  description?: string;
  tags?: string[];
  [key: string]: unknown;
}

export interface FilterCollectionOption extends FilterOption {
  match?: (item: FilterCollectionItem) => boolean;
}

export interface FilterCollectionSortOption extends FilterSortOption {
  compare?: (a: FilterCollectionItem, b: FilterCollectionItem) => number;
}

export interface UIArcFilterableCollectionProps
  extends Omit<UIArcFilterToolbarProps, "filters" | "sortOptions"> {
  items: Reactive<FilterCollectionItem[]>;
  filters?: Reactive<FilterCollectionOption[]>;
  sortOptions?: Reactive<FilterCollectionSortOption[]>;
  filterMode?: "any" | "all";
  searchFields?: (item: FilterCollectionItem) => string;
  renderItem?: (item: FilterCollectionItem, index: number) => unknown;
  emptyLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: (
    item: FilterCollectionItem,
    index: number
  ) => StyleSpec | (() => StyleSpec);
  toolbarStyle?: StyleSpec | (() => StyleSpec);
}

/**
 * Searchable, filterable and sortable collection consuming the same
 * controlled query/filter/sort model as UIArcFilterToolbar.
 */
export function UIArcFilterableCollection(props: UIArcFilterableCollectionProps): unknown {
  const { t, reduce } = uiarcTheme();
  const queryCtrl = useStringControl({
    value: props.query,
    defaultValue: props.defaultQuery ?? "",
    onChange: props.onQueryChange,
  });
  const filterCtrl = useValueControl<string[]>({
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
  const items = () => asArray<FilterCollectionItem>(readReactive<FilterCollectionItem[]>(props.items, []));
  const filters = (): FilterCollectionOption[] => {
    const raw = readReactive<FilterCollectionOption[]>(props.filters, []);
    return Array.isArray(raw) ? (raw as FilterCollectionOption[]) : [];
  };
  const sortOptions = (): FilterCollectionSortOption[] => {
    const raw = readReactive<FilterCollectionSortOption[]>(props.sortOptions, []);
    return Array.isArray(raw) ? (raw as FilterCollectionSortOption[]) : [];
  };
  const activeIds = () => asStringArray(filterCtrl.read());
  const visible = (): FilterCollectionItem[] => {
    const q = queryCtrl.read().trim().toLowerCase();
    const active = activeIds();
    const opts = filters();
    let out = items().filter((item) => {
      if (q) {
        const hay = props.searchFields
          ? props.searchFields(item)
          : [item.label, item.description ?? "", (item.tags ?? []).join(" ")].join(" ");
        if (hay.toLowerCase().indexOf(q) < 0) return false;
      }
      if (active.length > 0) {
        const hits = active.map((id) => {
          const opt = opts.find((f) => f.id === id);
          if (!opt) return false;
          if (opt.match) return Boolean(opt.match(item));
          return Array.isArray(item.tags) && item.tags.includes(id);
        });
        if (props.filterMode === "all" ? !hits.every(Boolean) : !hits.some(Boolean)) {
          return false;
        }
      }
      return true;
    });
    const currentSort = sortCtrl.read() || sortOptions()[0]?.value || "";
    const sortOpt = sortOptions().find((opt) => opt.value === currentSort);
    if (sortOpt) {
      const cmp =
        sortOpt.compare ||
        ((a: FilterCollectionItem, b: FilterCollectionItem) =>
          String(a.label).localeCompare(String(b.label), undefined, {
            numeric: true,
            sensitivity: "base",
          }));
      out = out.slice().sort(cmp);
    }
    return out;
  };
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: 420,
      alignSelf: "start",
      gap: 10,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
    }),
    props.listStyle
  );
  const emptyLabel = () =>
    props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "No matching items";
  return (
    <Column style={style} hidden={props.hidden} key={props.key}>
      <UIArcFilterToolbar
        label={props.label}
        query={queryCtrl.read}
        onQueryChange={(q) => queryCtrl.sync(q)}
        placeholder={props.placeholder}
        searchLabel={props.searchLabel}
        filters={filters}
        activeFilters={filterCtrl.read}
        onFiltersChange={(ids) => filterCtrl.sync(ids)}
        filtersLabel={props.filtersLabel}
        sortOptions={sortOptions}
        sort={sortCtrl.read}
        onSortChange={(value) => sortCtrl.sync(value)}
        sortLabel={props.sortLabel}
        clearLabel={props.clearLabel}
        disabled={props.disabled}
        style={props.toolbarStyle}
        searchStyle={props.searchStyle}
        chipsStyle={props.chipsStyle}
        chipStyle={props.chipStyle}
        sortStyle={props.sortStyle}
        clearStyle={props.clearStyle}
      />
      <Column role="list" label={props.label ?? "Filterable collection"} style={listStyle}>
        <Show when={() => visible().length === 0}>
          <Box role="status" label={emptyLabel} style={() => ({ w: "fill", py: 12 })}>
            <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.sm, noWrap: true })}>
              {emptyLabel}
            </Text>
          </Box>
        </Show>
        <For each={visible} key={(item: FilterCollectionItem, index: number) => item.id + "@" + index}>
          {(item: FilterCollectionItem, index: number) => (
            <Row
              role="listitem"
              label={item.label}
              style={() => ({
                direction: "horizontal",
                align: "center",
                gap: 10,
                w: "fill",
                minW: 0,
                px: 10,
                py: 8,
                radius: 10,
                borderWidth: 1,
                borderColor: t().border,
                bg: t().surface,
                hover: { bg: t().surfaceHover },
                animate: uiarcMotion(reduce()),
                ...resolveItemStyle(props.itemStyle, item, index),
              })}
            >
              {props.renderItem ? (
                props.renderItem(item, index)
              ) : (
                <Column style={{ w: "fill", minW: 0, gap: 2 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: TypeScale.sm, fontWeight: 500, noWrap: true })}>
                    {item.label}
                  </Text>
                  {item.description ? (
                    <Text style={() => ({ fg: t().textSecondary, fontSize: TypeScale.xs, noWrap: false })}>
                      {item.description}
                    </Text>
                  ) : null}
                </Column>
              )}
            </Row>
          )}
        </For>
      </Column>
    </Column>
  );
}

function resolveItemStyle(
  fn: ((item: FilterCollectionItem, index: number) => StyleSpec | (() => StyleSpec)) | undefined,
  item: FilterCollectionItem,
  index: number
): StyleSpec {
  if (!fn) return {};
  const v = fn(item, index);
  return typeof v === "function" ? v() : v;
}
