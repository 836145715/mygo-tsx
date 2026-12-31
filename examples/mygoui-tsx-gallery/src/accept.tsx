import { Column, Text, signal } from "@mygo-tsx/core";
import {
  ThemeProvider,
  UIArcButton,
  UIArcCheckbox,
  UIArcRadioGroup,
  UIArcSlider,
  UIArcSwitch,
  UIArcToggle,
  createAppearance,
  themedTokens,
} from "mygoui-tsx";

// Deterministic acceptance stage used by the headless state+motion harness
// (internal/visualaccept). Mirrors the mygoui v0.6.0 reference stage geometry:
// 420x160 root, padding 24, gap 12, start aligned, Neutral accent.
export default function AcceptStage(props: any = {}) {
  const component = String(props.component || "switch");
  const dark = Boolean(props.dark);
  const disabled = Boolean(props.disabled);
  const initialOff = props.initial === "off";
  const initialValue = props.value === undefined ? 50 : Number(props.value);
  const initialSelected = props.selected === "beta" ? "beta" : "alpha";
  const app = createAppearance({ dark, accent: "Neutral" });
  const t = () => themedTokens(app);
  const on = signal(!initialOff);
  const value = signal(initialValue);
  const selected = signal(initialSelected);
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
          h: 160,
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
        ) : null}
      </Column>
    </ThemeProvider>
  );
}
