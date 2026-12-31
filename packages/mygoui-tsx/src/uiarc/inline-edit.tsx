import { ButtonBase, Column, Input, Row, Show, Text, createRef, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { type HeadlessInlineEditProps } from "../headless/inputs/index";
import { useStringControl, useValueControl } from "../headless/hooks";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale } from "../theme";
import { uiarcInputMotion, uiarcReduce } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import {
  inputBorderedStyle,
  shellIconButtonFace,
  uiarcShellEditorStyle,
} from "./inputs-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcInlineEditProps extends HeadlessInlineEditProps {
  variant?: "body" | "title";
  /** Optional synchronous validation; non-empty stays editing and shows error. */
  validate?: (value: string) => string;
  error?: Reactive<string>;
  showActions?: boolean;
}

function fontStyle(variant: "body" | "title"): StyleSpec {
  if (variant === "title") {
    return {
      fontSize: TypeScale.xl,
      fontWeight: TypeScale.headingWeight,
    };
  }
  return {
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.bodyWeight,
  };
}

/** UIArc inline edit: click-to-edit text with transparent trigger and attached action panel. */
export function UIArcInlineEdit(props: UIArcInlineEditProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const variant: "body" | "title" = props.variant === "title" ? "title" : "body";
  const minH = variant === "title" ? 44 : 36;
  const showActions = props.showActions !== false;
  const ctrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const editingCtrl = useValueControl<boolean>({
    value: props.editing,
    defaultValue: Boolean(props.defaultEditing),
    onChange: props.onEditingChange,
  });
  const draft = signal(ctrl.read());
  const localError = signal("");
  const editing = () => editingCtrl.read();
  const errorText = (): string => {
    if (props.error !== undefined && strOf(props.error) !== "") return strOf(props.error);
    return localError.get();
  };
  const label = () => strOf(props.label);
  const editLabel = () => strOf(props.editLabel) || label() || "Edit text";
  const saveLabel = () => strOf(props.saveLabel || "Save");
  const cancelLabel = () => strOf(props.cancelLabel || "Cancel");
  const placeholder = () => strOf(props.placeholder) || "Click to edit";
  const begin = () => {
    if (editing()) return;
    draft.set(ctrl.read());
    localError.set("");
    pendingFocus.set("input");
    editingCtrl.sync(true);
  };
  const commit = () => {
    if (!editing()) return;
    const next = draft.get();
    const problem = props.validate ? String(props.validate(next) || "") : "";
    if (problem !== "") {
      localError.set(problem);
      return;
    }
    localError.set("");
    ctrl.sync(next);
    pendingFocus.set("trigger");
    editingCtrl.sync(false);
    if (props.onSubmit) props.onSubmit(next);
  };
  const cancel = () => {
    if (!editing()) return;
    draft.set(ctrl.read());
    localError.set("");
    pendingFocus.set("trigger");
    editingCtrl.sync(false);
  };

  const inputRef = createRef();
  const displayRef = createRef();
  const pendingFocus = signal<"" | "input" | "trigger">("");
  const focusLater = (node: any) => {
    if (!node) return;
    const run = () => {
      try {
        node.focus();
      } catch (_) {
        // Node may have unmounted or lack a native handle in host tests.
      }
    };
    if (typeof queueMicrotask === "function") queueMicrotask(run);
    else run();
  };
  effect(() => {
    pendingFocus.get();
    editing();
  });

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      minW: 0,
      gap: 0,
      align: "start",
      // Lift the host so the attached overlay stacks above following rows.
      zIndex: errorText() !== "" || (editing() && showActions) ? 5 : undefined,
    }),
    props.style
  );
  const shellStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = uiarcReduce(reduce);
      const inv = errorText() !== "";
      return {
        ...inputBorderedStyle(tk, tk.foreground, red, true, inv),
        direction: "horizontal",
        align: "center",
        minH,
        minW: 80,
        px: 10,
        py: 0,
        gap: 8,
        radius: Radii.control,
        shrink: 0,
        overflow: "clip",
        cursor: "text",
        borderWidth: 1,
        animate: uiarcInputMotion(red),
      };
    },
    undefined
  );
  const editorStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcShellEditorStyle(t(), {
        ...fontStyle(variant),
        minH: minH - 8,
        // Cancel MyGo's built-in TextInput MinWidth(80); the shell owns the
        // 80px minimum and the editor fills its remaining room.
        minW: 0.01,
      }),
      focusRing: false,
    }),
    props.inputStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => {
      const tk = t();
      const red = uiarcReduce(reduce);
      return {
        direction: "horizontal",
        align: "center",
        minH,
        px: 10,
        py: 0,
        gap: 8,
        radius: Radii.control,
        borderWidth: 1,
        borderColor: "#00000000",
        bg: "#00000000",
        cursor: "text",
        hover: { bg: tk.surfaceMuted, borderColor: tk.border },
        focused: { borderColor: tk.foreground, bg: tk.surfaceMuted },
        animate: uiarcInputMotion(red),
      };
    },
    props.displayButtonStyle
  );
  const displayTextStyle = mergeStyle(
    (): StyleSpec => ({
      ...fontStyle(variant),
      singleLine: true,
      grow: 1,
      minW: 0,
      fg: ctrl.read() === "" ? t().textMuted : t().foreground,
    }),
    props.displayStyle
  );
  const panelStyle = (): StyleSpec => ({
    direction: "horizontal",
    align: "center",
    // Reference ui.AttachTo(root, SideBottom/Start, Offset 4): out of flow,
    // anchored to the root's bottom-start with an unconstrained intrinsic width.
    attach: { at: "bottomStart", self: "topStart" },
    top: 4,
    w: "maxContent",
    gap: 8,
    pt: 4,
    pr: 6,
    pb: 4,
    pl: 6,
    radius: Radii.control,
    borderWidth: 1,
    borderColor: t().border,
    bg: t().surfaceRaised,
    shadow: t().shadows.raised,
    zIndex: 20,
  });
  const saveStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: 26,
      h: 26,
      minW: 26,
      minH: 26,
      px: 0,
      py: 0,
      gap: 0,
      shrink: 0,
      radius: 9999,
      borderWidth: 0,
      bg: t().foreground,
      fg: t().background,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      animate: {
        spring: { duration: 260, bounce: 0 },
        colors: true,
        pose: true,
        shadow: true,
      },
    }),
    props.actionStyle
  );
  const cancelStyle = mergeStyle(
    (): StyleSpec =>
      shellIconButtonFace(t(), uiarcReduce(reduce), {
        w: 26,
        h: 26,
        minW: 26,
        minH: 26,
        gap: 0,
        radius: 9999,
      }),
    props.actionStyle
  );
  return (
    <Column
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={editing}>
        <Row group style={shellStyle}>
          <Input
            ref={(node: any) => {
              inputRef.current = node;
              if (node && pendingFocus.peek() === "input") {
                pendingFocus.set("");
                focusLater(node);
              }
            }}
            label={label()}
            placeholder={placeholder()}
            value={() => draft.get()}
            invalid={() => errorText() !== ""}
            style={editorStyle}
            onChange={(e: EventPayload) => {
              draft.set(e.value === undefined ? "" : String(e.value));
              if (localError.get() !== "") localError.set("");
            }}
            onSubmit={() => commit()}
            onKeyDown={(e: EventPayload): boolean | void => {
              const mods = (e as any).mods;
              if (Array.isArray(mods) && mods.length > 0) return false;
              if (String((e as any).key || "").toLowerCase() === "escape") {
                cancel();
                return true;
              }
              return false;
            }}
            onFocusChange={(e: EventPayload) => {
              if (e.value === false && editing()) {
                if (props.blurAction === "cancel") cancel();
                else commit();
              }
            }}
          />
        </Row>
      </Show>
      <Show when={() => !editing()}>
        <ButtonBase
          ref={(node: any) => {
            displayRef.current = node;
            if (node && pendingFocus.peek() === "trigger") {
              pendingFocus.set("");
              focusLater(node);
            }
          }}
          label={editLabel}
          valueText={() => ctrl.read()}
          group
          style={triggerStyle}
          onClick={begin}
          onKeyDown={(e: EventPayload): boolean | void => {
            const mods = (e as any).mods;
            if (Array.isArray(mods) && mods.length > 0) return false;
            if (String((e as any).key || "").toLowerCase() === "f2") {
              begin();
              return true;
            }
            return false;
          }}
        >
          <Text style={displayTextStyle}>
            {() => ctrl.read() || placeholder()}
          </Text>
          <UIArcIcon
            name="Pencil"
            size={13}
            accessHidden
            style={() => ({
              fg: t().textMuted,
              groupHover: { fg: t().foreground },
            })}
          />
        </ButtonBase>
      </Show>
      <Show when={() => errorText() !== "" || (editing() && showActions)}>
        <Row style={panelStyle}>
          <Show when={() => errorText() !== ""}>
            <Text
              style={() => ({
                fg: t().danger,
                fontSize: TypeScale.xs,
                px: 4,
                py: 0,
                singleLine: true,
              })}
            >
              {errorText}
            </Text>
          </Show>
          <Show when={() => editing() && showActions}>
            <Row style={{ direction: "horizontal", align: "center", gap: 4 }}>
              <ButtonBase
                label={saveLabel}
                keepFocus={true}
                style={saveStyle}
                onClick={commit}
              >
                <UIArcIcon name="Check" size={13} accessHidden />
              </ButtonBase>
              <ButtonBase
                label={cancelLabel}
                keepFocus={true}
                style={cancelStyle}
                onClick={cancel}
              >
                <UIArcIcon name="X" size={13} accessHidden />
              </ButtonBase>
            </Row>
          </Show>
        </Row>
      </Show>
    </Column>
  );
}
