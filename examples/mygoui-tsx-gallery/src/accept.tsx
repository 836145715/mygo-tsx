import { Column, Text, signal } from "@mygo-tsx/core";
import {
  ThemeProvider,
  UIArcButton,
  UIArcCheckbox,
  UIArcDecimalInput,
  UIArcInput,
  UIArcNumberInput,
  UIArcPasswordField,
  UIArcRadioGroup,
  UIArcSearchInput,
  UIArcSlider,
  UIArcSwitch,
  UIArcTextArea,
  UIArcToggle,
  createAppearance,
  themedTokens,
} from "mygoui-tsx";

// Deterministic acceptance stage used by the headless state+motion harness
// (internal/visualaccept). Mirrors the mygoui v0.6.0 reference stage geometry:
// 420x160 root for controls, 420x200 for input-family stages (text area/error
// text needs room), padding 24, gap 12, start aligned, Neutral accent.
const TALL_COMPONENTS = [
  "text-input",
  "search-input",
  "password-input",
  "text-area",
  "number-input",
  "decimal-input",
];

export default function AcceptStage(props: any = {}) {
  const component = String(props.component || "switch");
  const dark = Boolean(props.dark);
  const disabled = Boolean(props.disabled);
  const invalid = Boolean(props.invalid);
  const initialOff = props.initial === "off";
  const tall = TALL_COMPONENTS.includes(component);
  const initialValue =
    props.value === undefined
      ? component === "number-input"
        ? 20
        : 50
      : Number(props.value);
  const initialText =
    props.text === undefined
      ? component === "decimal-input"
        ? "49.50"
        : ""
      : String(props.text);
  const initialSelected = props.selected === "beta" ? "beta" : "alpha";
  const app = createAppearance({ dark, accent: "Neutral" });
  const t = () => themedTokens(app);
  const on = signal(!initialOff);
  const value = signal(initialValue);
  const text = signal(initialText);
  const selected = signal(initialSelected);
  // Some UIArc input props omit `invalid` from their declared props type even
  // though the headless wrappers forward generic ARIA props at runtime.
  const invalidProp: any = invalid ? { invalid: true } : {};
  const radioItems = [
    { value: "alpha", label: "Alpha" },
    { value: "beta", label: "Beta" },
  ];
  return (
    <ThemeProvider appearance={app}>
      <Column
        label="accept-root"
        style={() => ({
          w: 420,
          h: tall ? 200 : 160,
          minW: 0,
          minH: 0,
          p: 24,
          gap: 12,
          align: "start",
          bg: t().background,
        })}
      >
        {component === "switch" ? (
          <>
            <UIArcSwitch
              label="Accept switch"
              checked={on}
              disabled={disabled}
            />
            <Text>{() => "switch: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "slider" ? (
          <>
            <UIArcSlider
              label="Accept slider"
              value={value}
              min={0}
              max={100}
              step={1}
              disabled={disabled}
              style={{ w: 260, h: 28 }}
            />
            <Text>{() => "value: " + Math.round(value.get())}</Text>
          </>
        ) : component === "button" ? (
          <UIArcButton
            label="Accept button"
            text="Accept button"
            variant="primary"
            disabled={disabled}
          />
        ) : component === "checkbox" ? (
          <>
            <UIArcCheckbox
              label="Accept checkbox"
              checked={on}
              disabled={disabled}
            />
            <Text>{() => "checkbox: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "toggle" ? (
          <>
            <UIArcToggle
              label="Accept toggle"
              checked={on}
              disabled={disabled}
            />
            <Text>{() => "toggle: " + (on.get() ? "on" : "off")}</Text>
          </>
        ) : component === "radiogroup" ? (
          <>
            <UIArcRadioGroup
              label="Accept radio group"
              items={radioItems}
              value={selected}
              disabled={disabled}
            />
            <Text>{() => "radio: " + selected.get()}</Text>
          </>
        ) : component === "text-input" ? (
          <>
            <UIArcInput
              label="Accept text input"
              placeholder="Type here"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "value: " + text.get()}</Text>
          </>
        ) : component === "search-input" ? (
          <>
            <UIArcSearchInput
              label="Accept search input"
              placeholder="Search..."
              clearLabel="Clear"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "search: " + text.get()}</Text>
          </>
        ) : component === "password-input" ? (
          <>
            <UIArcPasswordField
              label="Accept password input"
              placeholder="Password"
              toggleLabel="Show password"
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "password: " + text.get().length}</Text>
          </>
        ) : component === "text-area" ? (
          <>
            <UIArcTextArea
              label="Accept text area"
              placeholder="Write here..."
              value={text}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "text: " + text.get()}</Text>
          </>
        ) : component === "number-input" ? (
          <>
            <UIArcNumberInput
              label="Accept number input"
              value={value}
              min={0}
              max={100}
              step={5}
              disabled={disabled}
              {...invalidProp}
              style={{ w: 260 }}
            />
            <Text>{() => "number: " + Math.round(value.get())}</Text>
          </>
        ) : component === "decimal-input" ? (
          <>
            <UIArcDecimalInput
              label="Accept decimal input"
              value={text}
              min="0.00"
              max="100.00"
              step="1.00"
              prefix="$"
              disabled={disabled}
              invalid={invalid}
              style={{ w: 260 }}
            />
            <Text>{() => "amount: " + text.get()}</Text>
          </>
        ) : null}
      </Column>
    </ThemeProvider>
  );
}
