import { ButtonBase, Column, For, Row, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../headless/hooks";
import type { HeadlessToastStackProps, ToastStackItem } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale, type Tokens } from "../theme";
import { toneColors, type FeedbackTone } from "./feedback-parts";
import { UIArcIcon, type UIArcIconName } from "./icons";
import { uiarcTheme } from "./styles";

export interface UIArcToastItem extends ToastStackItem {
  action?: string;
  type?: string;
  onAction?: () => void;
}

export interface UIArcToastStackProps extends Omit<HeadlessToastStackProps, "items" | "renderItem"> {
  items?: Reactive<UIArcToastItem[]>;
  maxWidth?: number;
  actionLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
}

function asItems(raw: unknown): UIArcToastItem[] {
  return Array.isArray(raw) ? (raw as UIArcToastItem[]) : [];
}

function semanticIcon(item: UIArcToastItem): UIArcIconName {
  const type = item.type || item.tone || "";
  if (type === "loading") return "LoaderCircle";
  switch (type) {
    case "success":
      return "CircleCheck";
    case "warning":
      return "TriangleAlert";
    case "error":
    case "danger":
      return "CircleAlert";
    case "info":
    case "accent":
      return "Info";
    case "neutral":
      return "Bell";
    default:
      return item.type ? "Bell" : "Info";
  }
}

function semanticColor(item: UIArcToastItem, t: Tokens): string {
  const type = item.type || item.tone || "";
  if (type === "success") return t.success;
  if (type === "warning") return t.warning;
  if (type === "error" || type === "danger") return t.danger;
  if (type === "info" || type === "accent") return t.info;
  if (type === "neutral") return t.textMuted;
  const tone: FeedbackTone =
    item.tone === "success" || item.tone === "warning" || item.tone === "danger" || item.tone === "info" || item.tone === "neutral"
      ? item.tone
      : "info";
  return toneColors(t, tone).mark;
}

