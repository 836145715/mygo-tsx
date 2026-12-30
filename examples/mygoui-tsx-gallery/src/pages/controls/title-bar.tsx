import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessTitleBar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Render window-like chrome whose controls report minimize, maximize and close intent.",
  code: [
    'import { HeadlessTitleBar } from "mygoui-tsx";',
    "",
    '<HeadlessTitleBar title="Acme Studio" subtitle="workspace.tsx"',
    '  onMinimize={onMin} onMaximize={onMax} onClose={onClose} />',
  ].join("\n"),
  api: [
    { name: "title / subtitle", type: "Reactive<string>", defaultValue: "—", description: "Window title and optional context line." },
    { name: "leading / trailing", type: "unknown", defaultValue: "—", description: "Optional slots before and after the title." },
    { name: "showWindowControls", type: "boolean", defaultValue: "true", description: "Show minimize/maximize/close buttons." },
    { name: "onMinimize / onMaximize / onClose", type: "() => void", defaultValue: "—", description: "Emit window-control intent to the host." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across leading, trailing and window control buttons." },
    { keys: "Enter / Space", description: "Activate the focused window control button." },
  ],
  accessibility: "The bar uses the banner role and a named region; each window control is a labelled button (Minimize/Maximize/Close window) and does not touch real OS windows.",
  related: ["Title bar (UIArc)", "Scaffold (UIArc)", "Workspace"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const last = signal("ready");
  return (
    <Column style={{ w: "fill", maxW: 520, gap: 10, align: "start" }}>
      <HeadlessTitleBar
        label="Editor window title bar"
        title="Acme Studio"
        subtitle="workspace.tsx"
        leading={
          <Text style={() => ({ fg: t().accent, fontSize: 12, fontWeight: 600, noWrap: true })}>
            Acme
          </Text>
        }
        trailing={
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>Desktop</Text>
        }
        onMinimize={() => last.set("minimize")}
        onMaximize={() => last.set("maximize")}
        onClose={() => last.set("close")}
        style={() => ({
          w: "fill",
          h: 38,
          minH: 38,
          px: 10,
          py: 0,
          gap: 8,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}
        subtitleStyle={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}
        controlStyle={() => ({
          w: 26,
          h: 26,
          minW: 26,
          minH: 26,
          px: 0,
          py: 0,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          cursor: "pointer",
          hover: { bg: t().surfaceHover, fg: t().foreground },
        })}
        closeControlStyle={() => ({
          w: 26,
          h: 26,
          minW: 26,
          minH: 26,
          px: 0,
          py: 0,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          cursor: "pointer",
          hover: { bg: t().danger, fg: t().accentForeground },
        })}
      />
      <Text style={stateStyle}>{() => "titlebar: " + last.get()}</Text>
    </Column>
  );
});
