import { Button, Checkbox, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessAccordion,
  HeadlessAlertDialog,
  HeadlessButton,
  HeadlessCollapsible,
  HeadlessDialog,
  HeadlessDrawer,
  HeadlessInput,
  HeadlessNavigationMenu,
  HeadlessToggle,
  HeadlessToolbar,
  UIArcIcon,
  alpha,
  createAppearance,
  mix,
  oklch,
  type NavMenuItem,
  themedTokens,
} from "mygoui-tsx";

const TOPICS = ["Shipping", "Returns", "Refunds"];
const TOPIC_DETAILS: Record<string, string> = {
  Shipping: "Orders ship within 2 business days.",
  Returns: "Return unused items within 30 days.",
  Refunds: "Refunds go to your original payment method.",
};
const ACCORDION_ITEMS = TOPICS.map((topic) => ({
  value: topic,
  title: topic,
  content: TOPIC_DETAILS[topic],
}));

const NAV_ITEMS: NavMenuItem[] = [
  {
    value: "Mail",
    label: "Mail",
    links: [
      { value: "Inbox", label: "Inbox" },
      { value: "Sent", label: "Sent" },
      { value: "Drafts", label: "Drafts" },
    ],
  },
  {
    value: "People",
    label: "People",
    links: [
      { value: "Contacts", label: "Contacts" },
      { value: "Groups", label: "Groups" },
    ],
  },
];

function controlMotion(): any {
  return {
    duration: 120,
    oklab: true,
    colors: true,
    pose: true,
    opacity: true,
    shadow: true,
    radius: true,
  };
}

function rowButtonMotionStyle(): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: "fit",
    shrink: 0,
    animate: controlMotion(),
  };
}

function selectionColor(t: any): string {
  return alpha(t.accent, t.dark ? 0.24 : 0.22);
}

function nativeButtonStyle(t: any): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    gap: 6,
    shrink: 0,
    py: 6,
    px: 14,
    radius: 6,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    hover: { bg: t.surfaceHover },
    pressed: { bg: t.surfacePressed },
  };
}

function primaryButtonStyle(t: any): StyleSpec {
  const edge = t.dark ? oklch(1, 0, 0) : oklch(0.15, 0, 0);
  return {
    ...nativeButtonStyle(t),
    borderWidth: 0,
    bg: t.accent,
    fg: t.accentForeground,
    hover: { bg: mix(t.accent, edge, 0.08) },
    pressed: { bg: mix(t.accent, edge, 0.16) },
  };
}

function fadeMotionStyle(): any {
  return {
    animate: {
      duration: 160,
      easing: "easeOut",
      exitDuration: 120,
      exitEasing: "easeIn",
      opacity: true,
      colors: true,
      afterExits: true,
    },
    enter: { opacity: 0 },
    exit: { opacity: 0 },
  };
}

function TriggerStyle(t: any): StyleSpec {
  return {
    ...rowButtonMotionStyle(),
    py: 9,
    px: 14,
    radius: 9,
    bg: t.surface,
    hover: { bg: t.surfaceHover },
    pressed: { bg: t.surfacePressed },
    focused: { bg: selectionColor(t) },
  };
}

function PanelStyle(t: any): StyleSpec {
  return {
    w: 232,
    p: 16,
    gap: 12,
    bg: t.surface,
    radius: 12,
    shadow: { y: 4, blur: 18, color: "#00000033" },
  };
}

function panelButtonStyle(t: any): StyleSpec {
  return {
    ...rowButtonMotionStyle(),
    py: 8,
    px: 12,
    radius: 7,
    hover: { bg: t.surfaceHover },
    focused: { bg: selectionColor(t) },
  };
}

function AccordionIndicator(open: () => boolean): unknown {
  return (
    <UIArcIcon
      name="ChevronRight"
      size={15}
      style={(): StyleSpec => ({
        rotate: open() ? 90 : 0,
        animate: controlMotion(),
      })}
    />
  );
}

export interface HeadlessB1AcceptProps {
  component: string;
  dark: boolean;
  pick: string;
}

