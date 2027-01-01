import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessSearchTokens, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Filter with removable search tokens committed from the query field.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessSearchTokens } from "mygoui-tsx";',
    "",
    'const tokens = signal(["docs", "api"]);',
    "",
    "<HeadlessSearchTokens",
    '  label="Search tokens"',
    "  tokens={tokens}",
    '  placeholder="Add a token..."',
    "/>",
  ].join("\n"),
  api: [
    { name: "tokens / defaultTokens", type: "Reactive<string[]> / string[]", defaultValue: "[]", description: "Committed filter tokens." },
    { name: "query / defaultQuery", type: "Reactive<string> / string", defaultValue: '""', description: "Current draft text in the search field." },
    { name: "onSubmit", type: "(token: string) => void", defaultValue: "—", description: "Runs when Enter commits a non-empty token." },
    { name: "allowDuplicates / maxTokens", type: "boolean / number", defaultValue: "false / unlimited", description: "Token de-duplication and list limit." },
  ],
  keyboard: [
    { keys: "Enter", description: "Commit the trimmed query as a token." },
    { keys: "Backspace", description: "Remove the last token when the query is empty." },
  ],
  accessibility: "The group is named by label; each token has a Remove <token> button and the query is a native search textbox.",
  related: ["Tag input (UIArc)", "Search input (UIArc)", "Input"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const tokens = signal(["docs", "api"]);
  const query = signal("");
  return (
    <Column style={{ w: "fill", maxW: 410, gap: 10, align: "start" }}>
      <HeadlessSearchTokens
        label="Search tokens"
        tokens={tokens}
        query={query}
        placeholder="Add a token..."
        clearLabel="Clear tokens"
        style={() => ({ w: "fill", gap: 8, align: "start" })}
        tokensStyle={() => ({
          direction: "horizontal",
          gap: 6,
          wrap: true,
          w: "fill",
        })}
        tokenStyle={() => ({
          direction: "horizontal",
          align: "center",
          gap: 4,
          px: 8,
          py: 3,
          radius: 8,
          bg: t().accentSubtle,
          borderWidth: 1,
          borderColor: t().accentBorder,
        })}
        tokenTextStyle={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}
        inputStyle={() => ({
          w: "fill",
          minW: 0,
          grow: 1,
          h: 38,
          minH: 38,
          px: 11,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          placeholderColor: t().textMuted,
          fontSize: 13,
          cursor: "text",
        })}
        removeStyle={() => ({
          w: 20,
          h: 20,
          minW: 20,
          minH: 20,
          px: 0,
          py: 0,
          radius: 6,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textMuted,
          cursor: "pointer",
        })}
        actionStyle={() => ({
          w: "fit",
          h: 38,
          minH: 38,
          px: 12,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          fontSize: 13,
          cursor: "pointer",
        })}
      />
      <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
        <UIArcButton
          label="Reset tokens"
          text="Reset tokens"
          variant="ghost"
          size="small"
          onClick={() => {
            tokens.set(["docs", "api"]);
            query.set("");
          }}
        />
        <Text style={stateStyle}>
          {() => "tokens: " + (tokens.get().join(",") || "(none)") + " / query: " + query.get()}
        </Text>
      </Row>
    </Column>
  );
});
