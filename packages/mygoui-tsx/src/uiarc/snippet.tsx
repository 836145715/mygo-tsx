import { RichText, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, RichTextRun, StyleSpec } from "@mygo-tsx/core";
import { propText, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcTheme } from "./styles";
import { ViewerCopyButton, viewerInputMotion } from "./viewers-parts";

export interface UIArcSnippetProps {
  /** Command text; `text`/`children` are kept as aliases for compatibility. */
  command?: Reactive<string>;
  text?: string | number | (() => string | number);
  children?: unknown;
  prefix?: Reactive<string>;
  noCopy?: boolean;
  notifyToast?: boolean;
  onCopy?: (text: string) => void;
  /** Legacy inline-tone prop (ignored; Snippet is now a command bar). */
  tone?: "neutral" | "accent";
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/** Single-line copyable command bar with monospace prefix and copy action. */
export function UIArcSnippet(props: UIArcSnippetProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const fallback = propText(props, "");
  const command = () => (props.command !== undefined ? strOf(props.command) : fallback());
  const prefix = () => strOf(props.prefix);
  const noCopy = Boolean(props.noCopy);
  const userLabel = () => strOf(props.label);
  const copyLabel = () => {
    const label = userLabel();
    return label !== "" ? "Copy " + label : "Copy command";
  };
  const style = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      return {
        direction: "horizontal",
        align: "center",
        w: "fill",
        minW: 0,
        minH: 44,
        pl: 14,
        pr: noCopy ? 14 : 8,
        py: 0,
        gap: 8,
        radius: 18,
        borderWidth: 1,
        borderColor: tk.border,
        bg: tk.surface,
        fg: tk.foreground,
        overflow: "clip",
        shadow: tk.shadows.resting,
        animate: viewerInputMotion(reduce()),
      };
    },
    props.style
  );
  const rootLabel = () => userLabel();
  return (
    <Row
      role={props.label !== undefined ? "group" : undefined}
      label={props.label !== undefined ? rootLabel : undefined}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={{ direction: "horizontal", align: "center", grow: 1, minW: 0, gap: 8 }}>
        <Show when={() => prefix() !== ""}>
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontFamily: "monospace",
              fontSize: 13,
              shrink: 0,
              noWrap: true,
            })}
          >
            {() => prefix()}
          </Text>
        </Show>
        <RichText
          label={copyLabel}
          runs={(): RichTextRun[] => [
            {
              key: "command",
              text: command(),
              color: t().foreground,
              fontFamily: "monospace",
              fontSize: 13,
              lineHeight: 1.4,
            },
          ]}
          style={(): StyleSpec => ({
            fg: t().foreground,
            fontFamily: "monospace",
            fontSize: 13,
            noWrap: true,
            grow: 1,
            minW: 0,
          })}
        />
      </Row>
      <Show when={!noCopy}>
        <ViewerCopyButton
          text={command}
          label={copyLabel}
          variant="icon"
          size={30}
          radius={11}
          iconSize={16}
          onCopy={props.onCopy}
          notifyToast={props.notifyToast}
          style={() => ({ alignSelf: "center" })}
        />
      </Show>
    </Row>
  );
}
