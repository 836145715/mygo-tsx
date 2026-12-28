import { Box, Column, Row, Show, Text, signal as coreSignal } from "@mygo-tsx/core";
import type { Signal, StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessButton,
  HeadlessCheckbox,
  HeadlessCheckboxGroup,
  HeadlessRadioGroup,
  HeadlessSlider,
  HeadlessSwitch,
  HeadlessToggle,
  HeadlessToggleGroup,
  HeadlessToolbar,
  HeadlessTriStateCheckbox,
  Palette,
  alpha,
  type Appearance,
  type HeadlessCheckState,
  type HeadlessControlState,
  type HeadlessTriStateControlState,
  type HeadlessRadioRenderState,
} from "mygoui-tsx";

export interface ApiRow {
  name: string;
  type: string;
  defaultValue: string;
  description: string;
}

export interface KeyRow {
  keys: string;
  description: string;
}

export interface ControlMeta {
  summary: string;
  code: string;
  api: ApiRow[];
  keyboard: KeyRow[];
  accessibility: string;
  related: string[];
}

export interface GallerySignals {
  buttonSaved: Signal<boolean>;
  checkbox: Signal<boolean>;
  checkboxTri: Signal<HeadlessCheckState>;
  checkboxGroup: Signal<string[]>;
  switchOn: Signal<boolean>;
  togglePinned: Signal<boolean>;
  toggleGroupView: Signal<string>;
  radioDelivery: Signal<string>;
  sliderVolume: Signal<number>;
  toolbarBold: Signal<boolean>;
  toolbarItalic: Signal<boolean>;
}

export function createGallerySignals(): GallerySignals {
  return {
    buttonSaved: SignalFactory.boolean(false),
    checkbox: SignalFactory.boolean(true),
    checkboxTri: coreSignal<HeadlessCheckState>("mixed"),
    checkboxGroup: SignalFactory.strings(["Photos"]),
    switchOn: SignalFactory.boolean(true),
    togglePinned: SignalFactory.boolean(false),
    toggleGroupView: SignalFactory.string(""),
    radioDelivery: SignalFactory.string("Daily digest"),
    sliderVolume: SignalFactory.number(65),
    toolbarBold: SignalFactory.boolean(true),
    toolbarItalic: SignalFactory.boolean(false),
  };
}

const SignalFactory = {
  boolean: (v: boolean) => coreSignal(v),
  number: (v: number) => coreSignal(v),
  string: (v: string) => coreSignal(v),
  strings: (v: string[]) => coreSignal(v),
};