/** Deterministic deep acceptance stages for Wave 14 Headless B1 pages. */
export function HeadlessB1Accept(props: HeadlessB1AcceptProps): unknown {
  const { component, dark, pick } = props;
  const app = createAppearance({ dark, accent: "Neutral" });
  const t = (): any => themedTokens(app);

  if (component === "headless-toolbar") {
    const bold = signal(true);
    const italic = signal(false);
    const disabled = pick === "disabled";
    const itemStyle = (): StyleSpec => ({
      ...rowButtonMotionStyle(),
      py: 7,
      px: 12,
      radius: 8,
      hover: { bg: t().surfacePressed },
      checked: { bg: alpha(t().accent, 0.22) },
    });
    return (
      <Column style={{ alignSelf: "start", gap: 12 }}>
        <HeadlessToolbar
          label="Text formatting"
          disabled={disabled}
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            gap: 4,
            p: 4,
            radius: 12,
            bg: t().surfaceHover,
            alignSelf: "start",
          })}
        >
          <HeadlessToggle label="Bold" checked={bold} disabled={disabled} style={itemStyle}>
            <Text>Bold</Text>
          </HeadlessToggle>
          <HeadlessToggle label="Italic" checked={italic} disabled={disabled} style={itemStyle}>
            <Text>Italic</Text>
          </HeadlessToggle>
          <HeadlessButton
            label="Clear"
            disabled={disabled}
            style={itemStyle}
            onClick={() => {
              bold.set(false);
              italic.set(false);
            }}
          >
            <Text>Clear</Text>
          </HeadlessButton>
        </HeadlessToolbar>
        <Text
          style={(): StyleSpec => ({
            px: 8,
            fontSize: 18,
            fontWeight: bold.get() ? 700 : 400,
            italic: italic.get(),
          })}
        >
          Field notes
        </Text>
      </Column>
    );
  }

  if (component === "headless-accordion") {
    const open = signal<string[]>(["Shipping"]);
    return (
      <HeadlessAccordion
        label="Order help"
        items={ACCORDION_ITEMS}
        open={open}
        style={(): StyleSpec => ({ w: "fill", maxW: 320, gap: 4 })}
        itemStyle={(): StyleSpec => ({ gap: 0 })}
        headerStyle={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          gap: 9,
          py: 7,
          px: 9,
          radius: 8,
          bg: t().surface,
          hover: { bg: t().surfaceHover },
          animate: controlMotion(),
        })}
        titleStyle={(): StyleSpec => ({ grow: 1, fontWeight: 600 })}
        panelStyle={(): StyleSpec => ({ pt: 4, px: 9, pb: 10 })}
        renderIndicator={AccordionIndicator}
        renderPanel={(item) => (
          <Text style={(): StyleSpec => ({ noWrap: false, fg: t().textMuted })}>
            {item.content}
          </Text>
        )}
      />
    );
  }

  if (component === "headless-collapsible") {
    const open = signal(pick !== "collapsed");
    return (
      <Column style={{ alignSelf: "start", gap: 4 }}>
        <HeadlessCollapsible
          label="Flight details"
          open={open}
          style={(): StyleSpec => ({ gap: 0 })}
          triggerStyle={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            gap: 9,
            py: 7,
            px: 9,
            radius: 8,
            hover: { bg: t().surfaceHover },
            animate: controlMotion(),
          })}
          titleStyle={(): StyleSpec => ({ fontWeight: 600 })}
          panelStyle={(): StyleSpec => ({ pt: 0, px: 9, pb: 6, pl: 33, gap: 4 })}
          renderIndicator={(isOpen) => (
            <UIArcIcon
              name="ChevronRight"
              size={15}
              style={(): StyleSpec => ({
                rotate: isOpen() ? 90 : 0,
                animate: controlMotion(),
              })}
            />
          )}
        >
          <Text style={{ noWrap: false }}>{"Seattle \u2192 Portland"}</Text>
          <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 13 })}>
            {"AS 204 \u00b7 Gate C12 \u00b7 9:40 AM"}
          </Text>
        </HeadlessCollapsible>
      </Column>
    );
  }

  if (component === "headless-navigation-menu") {
    const page = signal("Inbox");
    const active = signal("");
    const openValue = signal("");
    return (
      <Column style={{ align: "center", gap: 10 }}>
        <Text role="heading" style={{ fontWeight: 600 }}>
          {page}
        </Text>
        <HeadlessNavigationMenu
          label="Workspace"
          items={NAV_ITEMS}
          active={active}
          openValue={openValue}
          onChange={(value: string) => {
            active.set(value);
            page.set(value);
          }}
          triggerStyle={(): StyleSpec => panelButtonStyle(t())}
          listStyle={(): StyleSpec => ({
            bg: t().surface,
            p: 4,
            radius: 11,
          })}
          panelStyle={(): StyleSpec => ({
            p: 5,
            bg: t().surface,
            radius: 12,
            shadow: { y: 4, blur: 18, color: "#00000033" },
          })}
          linkStyle={(): StyleSpec => panelButtonStyle(t())}
        >
        </HeadlessNavigationMenu>
      </Column>
    );
  }

  if (component === "headless-dialog") {
    const project = signal("Northwind");
    const open = signal(false);
    const draft = signal(project.peek());
    return (
      <Column style={{ align: "center", gap: 10 }}>
        <Text
          style={(): StyleSpec => ({
            maxW: 228,
            singleLine: true,
            fontWeight: 600,
          })}
        >
          {project}
        </Text>
        <HeadlessButton
          label="Rename project"
          style={(): StyleSpec => TriggerStyle(t())}
          onClick={() => open.set(true)}
        >
          <Text>Rename project</Text>
        </HeadlessButton>
        <HeadlessDialog
          open={open}
          label="Rename project"
          title="Rename project"
          titleStyle={{ fontWeight: 600 }}
          style={(): StyleSpec => PanelStyle(t())}
          actions={
            <Row style={{ direction: "horizontal", justify: "end", gap: 8 }}>
              <Button
                label="Cancel"
                text="Cancel"
                style={(): StyleSpec => nativeButtonStyle(t())}
                onClick={() => open.set(false)}
              />
              <Button
                label="Save"
                text="Save"
                disabled={() => draft.get().trim() === ""}
                style={(): StyleSpec => primaryButtonStyle(t())}
                onClick={() => {
                  project.set(draft.get().trim());
                  open.set(false);
                }}
              />
            </Row>
          }
        >
          <HeadlessInput label="Project name" value={draft} maxLength={48} />
        </HeadlessDialog>
      </Column>
    );
  }

  if (component === "headless-alert-dialog") {
    const archived = signal(pick === "archived");
    const open = signal(false);
    const fade = fadeMotionStyle();
    const buttonBase = (): StyleSpec => ({
      ...rowButtonMotionStyle(),
      alignSelf: "center",
    });
    const archiveStyle = (): StyleSpec => ({
      ...buttonBase(),
      ...fade,
      py: 9,
      px: 14,
      radius: 9,
      bg: t().surface,
      hover: { bg: t().surfaceHover },
      pressed: { bg: t().surfacePressed },
      focused: { bg: selectionColor(t()) },
    });
    const restoreStyle = (): StyleSpec => ({
      ...nativeButtonStyle(t()),
      alignSelf: "center",
      ...fade,
    });
    return (
      <Column style={{ align: "center", gap: 10 }}>
        <Show when={() => !archived.get()}>
          <HeadlessButton
            label="Archive project"
            style={archiveStyle}
            onClick={() => open.set(true)}
          >
            <Text>Archive project</Text>
          </HeadlessButton>
        </Show>
        <Show when={() => archived.get()}>
          <Button
            label="Restore project"
            text="Restore project"
            style={(): StyleSpec => restoreStyle()}
            onClick={() => archived.set(false)}
          />
        </Show>
        <HeadlessAlertDialog
          open={open}
          title="Archive project?"
          message="Northwind will move out of your active projects."
          confirmLabel="Archive"
          cancelLabel="Cancel"
          onCancel={() => {}}
          onConfirm={() => archived.set(true)}
          titleStyle={{ fontWeight: 600 }}
          style={(): StyleSpec => PanelStyle(t())}
          actionsStyle={{ direction: "horizontal", justify: "end", gap: 8 }}
          cancelStyle={(): StyleSpec => nativeButtonStyle(t()) as any}
          confirmStyle={(): StyleSpec => primaryButtonStyle(t()) as any}
        />
      </Column>
    );
  }

  if (component === "headless-drawer") {
    const open = signal(false);
    const replies = signal(true);
    const mentions = signal(true);
    return (
      <>
        <HeadlessButton
          label="Notifications"
          style={(): StyleSpec => ({ ...TriggerStyle(t()), alignSelf: "center" })}
          onClick={() => open.set(true)}
        >
          <Text>Notifications</Text>
        </HeadlessButton>
        <HeadlessDrawer
          open={open}
          side="bottom"
          label="Notify me about"
          title="Notify me about"
          titleStyle={{ fontWeight: 600 }}
          style={(): StyleSpec => ({
            position: "relative",
            w: 244,
            h: "fit",
            minH: 0,
            p: 18,
            gap: 14,
            align: "start",
            alignSelf: "center",
            bg: t().surface,
            radius: [16, 16, 0, 0],
          })}
          backdropStyle={(): StyleSpec => ({
            position: "relative",
            align: "center",
            justify: "end",
            p: 0,
            bg: "#0000005c",
          })}
        >
          <Checkbox
            label="Replies"
            checked={replies}
            onChange={(e: any) => replies.set(Boolean(e.value))}
          />
          <Checkbox
            label="Mentions"
            checked={mentions}
            onChange={(e: any) => mentions.set(Boolean(e.value))}
          />
          <Button
            label="Done"
            text="Done"
            style={(): StyleSpec => primaryButtonStyle(t())}
            onClick={() => open.set(false)}
          />
        </HeadlessDrawer>
      </>
    );
  }

  return null;
}
