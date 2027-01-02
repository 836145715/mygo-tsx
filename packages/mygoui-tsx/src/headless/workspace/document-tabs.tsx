import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, ScrollFadeSpec, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface DocumentTab {
  id: string;
  title: string;
  dirty?: boolean;
  closable?: boolean;
  /** Optional icon name (UIArc resolves Lucide names; headless renders via renderIcon). */
  icon?: string;
  /** Pinned tabs stay first-class and omit close/title chrome when iconic. */
  pinned?: boolean;
  disabled?: boolean;
}

export interface DocumentTabsPromptState {
  open: () => boolean;
  setOpen: (open: boolean) => void;
  title: () => string;
  message: () => string;
  confirm: () => void;
  cancel: () => void;
}

export interface HeadlessDocumentTabsProps {
  label?: Reactive<string>;
  tabs?: Reactive<DocumentTab[]>;
  defaultTabs?: DocumentTab[];
  onTabsChange?: (tabs: DocumentTab[]) => void;
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (id: string) => void;
  onClose?: (id: string) => void;
  onAdd?: () => void;
  closable?: boolean;
  addable?: boolean;
  addLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  overflowLabel?: Reactive<string>;
  maxVisible?: number;
  /**
   * "column" keeps the simple stack of tab list + overflow menu. "bar" is the
   * reference document-tabs chrome: a named row with a horizontal scroll
   * viewport, reopen closed tab, add/overflow actions, and dirty-close prompt.
   */
  layout?: "column" | "bar";
  hideScrollbars?: boolean;
  fadeEdges?: Reactive<ScrollFadeSpec>;
  scrollStyle?: StyleSpec | (() => StyleSpec);
  reopenLabel?: Reactive<string>;
  reopenStyle?: StyleSpec | (() => StyleSpec);
  renderReopenIcon?: () => unknown;
  renderPrompt?: (state: DocumentTabsPromptState) => unknown;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  cellStyle?: StyleSpec | (() => StyleSpec);
  tabStyle?: StyleSpec | (() => StyleSpec);
  activeTabStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  dirtyStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  addStyle?: StyleSpec | (() => StyleSpec);
  overflowStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  menuItemStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  renderIcon?: (tab: DocumentTab) => unknown;
  renderCloseIcon?: () => unknown;
  renderAddIcon?: () => unknown;
  renderOverflowIcon?: () => unknown;
  iconStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asTabs(raw: unknown): DocumentTab[] {
  return Array.isArray(raw) ? (raw as DocumentTab[]) : [];
}

function pinnedCount(list: DocumentTab[]): number {
  let i = 0;
  while (i < list.length && list[i].pinned) i++;
  return i;
}

function nextEnabledIndex(list: DocumentTab[], start: number): number {
  for (let i = start; i < list.length; i++) {
    if (!list[i]?.disabled) return i;
  }
  for (let i = Math.min(start, list.length) - 1; i >= 0; i--) {
    if (!list[i]?.disabled) return i;
  }
  return -1;
}

/**
 * Document tabs: selectable tabs with optional dirty markers, per-tab close
 * controls, an add button and an overflow menu that lists tabs beyond
 * `maxVisible`. Selection and tab list can be controlled or uncontrolled.
 */
export function HeadlessDocumentTabs(props: HeadlessDocumentTabsProps = {}): unknown {
  const barLayout = props.layout === "bar";
  const internalTabs = signal<DocumentTab[]>(props.defaultTabs ? [...props.defaultTabs] : []);
  const internalValue = signal(props.defaultValue ?? "");
  const overflowOpen = signal(false);
  const closed = signal<Array<{ tab: DocumentTab; index: number }>>([]);
  const promptOpen = signal(false);
  const promptId = signal("");
  const promptTitle = signal("");
  const tabRefs: Record<string, NodeHandle | null> = {};

  const tabs = (): DocumentTab[] => {
    if (props.tabs !== undefined) return asTabs(readReactive(props.tabs, []));
    return internalTabs.get();
  };
  const selected = (): string => {
    const raw = props.value !== undefined ? strOf(props.value) : internalValue.get();
    const list = tabs();
    if (raw && list.some((tab) => tab.id === raw)) return raw;
    return list[0]?.id ?? "";
  };
  const writeTabs = (next: DocumentTab[]) => {
    if (props.tabs === undefined) {
      internalTabs.set(next);
    } else if (isSignalLike<DocumentTab[]>(props.tabs)) {
      (props.tabs as any).set(next);
    }
    if (props.onTabsChange) props.onTabsChange(next);
  };
  const setSelected = (id: string) => {
    if (props.value === undefined) {
      internalValue.set(id);
    } else if (isSignalLike<string>(props.value)) {
      props.value.set(id);
    }
    if (props.onChange) props.onChange(id);
  };
  const selectTab = (tab: DocumentTab) => {
    if (Boolean(readReactive(props.disabled, false)) || tab.disabled) return;
    setSelected(tab.id);
    overflowOpen.set(false);
  };
  const performClose = (tab: DocumentTab) => {
    const list = tabs();
    const index = list.findIndex((entry) => entry.id === tab.id);
    if (index < 0) return;
    const wasSelected = selected() === tab.id;
    const next = list.filter((entry) => entry.id !== tab.id);
    const pinned = tab.pinned === true;
    if (barLayout && !pinned) {
      const history = closed.get();
      closed.set([...history, { tab, index }].slice(-20));
    }
    if (props.tabs === undefined) internalTabs.set(next);
    if (props.onTabsChange) props.onTabsChange(next);
    if (props.onClose) props.onClose(tab.id);
    if (wasSelected) {
      const fallbackIndex = nextEnabledIndex(next, index);
      const fallback = fallbackIndex >= 0 ? next[fallbackIndex].id : "";
      if (props.value === undefined) {
        internalValue.set(fallback);
      } else if (isSignalLike<string>(props.value)) {
        (props.value as any).set(fallback);
      }
      if (props.onChange) props.onChange(fallback);
    }
  };
  const requestClose = (tab: DocumentTab) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    if (props.closable === false || tab.closable === false || tab.pinned === true || tab.disabled) return;
    if (barLayout && tab.dirty) {
      promptId.set(tab.id);
      promptTitle.set(tab.title);
      promptOpen.set(true);
      return;
    }
    performClose(tab);
  };
  const promptState: DocumentTabsPromptState = {
    open: () => promptOpen.get(),
    setOpen: (open: boolean) => {
      if (!open) {
        promptOpen.set(false);
        promptId.set("");
        return;
      }
      promptOpen.set(true);
    },
    title: () => "Close without saving?",
    message: () => {
      const title = promptTitle.get();
      return title ? title + " has unsaved changes." : "";
    },
    confirm: () => {
      const id = promptId.get();
      promptOpen.set(false);
      promptId.set("");
      const tab = tabs().find((entry) => entry.id === id);
      if (tab && !tab.pinned && !tab.disabled) performClose(tab);
    },
    cancel: () => {
      promptOpen.set(false);
      promptId.set("");
    },
  };
  const canRestore = (): boolean => {
    const history = closed.get();
    if (history.length === 0) return false;
    const entry = history[history.length - 1];
    const existing = tabs().find((tab) => tab.id === entry.tab.id);
    return !existing || !existing.disabled;
  };
  const restoreLast = () => {
    if (!canRestore()) return;
    const history = closed.get();
    const entry = history[history.length - 1];
    let list = tabs();
    let index = list.findIndex((tab) => tab.id === entry.tab.id);
    if (index < 0) {
      index = Math.max(pinnedCount(list), Math.min(entry.index, list.length));
      const next = [...list.slice(0, index), entry.tab, ...list.slice(index)];
      writeTabs(next);
      list = next;
    }
    closed.set(history.slice(0, -1));
    setSelected(entry.tab.id);
  };
  const addTab = () => {
    if (Boolean(readReactive(props.disabled, false))) return;
    if (props.onAdd) {
      props.onAdd();
      return;
    }
    if (props.tabs !== undefined) return;
    const list = tabs();
    const id = "tab-" + (list.length + 1);
    const next = [...list, { id, title: "Untitled " + (list.length + 1) }];
    internalTabs.set(next);
    setSelected(id);
  };

