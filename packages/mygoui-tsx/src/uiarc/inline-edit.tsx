import { ButtonBase, Column, Input, Row, Show, Text, createRef, effect, onCleanup, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { type HeadlessInlineEditProps } from "../headless/inputs/index";
import { useStringControl, useValueControl } from "../headless/hooks";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { Radii, TypeScale } from "../theme";
import { uiarcInputMotion, uiarcReduce } from "./controls-helpers";
import { UIArcIcon } from "./icons";
import {
  inputBorderedStyle,
  shellIconButtonFace,
  uiarcShellBoxFace,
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
  const begin = () => {
    draft.set(ctrl.read());
    localError.set("");
    editingCtrl.sync(true);
  };
  const commit = () => {
    const next = draft.get();
    const problem = props.validate ? String(props.validate(next) || "") : "";
    if (problem !== "") {
      localError.set(problem);
      return;
    }
    localError.set("");
    ctrl.sync(next);
    editingCtrl.sync(false);
    if (props.onSubmit) props.onSubmit(next);
  };
  const cancel = () => {
    draft.set(ctrl.read());
    localError.set("");
    editingCtrl.sync(false);
  };
  const editLabel = () => strOf(props.editLabel || "Edit");
  const saveLabel = () => strOf(props.saveLabel || "Save");
  const cancelLabel = () => strOf(props.cancelLabel || "Cancel");
  const placeholder = () => strOf(props.placeholder);
  const disabled = (): boolean => {
    const d: any = props.disabled;
    if (typeof d === "function") return Boolean(d());
    if (d && typeof d.get === "function") return Boolean(d.get());
    return Boolean(d);
  };

  // The error/actions panel is attached below the root as an overlay so it
  // never pushes sibling content down (reference ui.AttachTo offset 4).
  const rootRefObj = createRef();
  const rootHeight = signal(minH);
  let measureTimer: TimerHandle = null;
  const measure = () => {
    try {
      const b = rootRefObj.current?.bounds?.();
      if (b && b.height > 0) rootHeight.set(b.height);
    } catch (_) {
      // Bounds are unavailable in headless tests; fallback to minH.
    }
  };
  const scheduleMeasure = () => {
    measure();
    if (measureTimer === null) {
      measureTimer = scheduleTimer(() => {
        measureTimer = null;
        measure();
      }, 32);
    }
  };
  onCleanup(() => {
    cancelTimer(measureTimer);
    measureTimer = null;
  });
  effect(() => {
    editing();
    errorText();
    scheduleMeasure();
  });

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "vertical",
      position: "relative",
      w: "fill",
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
        ...uiarcShellBoxFace(tk, red, inv, {
          px: 10,
          py: 0,
          gap: 8,
          w: "fill",
          minH,
          radius: Radii.control,
        }),
        ...inputBorderedStyle(tk, tk.foreground, red, true, inv),
        borderWidth: 1,
      };
    },
    undefined
  );
  const editorStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcShellEditorStyle(t(), {
        ...fontStyle(variant),
        w: "fill",
        minH: minH - 8,
      }),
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
        w: "fill",
        minW: 0,
        minH,
        px: 10,
        py: 0,
        gap: 8,
        radius: Radii.control,
        borderWidth: 1,
        borderColor: "#00000000",
        bg: "#00000000",
        cursor: "text",
        disabled: { opacity: 0.5, cursor: "default" },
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
    position: "absolute",
    top: rootHeight.get() + 4,
    left: 0,
    w: "fit",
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
      w: 26,
      h: 26,
      minW: 26,
      minH: 26,
      px: 0,
      py: 0,
      radius: 9999,
      borderWidth: 0,
      bg: t().foreground,
      fg: t().background,
      cursor: "pointer",
      pressed: { scale: uiarcReduce(reduce) ? 1 : 0.97 },
      disabled: { opacity: 0.5 },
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
        radius: 9999,
      }),
    props.actionStyle
  );
  return (
    <Column
      ref={(node: any) => {
        rootRefObj.current = node;
        if (node) scheduleMeasure();
      }}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={editing}>
        <Row group style={shellStyle}>
          <Input
            label={props.label}
            placeholder={props.placeholder}
            value={() => draft.get()}
            disabled={props.disabled}
            invalid={() => errorText() !== ""}
            style={editorStyle}
            onChange={(e: EventPayload) => {
              draft.set(e.value === undefined ? "" : String(e.value));
              if (localError.get() !== "") localError.set("");
            }}
            onSubmit={() => commit()}
          />
        </Row>
      </Show>
      <Show when={() => !editing()}>
        <ButtonBase
          label={editLabel}
          disabled={props.disabled}
          group
          style={triggerStyle}
          onClick={begin}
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
                disabled={disabled()}
                style={saveStyle}
                onClick={commit}
              >
                <UIArcIcon name="Check" size={13} accessHidden />
              </ButtonBase>
              <ButtonBase
                label={cancelLabel}
                disabled={disabled()}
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