export const CONTROL_META: Record<string, ControlMeta> = {
  button: {
    summary: "Style a single action and respond to activation with OnClick.",
    code: [
      'import { HeadlessButton, Palette } from "mygoui-tsx";',
      "",
      "const saved = signal(false);",
      "",
      "<HeadlessButton",
      '  label={() => (saved.get() ? "Saved" : "Save draft")}',
      "  disabled={() => saved.get()}",
      "  onClick={() => saved.set(true)}",
      "  style={() => ({",
      "    h: 40, px: 18, gap: 8, radius: 20, fontWeight: 600,",
      "    bg: Palette(false, 'Violet').accent, fg: '#ffffff',",
      "    hover: { bg: Palette(false, 'Violet').accentStrong },",
      "    pressed: { scale: 0.97 }, disabled: { opacity: 0.45 },",
      "  })}",
      ">",
      '  <Icon svg={saved.get() ? CHECK : SAVE} />',
      "  <Text>{() => (saved.get() ? 'Saved' : 'Save draft')}</Text>",
      "</HeadlessButton>",
    ].join("\n"),
    api: [
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the button and follows reactive text." },
      { name: "disabled", type: "Reactive<boolean>", defaultValue: "false", description: "Prevents activation and removes the target from focus." },
      { name: "onClick", type: "(event) => void", defaultValue: "—", description: "Runs on click, Enter or Space." },
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "fit content", description: "Native semantic style props and declarative states." },
    ],
    keyboard: [{ keys: "Enter / Space", description: "Run the action." }],
    accessibility: "Give icon-only buttons an action name.",
    related: ["Button (UIArc)", "Toolbar", "Toggle"],
  },
  checkbox: {
    summary: "Bind a custom check mark to a boolean signal.",
    code: [
      '<HeadlessCheckbox checked={checked} label="Include attachments">',
      "  {(state) => (",
      "    <Box style={() => ({",
      "      w: 18, h: 18, radius: 5, borderWidth: 1,",
      "      borderColor: state.checked() ? accent : textMuted,",
      "      bg: state.checked() ? accent : 'transparent',",
      "    })}>",
      "      <Show when={state.checked}><Text>✓</Text></Show>",
      "    </Box>",
      "    <Text>Include attachments</Text>",
      "  )}",
      "</HeadlessCheckbox>",
    ].join("\n"),
    api: [
      { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Tracks the checked state (controlled, signal or uncontrolled)." },
      { name: "defaultChecked", type: "boolean", defaultValue: "false", description: "Initial value for uncontrolled usage." },
      { name: "mixed", type: "Reactive<boolean>", defaultValue: "false", description: "Exposes aria-checked=mixed; pair with HeadlessTriStateCheckbox." },
      { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives user edits; omitted signals update the passed Signal." },
      { name: "label", type: "Reactive<string>", defaultValue: "text", description: "Provides the accessible name." },
    ],
    keyboard: [{ keys: "Space / Enter", description: "Toggle the check mark." }],
    accessibility: "Use HeadlessTriStateCheckbox to announce a mixed selection.",
    related: ["Checkbox Group", "Switch", "Toggle"],
  },
  "checkbox-group": {
    summary: "Select individual items or change all visible items together.",
    code: [
      '<HeadlessCheckboxGroup',
      '  label="Backup" parentLabel="All files"',
      '  items={["Photos", "Videos", "Documents"].map(v => ({ value: v, label: v }))}',
      "  value={selected}",
      "  parentStyle={{ hover: { bg: surfaceHover } }}",
      "/>",
    ].join("\n"),
    api: [
      { name: "items", type: "HeadlessCheckboxOption[]", defaultValue: "—", description: "Keys and labels of the visible options." },
      { name: "value", type: "Reactive<string[]>", defaultValue: "uncontrolled", description: "Tracks selected keys in the visible list." },
      { name: "parentLabel", type: "string", defaultValue: '"All"', description: "Accessible name of the mixed-capable parent checkbox." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the role=group accessible name." },
      { name: "onChange", type: "(selected: string[]) => void", defaultValue: "—", description: "Receives selection changes including parent select-all." },
    ],
    keyboard: [{ keys: "Space / Enter", description: "Toggle the focused checkbox." }],
    accessibility: "Parent reports a mixed state for partial selection.",
    related: ["Checkbox", "Toggle Group", "Toolbar"],
  },
  switch: {
    summary: "Turn a setting on or off with a custom track and thumb.",
    code: [
      '<HeadlessSwitch checked={on} label="Auto-save drafts">',
      "  {(state) => (",
      "    <Row style={() => ({",
      "      w: 38, h: 22, p: 3, radius: 11,",
      "      justify: state.checked() ? 'end' : 'start',",
      "      bg: state.checked() ? accent : textMuted,",
      "    })}>",
      "      <Box style={() => ({ w: 16, h: 16, radius: 8,",
      "        bg: state.checked() ? accentText : background })} />",
      "    </Row>",
      "    <Text>Auto-save drafts</Text>",
      "  )}",
      "</HeadlessSwitch>",
    ].join("\n"),
    api: [
      { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Drives the switch state." },
      { name: "defaultChecked", type: "boolean", defaultValue: "false", description: "Initial value for uncontrolled usage." },
      { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives the new on/off value." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible name." },
    ],
    keyboard: [{ keys: "Space / Enter", description: "Change the setting." }],
    accessibility: "Keep the name stable as the value changes; role=switch reports on/off.",
    related: ["Checkbox", "Toggle"],
  },
  toggle: {
    summary: "Keep a button pressed until the next activation.",
    code: [
      '<HeadlessToggle checked={pinned} label="Pin note"',
      "  style={() => ({",
      "    bg: surfaceHover, px: 12, py: 7, radius: 8,",
      "    hover: { bg: surfacePressed },",
      "    checked: { bg: alpha(accent, 0.22) },",
      "  })}>",
      "  <Text>Pin note</Text>",
      "</HeadlessToggle>",
    ].join("\n"),
    api: [
      { name: "checked", type: "Reactive<boolean>", defaultValue: "uncontrolled", description: "Tracks whether the button is pressed." },
      { name: "onChange", type: "(checked: boolean) => void", defaultValue: "—", description: "Receives the new pressed state." },
      { name: "label", type: "Reactive<string>", defaultValue: "text", description: "Provides the accessible name." },
    ],
    keyboard: [{ keys: "Space / Enter", description: "Change the pressed state." }],
    accessibility: "Use a stable label so the pressed state (role=togglebutton) carries the change.",
    related: ["Toggle Group", "Button", "Toolbar"],
  },
  "toggle-group": {
    summary: "Combine related toggles with one keyboard entry point.",
    code: [
      '<HeadlessToggleGroup',
      '  label="Project view" mode="single"',
      '  items={["List", "Grid", "Board"].map(v => ({ value: v, label: v }))}',
      "  value={view}",
      "  itemStyle={() => ({",
      "    px: 12, py: 7, radius: 8,",
      "    hover: { bg: surfacePressed },",
      "    checked: { bg: alpha(accent, 0.22) },",
      "  })}",
      "/>",
    ].join("\n"),
    api: [
      { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Sets the navigation direction." },
      { name: "mode", type: '"single" | "multiple"', defaultValue: "single", description: "Single selection model or independent multi-selection." },
      { name: "value", type: "Reactive<string | string[]>", defaultValue: "uncontrolled", description: "Selected key(s)." },
      { name: "allowEmpty", type: "boolean", defaultValue: "false", description: "Whether a single-selection group may clear to empty." },
      { name: "items", type: "HeadlessToggleOption[]", defaultValue: "—", description: "Options for the toggles." },
    ],
    keyboard: [
      { keys: "Arrow keys · Home / End", description: "Move focus between toggles without changing selection." },
      { keys: "Space / Enter", description: "Toggle the focused item." },
    ],
    accessibility: "Give the group (role=group) a name describing the choice; each item is role=togglebutton.",
    related: ["Toggle", "Toolbar", "Radio Group"],
  },
  "radio-group": {
    summary: "Choose one value from a named set of options.",
    code: [
      '<HeadlessRadioGroup',
      '  label="Email digest" value={delivery}',
      '  items={["Daily digest", "Weekly digest", "No emails"].map(v => ({ value: v, label: v }))}',
      "  renderItem={(item, state) => (",
      "    <Box style={() => ({ w: 18, h: 18, radius: 9, p: 3, borderWidth: 1,",
      "      borderColor: state.selected() ? accent : textMuted })}>",
      "      <Show when={state.selected}>",
      "        <Box style={{ w: 10, h: 10, radius: 5, bg: accent }} />",
      "      </Show>",
      "    </Box>",
      "    <Text>{item.label}</Text>",
      "  )}",
      "/>",
    ].join("\n"),
    api: [
      { name: "value", type: "Reactive<string>", defaultValue: "uncontrolled", description: "Stores the selected key." },
      { name: "defaultValue", type: "string", defaultValue: '""', description: "Initial selection for uncontrolled usage." },
      { name: "items", type: "HeadlessRadioOption[]", defaultValue: "—", description: "Keys and accessible names of the choices." },
      { name: "renderItem", type: "(item, state) => unknown", defaultValue: "label text", description: "Custom radio mark and label." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the role=radiogroup accessible name." },
    ],
    keyboard: [{ keys: "Arrow keys · Home / End", description: "Move and select an option." }],
    accessibility: "Name each item as well as the group; radios use one Tab stop and arrow selection.",
    related: ["Toggle Group", "Switch", "Select (placeholder)"],
  },
  slider: {
    summary: "Drag a thumb along a track to adjust a numeric value.",
    code: [
      "<HeadlessSlider",
      '  label="Volume" value={volume}',
      "  min={0} max={100} step={1}",
      "  format={(v) => Math.round(v) + '%'}",
      "/>",
    ].join("\n"),
    api: [
      { name: "value", type: "Reactive<number>", defaultValue: "min / 0", description: "Tracks the current value." },
      { name: "min / max", type: "number", defaultValue: "0 / 100", description: "Inclusive range bounds." },
      { name: "step", type: "number", defaultValue: "0", description: "Step increment; 0 uses range/100 for keyboard steps." },
      { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Track axis." },
      { name: "format", type: "(value: number) => string", defaultValue: "String(value)", description: "Formats the visible value text." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Provides the accessible slider name." },
    ],
    keyboard: [
      { keys: "Arrow keys", description: "Adjust the value by one step." },
      { keys: "Page Up / Page Down", description: "Adjust by a larger step." },
      { keys: "Home / End", description: "Move to the minimum or maximum." },
    ],
    accessibility: "Include the unit in the label or value text; role=slider exposes min/max/now.",
    related: ["Progress (placeholder)", "Meter (placeholder)", "Toggle Group"],
  },
  toolbar: {
    summary: "Group actions and toggles into a keyboard-navigable row.",
    code: [
      '<HeadlessToolbar label="Text formatting"',
      "  style={{ gap: 4, p: 4, radius: 12, bg: surfaceHover }}>",
      '  <HeadlessToggle checked={bold} label="Bold">',
      "    <Text>Bold</Text>",
      "  </HeadlessToggle>",
      '  <HeadlessToggle checked={italic} label="Italic">',
      "    <Text>Italic</Text>",
      "  </HeadlessToggle>",
      '  <HeadlessButton label="Clear" onClick={clear}>',
      "    <Text>Clear</Text>",
      "  </HeadlessButton>",
      "</HeadlessToolbar>",
    ].join("\n"),
    api: [
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Names the role=toolbar container." },
      { name: "orientation", type: '"horizontal" | "vertical"', defaultValue: "horizontal", description: "Arrow-key navigation axis and layout direction." },
      { name: "disabled", type: "Reactive<boolean>", defaultValue: "false", description: "Disables every control inside the toolbar." },
      { name: "noLoop", type: "boolean", defaultValue: "false", description: "Accepted for parity; MyGo FocusGroup currently wraps." },
    ],
    keyboard: [{ keys: "Arrow keys · Home / End", description: "Move between tools; Tab enters and leaves once." }],
    accessibility: "Name individual tools by the action they perform; role=toolbar exposes a single Tab stop.",
    related: ["Button", "Toggle", "Toggle Group"],
  },
};

function previewTokens(app: Appearance) {
  const t = () => Palette(app.dark.get(), app.accent.get());
  const reduce = () => app.reduceMotion.get();
  return { t, reduce };
}

export function renderControlPreview(
  pageId: string,
  signals: GallerySignals,
  app: Appearance
): unknown {
  const { t, reduce } = previewTokens(app);
  const bodyStyle = () => ({ fg: t().textSecondary, fontSize: 13 });
  const stateStyle = () => ({ fg: t().textMuted, fontSize: 12 });
  const rowWrap = () => ({
    direction: "horizontal" as const,
    align: "center" as const,
    justify: "center" as const,
    gap: 12,
    w: "fill" as const,
    p: 16,
    minH: 160,
  });

  switch (pageId) {
    case "button": {
      const face = (): StyleSpec => ({
        h: 40,
        px: 18,
        py: 0,
        gap: 8,
        radius: 20,
        minW: 130,
        justify: "center",
        fontWeight: 600,
        borderWidth: 0,
        bg: t().accent,
        fg: t().accentForeground,
        hover: { bg: t().accentStrong },
        pressed: { scale: reduce() ? 1 : 0.97 },
        disabled: { opacity: 0.45, bg: t().surfaceMuted, fg: t().textMuted },
        animate: { spring: "snappy", colors: true, pose: true, opacity: true },
      });
      const undo = (): StyleSpec => ({
        h: 40,
        px: 18,
        py: 0,
        gap: 8,
        radius: 9,
        borderWidth: 0,
        fontWeight: 600,
        bg: t().surfaceHover,
        fg: t().foreground,
        hover: { bg: t().surfacePressed },
        pressed: { scale: reduce() ? 1 : 0.97 },
        animate: { spring: "snappy", colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <Row style={rowWrap}>
            <HeadlessButton
              label={() => (signals.buttonSaved.get() ? "Saved" : "Save draft")}
              disabled={() => signals.buttonSaved.get()}
              style={face}
              onClick={() => signals.buttonSaved.set(true)}
            >
              <Text
                style={() => ({ fg: t().accentForeground, fontSize: 16, noWrap: true })}
                accessHidden
              >
                {() => (signals.buttonSaved.get() ? "✓" : "↓")}
              </Text>
              <Text
                style={() => ({ fg: t().accentForeground, noWrap: true })}
              >
                {() => (signals.buttonSaved.get() ? "Saved" : "Save draft")}
              </Text>
            </HeadlessButton>
            <HeadlessButton
              label="Undo"
              style={undo}
              onClick={() => signals.buttonSaved.set(false)}
            >
              <Text style={{ fg: t().foreground, fontSize: 15, noWrap: true }} accessHidden>
                ↺
              </Text>
              <Text style={{ fg: t().foreground, noWrap: true }}>Undo</Text>
            </HeadlessButton>
          </Row>
          <Text style={stateStyle}>
            {() => "saved: " + (signals.buttonSaved.get() ? "yes" : "no")}
          </Text>
        </Column>
      );
    }

    case "checkbox": {
      const rowStyle = (): StyleSpec => ({
        direction: "horizontal" as const,
        align: "center" as const,
        gap: 9,
        p: 7,
        px: 9,
        radius: 8,
        w: "fit" as const,
        alignSelf: "start" as const,
        hover: { bg: t().surfaceHover },
        animate: { colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessCheckbox
            label="Include attachments"
            checked={signals.checkbox}
            style={rowStyle}
            children={(state: HeadlessControlState) => (
              <>
                <Box
                  label="checkbox-box"
                  style={() => ({
                    w: 18,
                    h: 18,
                    radius: 5,
                    align: "center",
                    justify: "center",
                    shrink: 0,
                    borderWidth: 1,
                    borderColor: state.checked() ? t().accent : t().textMuted,
                    bg: state.checked() ? t().accent : "#00000000",
                    animate: { spring: "snappy", colors: true, pose: true },
                  })}
                >
                  <Show when={() => state.checked()}>
                    <Text
                      style={() => ({
                        fg: t().accentForeground,
                        fontSize: 12,
                        fontWeight: 700,
                        noWrap: true,
                        enter: { scale: 0.6, opacity: 0 },
                        animate: {
                          duration: reduce() ? 0 : 160,
                          easing: "easeOut",
                          opacity: true,
                          pose: true,
                        },
                      })}
                      accessHidden
                    >
                      ✓
                    </Text>
                  </Show>
                </Box>
                <Text style={{ noWrap: true }}>Include attachments</Text>
              </>
            )}
          />
          <Text style={stateStyle}>
            {() => "checkbox: " + (signals.checkbox.get() ? "on" : "off")}
          </Text>
          <HeadlessTriStateCheckbox
            label="Partial selection"
            state={signals.checkboxTri}
            style={rowStyle}
            children={(state: HeadlessTriStateControlState) => (
              <>
                <Box
                  label="tristate-box"
                  style={() => ({
                    w: 18,
                    h: 18,
                    radius: 5,
                    align: "center",
                    justify: "center",
                    shrink: 0,
                    borderWidth: 1,
                    borderColor: state.mixed() || state.checked() ? t().accent : t().textMuted,
                    bg: state.mixed() || state.checked() ? t().accent : "#00000000",
                    animate: { colors: true },
                  })}
                >
                  <Show when={() => state.checked() || state.mixed()}>
                    <Text
                      style={{ fg: t().accentForeground, fontSize: 12, fontWeight: 700, noWrap: true }}
                      accessHidden
                    >
                      {() => (state.mixed() ? "−" : "✓")}
                    </Text>
                  </Show>
                </Box>
                <Text style={{ noWrap: true }}>Partial selection</Text>
              </>
            )}
          />
          <Text style={stateStyle}>
            {() => "tri-state: " + signals.checkboxTri.get()}
          </Text>
        </Column>
      );
    }

    case "checkbox-group": {
      const items = [
        { value: "Photos", label: "Photos" },
        { value: "Videos", label: "Videos" },
        { value: "Documents", label: "Documents" },
      ];
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessCheckboxGroup
            label="Backup"
            parentLabel="All files"
            items={items}
            value={signals.checkboxGroup}
            parentStyle={() => ({
              hover: { bg: t().surfaceHover },
              animate: { colors: true, pose: true },
            })}
            itemStyle={() => ({
              hover: { bg: t().surfaceHover },
              animate: { colors: true, pose: true },
            })}
          />
          <Text style={stateStyle}>
            {() => {
              const sel = signals.checkboxGroup.get();
              return "selection: " + (sel.length ? sel.join(",") : "(none)");
            }}
          </Text>
        </Column>
      );
    }

    case "switch": {
      const rootStyle = (): StyleSpec => ({
        direction: "horizontal" as const,
        align: "center" as const,
        gap: 9,
        p: 7,
        px: 9,
        radius: 8,
        w: "fit" as const,
        alignSelf: "start" as const,
        hover: { bg: t().surfaceHover },
        animate: { colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessSwitch
            label="Auto-save drafts"
            checked={signals.switchOn}
            style={rootStyle}
            children={(state: HeadlessControlState) => (
              <>
                <Row
                  label="switch-track"
                  style={() => ({
                    direction: "horizontal",
                    align: "center",
                    justify: state.checked() ? "end" : "start",
                    w: 38,
                    h: 22,
                    p: 3,
                    radius: 11,
                    shrink: 0,
                    bg: state.checked() ? t().accent : t().textMuted,
                    animate: { spring: "snappy", colors: true, pose: true, position: true },
                  })}
                >
                  <Box
                    style={() => ({
                      w: 16,
                      h: 16,
                      radius: 8,
                      bg: state.checked() ? t().accentForeground : t().background,
                      animate: {
                        duration: reduce() ? 0 : 160,
                        easing: "easeOut",
                        oklab: true,
                        colors: true,
                        pose: true,
                      },
                    })}
                  />
                </Row>
                <Text style={{ noWrap: true }}>Auto-save drafts</Text>
              </>
            )}
          />
          <Text style={stateStyle}>
            {() => "switch: " + (signals.switchOn.get() ? "on" : "off")}
          </Text>
        </Column>
      );
    }

    case "toggle": {
      const toggleStyle = (): StyleSpec => ({
        px: 12,
        py: 7,
        radius: 8,
        w: "fit" as const,
        alignSelf: "start" as const,
        borderWidth: 0,
        bg: t().surfaceHover,
        fg: t().foreground,
        hover: { bg: t().surfacePressed },
        pressed: { scale: reduce() ? 1 : 0.98 },
        checked: { bg: alpha(t().accent, 0.22) },
        animate: { spring: "snappy", colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessToggle
            label="Pin note"
            checked={signals.togglePinned}
            style={toggleStyle}
          >
            <Text style={{ noWrap: true }}>Pin note</Text>
          </HeadlessToggle>
          <Text style={stateStyle}>
            {() => "toggle: " + (signals.togglePinned.get() ? "on" : "off")}
          </Text>
        </Column>
      );
    }

    case "toggle-group": {
      const items = [
        { value: "List", label: "List" },
        { value: "Grid", label: "Grid" },
        { value: "Board", label: "Board" },
      ];
      const groupStyle = (): StyleSpec => ({
        direction: "horizontal" as const,
        align: "center" as const,
        alignSelf: "start" as const,
        gap: 4,
        p: 4,
        radius: 12,
        w: "fit" as const,
        bg: t().surfaceHover,
        animate: { colors: true },
      });
      const itemStyle = (): StyleSpec => ({
        px: 12,
        py: 7,
        radius: 8,
        w: "fit" as const,
        borderWidth: 0,
        bg: "#00000000",
        fg: t().foreground,
        hover: { bg: t().surfacePressed },
        checked: { bg: alpha(t().accent, 0.22) },
        animate: { spring: "snappy", colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessToggleGroup
            label="Project view"
            mode="single"
            orientation="horizontal"
            items={items}
            value={signals.toggleGroupView}
            style={groupStyle}
            itemStyle={itemStyle}
          />
          <Text style={stateStyle}>
            {() => "view: " + (signals.toggleGroupView.get() || "none")}
          </Text>
        </Column>
      );
    }

    case "radio-group": {
      const items = [
        { value: "Daily digest", label: "Daily digest" },
        { value: "Weekly digest", label: "Weekly digest" },
        { value: "No emails", label: "No emails" },
      ];
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessRadioGroup
            label="Email digest"
            items={items}
            value={signals.radioDelivery}
            style={() => ({
              direction: "vertical",
              alignSelf: "start",
              gap: 0,
            })}
            itemStyle={() => ({
              direction: "horizontal",
              align: "center",
              gap: 9,
              p: 7,
              px: 9,
              radius: 8,
              w: "fit",
              hover: { bg: t().surfaceHover },
              animate: { colors: true, pose: true },
            })}
            renderItem={(item, state: HeadlessRadioRenderState) => (
              <>
                <Box
                  style={() => ({
                    w: 18,
                    h: 18,
                    radius: 9,
                    p: 3,
                    align: "center",
                    justify: "center",
                    shrink: 0,
                    borderWidth: 1,
                    borderColor: state.selected() ? t().accent : t().textMuted,
                    animate: { spring: "snappy", colors: true, pose: true },
                  })}
                >
                  <Show when={() => state.selected()}>
                    <Box
                      style={() => ({
                        w: 10,
                        h: 10,
                        radius: 5,
                        bg: t().accent,
                        enter: { scale: 0.5, opacity: 0 },
                        exit: { scale: 0.5, opacity: 0 },
                        animate: {
                          spring: "snappy",
                          opacity: true,
                          pose: true,
                          exitDuration: reduce() ? 0 : 160,
                          exitEasing: "easeOut",
                        },
                      })}
                    />
                  </Show>
                </Box>
                <Text style={{ noWrap: true }}>{item.label}</Text>
              </>
            )}
          />
          <Text style={stateStyle}>
            {() => "digest: " + (signals.radioDelivery.get() || "(none)")}
          </Text>
        </Column>
      );
    }

    case "slider": {
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessSlider
            label="Volume"
            value={signals.sliderVolume}
            min={0}
            max={100}
            step={1}
            format={(v: number) => Math.round(v) + "%"}
            style={() => ({ w: "fill", maxW: 360, px: 10, gap: 8 })}
          />
          <Text style={stateStyle}>
            {() => "volume: " + Math.round(signals.sliderVolume.get()) + "%"}
          </Text>
        </Column>
      );
    }

    case "toolbar": {
      const barStyle = (): StyleSpec => ({
        direction: "horizontal" as const,
        align: "center" as const,
        alignSelf: "start" as const,
        gap: 4,
        p: 4,
        radius: 12,
        w: "fit" as const,
        bg: t().surfaceHover,
        animate: { colors: true },
      });
      const itemStyle = (): StyleSpec => ({
        px: 12,
        py: 7,
        radius: 8,
        w: "fit" as const,
        borderWidth: 0,
        bg: "#00000000",
        fg: t().foreground,
        hover: { bg: t().surfacePressed },
        checked: { bg: alpha(t().accent, 0.22) },
        animate: { spring: "snappy", colors: true, pose: true },
      });
      return (
        <Column style={() => ({ w: "fill", gap: 12, p: 16 })}>
          <HeadlessToolbar label="Text formatting" style={barStyle}>
            <HeadlessToggle
              label="Bold"
              checked={signals.toolbarBold}
              style={itemStyle}
            >
              <Text style={{ noWrap: true }}>Bold</Text>
            </HeadlessToggle>
            <HeadlessToggle
              label="Italic"
              checked={signals.toolbarItalic}
              style={itemStyle}
            >
              <Text style={{ noWrap: true }}>Italic</Text>
            </HeadlessToggle>
            <HeadlessButton
              label="Clear"
              style={itemStyle}
              onClick={() => {
                signals.toolbarBold.set(false);
                signals.toolbarItalic.set(false);
              }}
            >
              <Text style={{ noWrap: true }}>Clear</Text>
            </HeadlessButton>
          </HeadlessToolbar>
          <Text style={() =>
              ({
                px: 8,
                fontSize: 18,
                noWrap: false,
                fontWeight: signals.toolbarBold.get() ? 700 : 400,
                italic: signals.toolbarItalic.get(),
                animate: { colors: true },
              } as any)
            }
          >
            Field notes
          </Text>
          <Text style={stateStyle}>
            {() =>
              "format: bold, " +
              (signals.toolbarBold.get() ? "on" : "off") +
              " / italic, " +
              (signals.toolbarItalic.get() ? "on" : "off")
            }
          </Text>
        </Column>
      );
    }

    default:
      return (
        <Column style={() => ({ p: 16 })}>
          <Text style={bodyStyle}>Unknown Controls page.</Text>
        </Column>
      );
  }
}
