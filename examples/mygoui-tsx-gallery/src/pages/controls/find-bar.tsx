import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessFindBar, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const SOURCE =
  "Workspace settings sync the workspace theme and workspace shortcuts. Search the workspace to jump between workspace files.";

export default defineControlPage({
  summary: "Search text with live match counts, next/previous cycling and close.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessFindBar } from "mygoui-tsx";',
    "",
    'const open = signal(true);',
    "",
    '<HeadlessFindBar open={open} text={source} defaultQuery="workspace"',
    '  onNext={highlight} onClose={() => open.set(false)} />',
  ].join("\n"),
  api: [
    { name: "query / defaultQuery", type: "Reactive<string> / string", defaultValue: "''", description: "Search text; match counts update as it changes." },
    { name: "text / matchCount", type: "Reactive<string> / Reactive<number>", defaultValue: "— / 0", description: "Derive matches from text or supply an explicit count." },
    { name: "open / onOpenChange", type: "Reactive<boolean> / (open) => void", defaultValue: "true", description: "Toggle find bar visibility." },
    { name: "onNext / onPrevious / onClose", type: "(query, active, total) => void / () => void", defaultValue: "—", description: "Reports match stepping and close requests." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus between the input, counter and step/close buttons." },
    { keys: "Enter", description: "Type in the native input; buttons activate with Enter/Space." },
  ],
  accessibility: "The bar is a named role=search landmark; the input is labelled Find, the match count is a labelled status region, and previous/next/close buttons are disabled when no matches exist.",
  related: ["Search Input", "Keyboard Hint", "Find bar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const open = signal(true);
  const last = signal("none");
  return (
    <Column style={{ w: "fill", maxW: 540, gap: 10, align: "start" }}>
      <HeadlessFindBar
        label="Find"
        open={open}
        text={SOURCE}
        defaultQuery="workspace"
        placeholder="Find in document..."
        onNext={() => last.set("next")}
        onPrevious={() => last.set("previous")}
        onClose={() => last.set("close")}
        style={() => ({
          w: "fill",
          minW: 0,
          p: 6,
          gap: 6,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        inputStyle={() => ({
          w: 190,
          minW: 120,
          h: 32,
          minH: 32,
          px: 9,
          radius: 8,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().background,
          fg: t().foreground,
          placeholderColor: t().textMuted,
          fontSize: 12,
          cursor: "text",
          focused: { borderColor: t().foreground },
        })}
        counterStyle={() => ({ fg: t().textMuted, fontSize: 12, fontFeatures: "tnum", noWrap: true })}
        buttonStyle={() => ({
          w: 28,
          h: 28,
          minW: 28,
          minH: 28,
          px: 0,
          py: 0,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          cursor: "pointer",
          hover: { bg: t().surfaceHover, fg: t().foreground },
          disabled: { opacity: 0.4, cursor: "default" },
        })}
        closeStyle={() => ({
          w: 28,
          h: 28,
          minW: 28,
          minH: 28,
          px: 0,
          py: 0,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          cursor: "pointer",
          hover: { bg: t().surfaceHover, fg: t().foreground },
        })}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Open find bar"
          text="Open find bar"
          variant="ghost"
          size="small"
          onClick={() => open.set(true)}
        />
        <Text style={stateStyle}>
          {() => "find: " + (open.get() ? "open" : "closed") + " / last " + last.get()}
        </Text>
      </Row>
    </Column>
  );
});