  const label = () => (props.label !== undefined ? strOf(props.label) : "Document tabs");
  const addLabel = () => (props.addLabel !== undefined ? strOf(props.addLabel) : "New tab");
  const closeLabel = () => (props.closeLabel !== undefined ? strOf(props.closeLabel) : "Close");
  const reopenLabel = () => (props.reopenLabel !== undefined ? strOf(props.reopenLabel) : "Reopen closed tab");
  const maxVisible = Math.max(0, props.maxVisible ?? 6);
  const visibleTabs = (): DocumentTab[] => tabs().slice(0, maxVisible);
  const hiddenTabs = (): DocumentTab[] => tabs().slice(maxVisible);
  const overflowLabel = () =>
    props.overflowLabel !== undefined
      ? strOf(props.overflowLabel)
      : "More tabs (" + hiddenTabs().length + ")";

  const focusTab = (id: string) => {
    const handle = tabRefs[id];
    if (handle) handle.focus({ preventScroll: true });
  };
  const listKeyDown = (event: EventPayload): boolean => {
    if (Boolean(readReactive(props.disabled, false))) return false;
    const mods = Array.isArray(event?.mods) ? (event.mods as unknown[]).map(String) : [];
    if (mods.length > 0) return false;
    const key = String(event?.key || "").toLowerCase();
    const list = tabs();
    if (list.length === 0) return false;
    const cur = list.findIndex((tab) => tab.id === selected());
    const curIdx = cur >= 0 ? cur : 0;
    let target = -1;
    if (key === "right" || key === "down") {
      for (let i = curIdx + 1; i < list.length; i++) {
        if (!list[i].disabled) {
          target = i;
          break;
        }
      }
    } else if (key === "left" || key === "up") {
      for (let i = curIdx - 1; i >= 0; i--) {
        if (!list[i].disabled) {
          target = i;
          break;
        }
      }
    } else if (key === "home") {
      for (let i = 0; i < list.length; i++) {
        if (!list[i].disabled) {
          target = i;
          break;
        }
      }
    } else if (key === "end") {
      for (let i = list.length - 1; i >= 0; i--) {
        if (!list[i].disabled) {
          target = i;
          break;
        }
      }
    } else {
      return false;
    }
    if (target >= 0 && target !== curIdx) {
      const tab = list[target];
      selectTab(tab);
      focusTab(tab.id);
    }
    return true;
  };
  const tabKeyDown = (tab: DocumentTab) => (event: EventPayload): boolean => {
    const mods = Array.isArray(event?.mods) ? (event.mods as unknown[]).map(String) : [];
    if (mods.length > 0) return false;
    const key = String(event?.key || "").toLowerCase();
    if (key === "enter" || key === "space") {
      selectTab(tab);
      return true;
    }
    if (key !== "delete" && key !== "backspace") return false;
    requestClose(tab);
    return true;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 4, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fill",
      minW: 0,
      wrap: false,
    }),
    props.listStyle
  );
  const cellStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fit",
      shrink: 0,
    }),
    props.cellStyle
  );
  const tabStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      w: "fit",
      minW: 0,
      shrink: 0,
      pl: 6,
      pr: 6,
      py: 4,
      radius: 6,
      cursor: "pointer",
    }),
    props.tabStyle
  );
  const activeTabStyle = mergeStyle((): StyleSpec => ({}), props.activeTabStyle);
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      minW: 0,
      px: 4,
      py: 2,
      radius: 4,
      cursor: "pointer",
    }),
    props.closeStyle
  );
  const dirtyBoxStyle = () => {
    const extra = props.dirtyStyle
      ? (typeof props.dirtyStyle === "function" ? props.dirtyStyle() : props.dirtyStyle)
      : {};
    return {
      w: 6,
      h: 6,
      minW: 6,
      minH: 6,
      radius: 9999,
      shrink: 0,
      ...extra,
    } as StyleSpec;
  };
  const tabIcon = (tab: DocumentTab) => {
    if (!(Boolean(tab.icon) && props.renderIcon !== undefined)) return null;
    return props.renderIcon ? props.renderIcon(tab) : null;
  };
  const showTitle = (tab: DocumentTab) =>
    !(tab.pinned === true && tab.icon !== undefined && props.renderIcon !== undefined);
  const tabDescription = (tab: DocumentTab): string | undefined => {
    if (!barLayout) return undefined;
    if (tab.pinned) return "Pinned";
    if (tab.dirty) return "Unsaved changes";
    return undefined;
  };

  const tabCell = (tab: DocumentTab, fromMenu: boolean) => {
    if (barLayout) {
      if (fromMenu) {
        return (
          <ButtonBase
            key={tab.id}
            label={tab.title}
            role="tab"
            checked={() => selected() === tab.id}
            disabled={props.disabled}
            style={() => {
              const base = {
                direction: "horizontal",
                align: "center",
                gap: 4,
                w: "fill",
                minW: 0,
              } as StyleSpec;
              const extra = props.menuItemStyle
                ? typeof props.menuItemStyle === "function"
                  ? props.menuItemStyle()
                  : props.menuItemStyle
                : {};
              return { ...base, ...(extra as StyleSpec) };
            }}
            onClick={() => selectTab(tab)}
          >
            <Text style={props.titleStyle}>{tab.title}</Text>
          </ButtonBase>
        );
      }
      const desc = tabDescription(tab);
      const icon = tabIcon(tab);
      const hasClose = props.closable !== false && tab.closable !== false && tab.pinned !== true;
      // Reference choiceBase.Tab is a focusable tab-role box (not a
      // ButtonBase): pointer press focuses only on click activation, so a
      // press-only state does not move focus, while Tab/arrows use the group.
      return (
        <Box
          key={tab.id}
          ref={(handle: NodeHandle | null) => {
            tabRefs[tab.id] = handle;
          }}
          label={tab.title}
          role="tab"
          description={desc}
          focusable
          keepFocus
          checked={() => selected() === tab.id}
          disabled={() => Boolean(readReactive(props.disabled, false)) || Boolean(tab.disabled)}
          style={() => {
            const base = tabStyle() as StyleSpec;
            if (selected() !== tab.id) return base;
            const active = activeTabStyle() as StyleSpec;
            // Reference Checked style follows Hover in the element style, so
            // active surfaces keep their checked background/border while the
            // pointer rests on them; mirror that precedence here.
            const hoverRaw = (base as any).hover;
            const hoverBase = typeof hoverRaw === "function" ? hoverRaw() : hoverRaw || {};
            const activeHover = { ...hoverBase, ...active };
            return { ...base, ...active, hover: activeHover, pressed: activeHover };
          }}
          onKeyDown={tabKeyDown(tab)}
          onClick={() => {
            selectTab(tab);
            if (!tab.disabled && !Boolean(readReactive(props.disabled, false))) focusTab(tab.id);
          }}
        >
          {icon}
          <Show when={() => showTitle(tab)}>
            <Text style={props.titleStyle}>{tab.title}</Text>
          </Show>
          <Show when={() => Boolean(tab.dirty)}>
            <Box accessHidden style={dirtyBoxStyle} />
          </Show>
          <Show when={() => hasClose}>
            <Box
              label={closeLabel() + " " + tab.title}
              role="button"
              accessHidden
              keepFocus
              style={closeStyle}
              onClick={() => requestClose(tab)}
            >
              {props.renderCloseIcon ? props.renderCloseIcon() : <Text style={{ noWrap: true }}>×</Text>}
            </Box>
          </Show>
        </Box>
      );
    }
    const isActive = () => selected() === tab.id;
    return (
      <Row
        key={tab.id}
        style={() => {
          const base = (fromMenu
            ? mergeStyle(() => ({ w: "fill", minW: 0 }), props.menuItemStyle)()
            : cellStyle()) as StyleSpec;
          if (!isActive() || fromMenu) return base;
          return base;
        }}
      >
        <ButtonBase
          label={tab.title}
          role="tab"
          checked={isActive}
          accessSelected={isActive}
          disabled={props.disabled}
          ref={(handle: NodeHandle | null) => {
            tabRefs[tab.id] = handle;
          }}
          style={fromMenu
            ? { direction: "horizontal", align: "center", gap: 4, w: "fill", minW: 0 }
            : () => {
                const base = tabStyle() as StyleSpec;
                if (!isActive()) return base;
                return { ...base, ...(activeTabStyle() as StyleSpec) };
              }}
          onKeyDown={tabKeyDown(tab)}
          onClick={() => selectTab(tab)}
        >
          <Row style={{ direction: "horizontal", align: "center", gap: 7, minW: 0 }}>
            <Show when={() => Boolean(tab.icon) && props.renderIcon !== undefined}>
              {props.renderIcon ? props.renderIcon(tab) : null}
            </Show>
            <Show when={() => !(tab.pinned === true && tab.icon !== undefined && props.renderIcon !== undefined)}>
              <Text style={props.titleStyle}>{tab.title}</Text>
            </Show>
            <Show when={() => Boolean(tab.dirty)}>
              <Box accessHidden style={dirtyBoxStyle} />
            </Show>
          </Row>
        </ButtonBase>
        <Show when={() => !fromMenu && props.closable !== false && tab.closable !== false && tab.pinned !== true}>
          <ButtonBase
            label={() => closeLabel() + " " + tab.title}
            role="button"
            disabled={props.disabled}
            style={closeStyle}
            onClick={() => requestClose(tab)}
          >
            {props.renderCloseIcon ? props.renderCloseIcon() : <Text style={{ noWrap: true }}>×</Text>}
          </ButtonBase>
        </Show>
      </Row>
    );
  };

  if (barLayout) {
    const barScrollStyle: StyleSpec = {
      grow: 1,
      minW: 0,
      minH: 0,
      overflow: "scrollX",
    };
    const barStyle = props.style;
    return (
      <Column style={{ w: "fill", minW: 0, gap: 0, align: "start" }} hidden={props.hidden} key={props.key}>
        <Row
          label={props.label !== undefined ? label() : undefined}
          style={barStyle !== undefined ? barStyle : { w: "fill", minW: 0 }}
        >
          <ScrollView
            keepScrollbars={!props.hideScrollbars}
            scrollbars={!props.hideScrollbars}
            fadeEdges={props.fadeEdges}
            style={props.scrollStyle !== undefined ? props.scrollStyle : barScrollStyle}
          >
            <Row
              role="tablist"
              label={props.label !== undefined ? label() : undefined}
              orientation="horizontal"
              focusGroup="horizontal"
              onKeyDown={listKeyDown}
              style={listStyle}
            >
              <For each={() => visibleTabs()} key={(tab: DocumentTab) => tab.id}>
                {(tab: DocumentTab) => tabCell(tab, false)}
              </For>
            </Row>
          </ScrollView>
          <Show when={() => canRestore() && props.closable !== false}>
            <ButtonBase
              label={reopenLabel}
              role="button"
              tooltip={reopenLabel()}
              description={reopenLabel()}
              disabled={props.disabled}
              style={props.reopenStyle !== undefined ? props.reopenStyle : props.addStyle}
              onClick={restoreLast}
            >
              {props.renderReopenIcon ? props.renderReopenIcon() : <Text style={{ noWrap: true }}>↺</Text>}
            </ButtonBase>
          </Show>
          <Show when={() => hiddenTabs().length > 0}>
            <ButtonBase
              label={overflowLabel}
              role="button"
              accessExpanded={() => overflowOpen.get()}
              disabled={props.disabled}
              style={props.overflowStyle}
              onClick={() => overflowOpen.set(!overflowOpen.get())}
            >
              {props.renderOverflowIcon ? props.renderOverflowIcon() : <Text style={{ noWrap: true }}>?</Text>}
            </ButtonBase>
          </Show>
          <Show when={() => Boolean(props.addable)}>
            <ButtonBase
              label={addLabel}
              role="button"
              disabled={props.disabled}
              style={props.addStyle}
              onClick={addTab}
            >
              {props.renderAddIcon ? props.renderAddIcon() : <Text style={{ noWrap: true }}>+</Text>}
            </ButtonBase>
          </Show>
        </Row>
        <Show when={() => overflowOpen.get() && hiddenTabs().length > 0}>
          <Column style={mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, gap: 2 }), props.menuStyle)}>
            <For each={() => hiddenTabs()} key={(tab: DocumentTab) => tab.id}>
              {(tab: DocumentTab) => tabCell(tab, true)}
            </For>
          </Column>
        </Show>
        {props.renderPrompt ? props.renderPrompt(promptState) : null}
      </Column>
    );
  }

  return (
    <Column
      role="region"
      label={label}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        role="tablist"
        label={label}
        orientation="horizontal"
        focusGroup="horizontal"
        onKeyDown={listKeyDown}
        style={listStyle}
      >
        <For each={() => visibleTabs()} key={(tab: DocumentTab) => tab.id}>
          {(tab: DocumentTab) => tabCell(tab, false)}
        </For>
        <Show when={() => Boolean(props.addable)}>
          <ButtonBase
            label={addLabel}
            role="button"
            disabled={props.disabled}
            style={props.addStyle}
            onClick={addTab}
          >
            {props.renderAddIcon ? props.renderAddIcon() : <Text style={{ noWrap: true }}>+</Text>}
          </ButtonBase>
        </Show>
        <Show when={() => hiddenTabs().length > 0}>
          <ButtonBase
            label={overflowLabel}
            role="button"
            accessExpanded={() => overflowOpen.get()}
            disabled={props.disabled}
            style={props.overflowStyle}
            onClick={() => overflowOpen.set(!overflowOpen.get())}
          >
            {props.renderOverflowIcon ? props.renderOverflowIcon() : <Text style={{ noWrap: true }}>?</Text>}
          </ButtonBase>
        </Show>
      </Row>
      <Show when={() => visibleTabs().length === 0}>
        <Text style={props.emptyStyle}>No open documents</Text>
      </Show>
      <Show when={() => overflowOpen.get() && hiddenTabs().length > 0}>
        <Column style={mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, gap: 2 }), props.menuStyle)}>
          <For each={() => hiddenTabs()} key={(tab: DocumentTab) => tab.id}>
            {(tab: DocumentTab) => tabCell(tab, true)}
          </For>
        </Column>
      </Show>
    </Column>
  );
}
