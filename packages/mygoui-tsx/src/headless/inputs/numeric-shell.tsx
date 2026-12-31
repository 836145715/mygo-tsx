import { Box, Input, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle } from "../../shared/style";
import { strOf } from "../../shared/reactive";

// Shared capsule layout matching v0.6.0 uiarc/buildNumberShell: outer group row,
// focusable editor in the middle (clicking affixes focuses it), 34px steppers
// rendered as keep-focus role=button boxes, and measured affix editor box.

export interface NumberShellButtonSpec {
  disabled?: () => boolean;
  onClick: () => void;
  content?: unknown;
  style?: StyleSpec | (() => StyleSpec);
}

export interface NumberShellViewProps {
  style?: StyleSpec | (() => StyleSpec);
  prefix?: Reactive<string> | string;
  suffix?: Reactive<string> | string;
  prefixStyle?: StyleSpec | (() => StyleSpec);
  suffixStyle?: StyleSpec | (() => StyleSpec);
  inputProps: Record<string, any>;
  inputStyle?: StyleSpec | (() => StyleSpec);
  /** Live editor draft used to measure the affix editor box. */
  draft: () => string;
  decrement: NumberShellButtonSpec;
  increment: NumberShellButtonSpec;
  onKeyDown?: (event: EventPayload) => boolean | void;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

// MyGo capability prop recognized by the adapter; kept outside BoxProps typing.
const keepFocusAttr = { keepFocus: true };

const midStyle: StyleSpec = {
  direction: "horizontal",
  align: "center",
  justify: "center",
  grow: 1,
  minW: 0,
  h: "fill",
  gap: 2,
  overflow: "clip",
};

const editorBoxStyle: StyleSpec = {
  position: "relative",
  align: "center",
  justify: "center",
  h: "fill",
  minH: 28,
  minW: 20,
  shrink: 1,
};

// Reference buildNumberShell drops numberEditorFace via its second BaseStyle
// call, leaving only the mount attrs on MyGo's native TextInput. Cancel the
// native inputStyle defaults so the TSX host matches that attrs-only editor.
const editorBaseReset: StyleSpec = {
  minW: 0.01,
  minH: 0.01,
  borderWidth: 0,
  radius: 0,
  bg: "#00000000",
  overflow: "visible",
};

const editorNoAffixLayout: StyleSpec = {
  ...editorBaseReset,
  grow: 1,
  px: 4,
  py: 0,
};

const editorAffixLayout: StyleSpec = {
  ...editorBaseReset,
  position: "absolute",
  w: "fill",
  h: "fill",
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
  px: 3,
  py: 0,
};

const measuredDraftStyle: StyleSpec = {
  px: 3,
  py: 0,
  fontSize: 14,
  fontWeight: 500,
  fontFeatures: "tnum",
  noWrap: true,
  opacity: 0,
};

export function NumberShellView(props: NumberShellViewProps): unknown {
  const inputRef = createRef();
  const hasPrefix = props.prefix !== undefined && strOf(props.prefix) !== "";
  const hasSuffix = props.suffix !== undefined && strOf(props.suffix) !== "";
  const hasAffix = hasPrefix || hasSuffix;
  const inputLayout = hasAffix ? editorAffixLayout : editorNoAffixLayout;
  const inputStyle = mergeStyle(() => inputLayout, props.inputStyle);
  const prefixText = () => strOf(props.prefix);
  const suffixText = () => strOf(props.suffix);
  const editor = (
    <Input ref={inputRef} {...props.inputProps} style={inputStyle} />
  );
  return (
    <Row
      role="group"
      style={props.style}
      onKeyDown={props.onKeyDown}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Box
        role="button"
        label="Decrease"
        {...keepFocusAttr}
        disabled={props.decrement.disabled}
        style={props.decrement.style}
        onClick={props.decrement.onClick}
      >
        {props.decrement.content !== undefined ? (
          props.decrement.content
        ) : (
          <Text style={{ noWrap: true }}>-</Text>
        )}
      </Box>
      <Row
        role="group"
        group
        style={midStyle}
        onClick={() => {
          if (inputRef.current) inputRef.current.focus();
        }}
      >
        {hasPrefix ? (
          <Text style={props.prefixStyle}>{prefixText}</Text>
        ) : null}
        {hasAffix ? (
          <Box style={editorBoxStyle}>
            {editor}
            <Text style={measuredDraftStyle} accessHidden>
              {() => props.draft()}
            </Text>
          </Box>
        ) : (
          editor
        )}
        {hasSuffix ? (
          <Text style={props.suffixStyle}>{suffixText}</Text>
        ) : null}
      </Row>
      <Box
        role="button"
        label="Increase"
        {...keepFocusAttr}
        disabled={props.increment.disabled}
        style={props.increment.style}
        onClick={props.increment.onClick}
      >
        {props.increment.content !== undefined ? (
          props.increment.content
        ) : (
          <Text style={{ noWrap: true }}>+</Text>
        )}
      </Box>
    </Row>
  );
}







