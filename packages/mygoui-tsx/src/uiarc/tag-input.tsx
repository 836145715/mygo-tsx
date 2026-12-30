import { ButtonBase, Column, For, Input, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, StyleSpec } from "@mygo-tsx/core";
import { useStringControl, useValueControl } from "../headless/hooks";
import type { HeadlessTagInputProps } from "../headless/inputs/index";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { arcShellFace, arcShellIconFace } from "./overlay-styles";
import { uiarcTheme } from "./styles";

export interface UIArcTagInputProps extends HeadlessTagInputProps {}

function asTags(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((t) => String(t)).filter((t) => t !== "") : [];
}

/** UIArc tag input: reference wrapping shell with 28px pill chips. */
export function UIArcTagInput(props: UIArcTagInputProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const tagCtrl = useValueControl<string[]>({
    value: props.value,
    defaultValue: props.defaultValue ? props.defaultValue.slice() : [],
    onChange: props.onChange,
    normalize: asTags,
  });
  const textCtrl = useStringControl({
    value: props.inputValue,
    defaultValue: props.defaultInputValue ?? "",
    onChange: props.onInputChange,
  });
  const readTags = () => tagCtrl.read();
  const maxTags = () => {
    const n = Number(readReactive(props.maxTags, 0));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  };
  const addMany = (rawParts: string[]) => {
    let next = readTags().slice();
    const limit = maxTags();
    for (const raw of rawParts) {
      const value = raw.trim();
      if (value === "") continue;
      if (next.includes(value)) continue;
      if (limit > 0 && next.length >= limit) break;
      next = next.concat([value]);
    }
    if (next.length !== readTags().length) tagCtrl.sync(next);
  };
  const commitText = (raw: string) => {
    addMany([raw]);
    textCtrl.sync("");
  };
  const onTextChange = (raw: string) => {
    if (raw.includes(",")) {
      const parts = raw.split(",");
      const tail = parts.pop() || "";
      addMany(parts);
      textCtrl.sync(tail);
    } else {
      textCtrl.sync(raw);
    }
  };
  const removeAt = (index: number) => {
    const next = readTags().slice();
    next.splice(index, 1);
    tagCtrl.sync(next);
  };
  const placeholder = () => strOf(props.placeholder || "Add a tag");

  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 360, gap: 0, align: "start" }),
    props.style
  );
  const fieldStyle = mergeStyle(
    (): StyleSpec =>
      arcShellFace(t(), false, {
        direction: "horizontal",
        wrap: true,
        align: "center",
        alignContent: "center",
        p: 7,
        gap: 6,
        minH: 44,
        minW: 80,
        w: "fill",
      }),
    props.fieldStyle
  );
  const inputStyle = mergeStyle(
    (): StyleSpec => ({
      grow: 1,
      basis: 172,
      minW: 0,
      shrink: 1,
      minH: 28,
      h: 28,
      px: 4,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      placeholderColor: t().textMuted,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      cursor: "text",
      overflow: "clip",
    }),
    props.inputStyle
  );
  const tagStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      shrink: 0,
      h: 28,
      minH: 28,
      pt: 0,
      pb: 0,
      pl: 10,
      pr: 6,
      gap: 4,
      radius: 9999,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surfaceMuted,
      fg: t().foreground,
      enter: { opacity: 0, scale: 0.88 },
      exit: { opacity: 0, scale: 0.88 },
      animate: reduce()
        ? { duration: -1, colors: true, pose: true, opacity: true }
        : {
            spring: { ...MotionTokens.spring.snappy },
            pose: true,
            opacity: true,
            position: true,
            colors: true,
            exitDuration: MotionTokens.duration.instant,
          },
    }),
    props.tagStyle
  );
  const tagTextStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.bodyWeight,
      noWrap: true,
    }),
    props.tagTextStyle
  );
  const removeStyle = mergeStyle(
    () => arcShellIconFace(t(), reduce(), 18, { pressed: { scale: reduce() ? 1 : 0.92 } }),
    props.removeStyle
  );
  return (
    <Column
      role="group"
      label={props.label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={fieldStyle}>
        <For each={() => readTags()} key={(tag: string, index: number) => tag + ":" + index}>
          {(tag: string, index: number) => {
            const remove = () => removeAt(index);
            if (props.renderTag) return props.renderTag(tag, remove);
            return (
              <Row style={tagStyle}>
                <Text style={tagTextStyle}>{tag}</Text>
                <ButtonBase
                  label={"Remove " + tag}
                  disabled={props.disabled}
                  style={removeStyle}
                  onClick={remove}
                >
                  <UIArcIcon name="X" size={12} tone="muted" accessHidden />
                </ButtonBase>
              </Row>
            );
          }}
        </For>
        <Input
          label={props.label || "Tags"}
          placeholder={placeholder}
          value={textCtrl.read}
          disabled={props.disabled}
          style={inputStyle}
          onChange={(e: EventPayload) => onTextChange(e.value === undefined ? "" : String(e.value))}
          onSubmit={(e: EventPayload) =>
            commitText(String(e.value === undefined ? textCtrl.read() : e.value))
          }
          onKeyDown={(e: EventPayload) => {
            if (
              String(e.key || "").toLowerCase() === "backspace" &&
              textCtrl.read() === "" &&
              readTags().length > 0
            ) {
              removeAt(readTags().length - 1);
            }
          }}
        />
      </Row>
    </Column>
  );
}
