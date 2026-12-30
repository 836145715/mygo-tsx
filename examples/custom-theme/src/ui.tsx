import { Box, Column, Row, Text, signal } from "@mygo-tsx/core";
import { ThemeProvider, ThemeScope } from "./theme";
import { SessionContext } from "./session";
import {
  AccentButton,
  ClickMeter,
  MotionShowcase,
  Panel,
  ThemeSummary,
  TokenSwatch,
} from "./components";

const accentCycle = ["#2563eb", "#db2777", "#16a34a"];

export default function App() {
  const dark = signal(false);
  const accentIndex = signal(0);
  const expanded = signal(false);
  const clicks = signal(0);
  const lastAction = signal("idle");

  return (
    <ThemeProvider
      mode={() => (dark.get() ? "night" : "day")}
      accent={() => accentCycle[accentIndex.get() % accentCycle.length]}
      spacing={10}
    >
      <Column
        label="custom-theme-root"
        style={{ p: 16, gap: 12, bg: "background", w: "fill" }}
      >
        <Text style={{ fontSize: 18, fg: "text" }}>
          Custom theme on @mygo-tsx/core
        </Text>
        <ThemeSummary label="root-summary" />
        <Panel label="root-panel">
          <Row style={{ gap: 8, align: "center" }}>
            <TokenSwatch label="root-surface" token="surface" />
            <TokenSwatch label="root-accent" token="accent" />
            <Box label="native-surface" style={{ w: 36, h: 20, radius: 4, bg: "surface" }} />
            <Box label="native-accent" style={{ w: 36, h: 20, radius: 4, bg: "accent" }} />
          </Row>
          <Row style={{ gap: 8, align: "center" }}>
            <AccentButton label="Toggle theme" onClick={() => dark.update((value) => !value)}>
              Toggle theme
            </AccentButton>
            <AccentButton
              label="Next accent"
              onClick={() => accentIndex.update((value) => value + 1)}
            >
              Next accent
            </AccentButton>
          </Row>
          <ThemeScope
            tokens={() => ({
              surface: dark.get() ? "#20243a" : "#fff7ed",
              tag: "scope",
              radius: 6,
            })}
            spacing={6}
          >
            <Panel label="scope-panel">
              <ThemeSummary label="scope-summary" />
              <Row style={{ gap: 8, align: "center" }}>
                <TokenSwatch label="scope-surface" token="surface" />
                <Box
                  label="scope-native-surface"
                  style={{ w: 36, h: 20, radius: 4, bg: "surface" }}
                />
              </Row>
            </Panel>
          </ThemeScope>
          <SessionContext.Provider
            value={() => ({ clicks: clicks.get(), lastAction: lastAction.get() })}
          >
            <Row style={{ gap: 8, align: "center" }}>
              <AccentButton
                label="Count click"
                onClick={() => {
                  clicks.update((value) => value + 1);
                  lastAction.set("count");
                }}
              >
                Count click
              </AccentButton>
              <ClickMeter />
            </Row>
          </SessionContext.Provider>
          <MotionShowcase wide={() => expanded.get()} warm={() => expanded.get()} />
          <AccentButton label="Toggle motion" onClick={() => expanded.update((value) => !value)}>
            Toggle motion
          </AccentButton>
        </Panel>
      </Column>
    </ThemeProvider>
  );
}