function ToastCard(props: {
  item: UIArcToastItem;
  dismiss: () => void;
  t: Tokens;
  reduce: boolean;
  actionLabel?: string;
  closeLabel: () => string;
}): unknown {
  const { item, t, reduce } = props;
  const dx = signal(0);
  const pressing = signal(false);
  const startX = signal(0);
  const opacity = () => {
    const dist = Math.abs(dx.get());
    return 1 - Math.min(dist / 280, 1) * 0.75;
  };
  const onPointer = (event: EventPayload) => {
    const kind = String(event.kind || "");
    const wx = Number(event.windowX ?? event.x ?? 0);
    if (kind === "press") {
      pressing.set(true);
      startX.set(wx);
      dx.set(0);
      return;
    }
    if (kind === "move" && pressing.get()) {
      dx.set(wx - startX.get());
      return;
    }
    if (kind === "release" || kind === "cancel") {
      const wasPressing = pressing.get();
      pressing.set(false);
      if (!wasPressing) return;
      const delta = dx.get();
      if (kind === "release" && Math.abs(delta) >= 90) {
        props.dismiss();
      } else {
        dx.set(0);
      }
    }
  };
  const action = item.action || props.actionLabel || "";
  return (
    <Row
      role="status"
      label={item.title || item.description || "Toast"}
      onPointer={onPointer}
      style={(): StyleSpec => ({
        direction: "horizontal",
        align: "start",
        w: "fill",
        minW: 0,
        pt: 12,
        pb: 12,
        pl: 14,
        pr: 12,
        gap: 10,
        radius: 18,
        borderWidth: 1,
        borderColor: t.border,
        bg: t.surfaceRaised,
        fg: t.foreground,
        shadow: t.shadows.floating,
        overflow: "clip",
        x: dx.get(),
        opacity: opacity(),
        enter: { opacity: 0, y: 16 },
        animate: reduce
          ? { duration: -1, colors: true, pose: true, shadow: true, position: true }
          : { spring: { ...MotionTokens.spring.smooth }, colors: true, pose: true, shadow: true, position: true },
      })}
    >
      <Row style={{ w: 20, h: 20, minW: 20, minH: 20, align: "center", justify: "center", shrink: 0 }}>
        <UIArcIcon
          name={semanticIcon(item)}
          size={17}
          accessHidden
          style={() => ({ fg: semanticColor(item, t), shrink: 0 })}
        />
      </Row>
      <Column style={{ grow: 1, minW: 0, gap: 2 }}>
        {item.title ? (
          <Text style={() => ({ fg: t.foreground, fontSize: TypeScale.sm, fontWeight: TypeScale.labelWeight, noWrap: false })}>
            {item.title}
          </Text>
        ) : null}
        {item.description ? (
          <Text style={() => ({ fg: t.textSecondary, fontSize: TypeScale.sm, fontWeight: TypeScale.bodyWeight, noWrap: false })}>
            {item.description}
          </Text>
        ) : null}
      </Column>
      {action ? (
        <ButtonBase
          label={action}
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            justify: "center",
            w: "fit",
            h: 28,
            minH: 28,
            px: 12,
            py: 0,
            my: -4,
            radius: 9999,
            borderWidth: 1,
            borderColor: t.border,
            bg: t.surface,
            fg: t.foreground,
            fontSize: TypeScale.xs,
            fontWeight: TypeScale.labelWeight,
            cursor: "pointer",
            hover: { bg: t.surfaceMuted, borderColor: t.borderStrong },
            pressed: { bg: t.surfaceMuted, borderColor: t.borderStrong, scale: reduce ? 1 : 0.97 },
            animate: reduce
              ? { duration: -1, colors: true, pose: true }
              : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
          })}
          onClick={() => {
            if (item.onAction) item.onAction();
          }}
        >
          <Text style={{ noWrap: true }}>{action}</Text>
        </ButtonBase>
      ) : null}
      <ButtonBase
        label={props.closeLabel()}
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          justify: "center",
          w: 28,
          h: 28,
          minW: 28,
          minH: 28,
          p: 0,
          my: -4,
          radius: 9999,
          borderWidth: 1,
          borderColor: "#00000000",
          bg: "#00000000",
          fg: t.textMuted,
          cursor: "pointer",
          hover: { bg: t.surfaceMuted, fg: t.foreground },
          pressed: { bg: t.surfaceMuted, fg: t.foreground, scale: reduce ? 1 : 0.97 },
          animate: reduce
            ? { duration: -1, colors: true, pose: true }
            : { spring: { ...MotionTokens.spring.snappy }, colors: true, pose: true },
        })}
        onClick={props.dismiss}
      >
        <UIArcIcon name="X" size={14} tone="inherit" accessHidden />
      </ButtonBase>
    </Row>
  );
}

/** UIArc toast stack: reference raised deck cards with semantic icons, actions and swipe dismiss. */
export function UIArcToastStack(props: UIArcToastStackProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useValueControl<UIArcToastItem[]>({
    value: props.items,
    defaultValue: (props.defaultItems || []) as UIArcToastItem[],
    onChange: props.onChange as ((items: UIArcToastItem[]) => void) | undefined,
    normalize: asItems,
  });
  const items = () => asItems(ctrl.read());
  const dismiss = (id: string) => {
    ctrl.sync(items().filter((item) => item.id !== id));
    if (props.onDismiss) props.onDismiss(id);
  };
  const label = () => strOf(props.label);
  const closeLabel = (item: UIArcToastItem) => {
    if (props.closeLabel !== undefined) return strOf(props.closeLabel);
    return "Dismiss " + (item.title || item.id);
  };
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: props.maxWidth || 380,
      gap: 10,
    }),
    props.style
  );
  const listStyle = mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }), props.listStyle);
  return (
    <Column
      role="region"
      label={label}
      style={style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Column style={listStyle}>
        <For each={items} key={(item: UIArcToastItem) => item.id}>
          {(item: UIArcToastItem) => (
            <ToastCard
              item={item}
              dismiss={() => dismiss(item.id)}
              t={t()}
              reduce={reduce()}
              actionLabel={props.actionLabel !== undefined ? strOf(props.actionLabel) : undefined}
              closeLabel={() => closeLabel(item)}
            />
          )}
        </For>
      </Column>
    </Column>
  );
}
