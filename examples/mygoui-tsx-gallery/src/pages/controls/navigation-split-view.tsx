import {
  Button,
  ButtonBase,
  Checkbox,
  Column,
  For,
  Input,
  Row,
  Show,
  Text,
  ThemeProvider,
  createRef,
  signal,
  windowSize,
} from "@mygo-tsx/core";
import type { EventPayload, NodeHandle } from "@mygo-tsx/core";
import { HeadlessNavigationSplitView, HeadlessShortcutRecorder } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";

const SECTIONS = ["General", "Keyboard"];

export default defineControlPage({
  summary: "Edit a workspace name, switch appearance and record a shortcut. Settings sections move into a drawer on narrow screens.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessNavigationSplitView } from "mygoui-tsx";',
    "",
    'const page = signal("General");',
    "const drawer = signal(false);",
    "",
    "<HeadlessNavigationSplitView",
    "  pane={{ reset: 144, limits: { firstMin: 120, firstMax: 190, secondMin: 238 } }}",
    "  compactWidth={400}",
    "  compactDrawer={drawer}",
    "  sidebar={() => <SettingsSidebar value={page} />}",
    "  detail={() => <SettingsDetail value={page} />}",
    "/>",
  ].join("\n"),
  api: [
    { name: "options.Pane", type: "PaneOptions", defaultValue: "{}", description: "Control sidebar sizing, collapse and divider appearance." },
    { name: "options.CompactWidth", type: "float32", defaultValue: "760", description: "Switch to a drawer below this width. Negative keeps the split." },
    { name: "options.CompactDrawer", type: "*ui.Signal[bool]", defaultValue: "nil", description: "Control the compact drawer directly." },
    { name: "options.TitleBar", type: "func(func() float32)", defaultValue: "nil", description: "Receive the visible leading width for title bar clearance." },
    { name: "sidebar, detail", type: "func()", defaultValue: "—", description: "Build navigation and retained detail content." },
  ],
  keyboard: [
    { keys: "Left / Right", description: "Move the focused divider by 10 DIPs." },
    { keys: "Enter / Space", description: "Activate the focused button or checkbox." },
    { keys: "Escape", description: "Dismiss the compact navigation drawer." },
  ],
  accessibility: "The compact drawer uses modal focus handling.",
  related: ["Scaffold", "SplitPane"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const vp = windowSize();
  const page = signal("General");
  const drawer = signal(false);
  const dark = signal(app.dark.get());
  const name = signal("Studio");
  const error = signal("");
  const applied = signal(false);
  const shortcut = signal("Ctrl+Shift+D");
  const treeRef = createRef<NodeHandle>();
  const inputRef = createRef<NodeHandle>();

  const selectPage = (section: string) => {
    page.set(section);
    drawer.set(false);
    treeRef.current?.focus();
  };
  const onTreeKey = (event: EventPayload): boolean | void => {
    const mods = event.mods;
    if ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "number" && mods !== 0)) return false;
    const key = String(event.key || "").toLowerCase();
    const cur = SECTIONS.indexOf(page.get());
    if (key === "down") {
      selectPage(SECTIONS[Math.min(cur + 1, SECTIONS.length - 1)]);
      return true;
    }
    if (key === "up") {
      selectPage(SECTIONS[Math.max(cur - 1, 0)]);
      return true;
    }
    if (key === "home") {
      selectPage(SECTIONS[0]);
      return true;
    }
    if (key === "end") {
      selectPage(SECTIONS[SECTIONS.length - 1]);
      return true;
    }
    if (key.length === 1) {
      const hit = SECTIONS.find((s) => s.toLowerCase().startsWith(key));
      if (hit) {
        selectPage(hit);
        return true;
      }
    }
    return false;
  };
  const submit = () => {
    if (name.get().trim() === "") {
      error.set("Enter a workspace name.");
      applied.set(false);
      return;
    }
    error.set("");
    applied.set(true);
  };

  const sidebar = () => (
    <Column
      ref={treeRef}
      role="tree"
      label="Settings sections"
      focusable
      style={{ w: "fill", p: 8, gap: 4 }}
      onKeyDown={onTreeKey}
    >
      <For each={() => SECTIONS} key={(section: string) => section}>
        {(section: string) => (
          <Row
            role="treeitem"
            checked={() => page.get() === section}
            style={() => ({
              w: "fill",
              p: 9,
              radius: 8,
              hover: { bg: "surfaceHover" },
              checked: { bg: "selection" },
            })}
            onClick={() => selectPage(section)}
          >
            <Text>{section}</Text>
          </Row>
        )}
      </For>
    </Column>
  );

  const generalDetail = () => (
    <Column role="form" label="Workspace settings" style={{ w: "fill", gap: 8 }}>
      <Column style={{ w: "fill", gap: 5 }}>
        <Text onClick={() => inputRef.current?.focus()}>Workspace name</Text>
        <Input
          ref={inputRef}
          label="Workspace name"
          value={name}
          style={{
            h: 32,
            minH: 32,
            px: 8,
            py: 0,
            radius: 7,
            bg: "surfaceHover",
            borderWidth: 0,
          }}
          onChange={(event: EventPayload) => {
            const next = String(event.value === undefined ? "" : event.value);
            name.set(next);
            applied.set(false);
            if (next.trim() !== "") error.set("");
          }}
        />
        <Show when={() => error.get() !== ""}>
          <Text role="alert" style={{ fg: "danger", fontSize: 12 }}>
            {error}
          </Text>
        </Show>
      </Column>
      <Checkbox
        label="Dark appearance"
        checked={() => dark.get()}
        onChange={(event: EventPayload) => dark.set(Boolean(event.value))}
      />
      <ButtonBase
        label="Apply"
        role="button"
        style={{ alignSelf: "start", py: 7, px: 12, radius: 7, bg: "surfacePressed" }}
        onClick={submit}
      >
        <Text style={{ noWrap: true }}>{() => (applied.get() ? "Applied" : "Apply")}</Text>
      </ButtonBase>
    </Column>
  );

  const keyboardDetail = () => (
    <Column style={{ w: "fill", gap: 8 }}>
      <Text>Toggle appearance</Text>
      <HeadlessShortcutRecorder
        label="Appearance shortcut"
        recordLabel="Appearance shortcut"
        value={shortcut}
        placeholder="Record shortcut"
        style={{ direction: "horizontal", align: "center", gap: 8 }}
        triggerStyle={{
          direction: "horizontal",
          align: "center",
          gap: 8,
          h: 32,
          minH: 32,
          px: 10,
          radius: 7,
          bg: "surfaceHover",
        }}
        valueStyle={{ fg: "text", fontSize: 13, noWrap: true }}
        placeholderStyle={{ fg: "textMuted", fontSize: 13, noWrap: true }}
        promptStyle={{ fg: "textMuted", fontSize: 13, noWrap: true }}
        dotStyle={{ w: 6, h: 6, radius: 3, bg: "accent" }}
      />
      <Button
        label="Reset shortcut"
        style={{ alignSelf: "start" }}
        onClick={() => shortcut.set("")}
      >
        Reset shortcut
      </Button>
    </Column>
  );

  const detail = () => (
    <Column style={{ w: "fill", minW: 0, p: 14, gap: 12 }}>
      <Row style={{ align: "center", gap: 8 }}>
        <Show when={() => vp.get().width > 0 && vp.get().width < 400}>
          <Button label="Settings" onClick={() => drawer.set(true)}>
            Settings
          </Button>
        </Show>
        <Text style={{ fontWeight: 600 }}>{page}</Text>
      </Row>
      <Show when={() => page.get() === "General"} fallback={keyboardDetail()}>
        {generalDetail()}
      </Show>
    </Column>
  );

  return (
    <ThemeProvider
      theme={() => (dark.get() ? "dark" : "light")}
      style={{ w: "fill", h: 226, bg: "surface", radius: 12, overflow: "clip" }}
    >
      <HeadlessNavigationSplitView
        label="Settings"
        pane={{
          reset: 144,
          limits: { firstMin: 120, firstMax: 190, secondMin: 238 },
        }}
        compactWidth={400}
        compactDrawer={drawer}
        drawerLabel="Navigation"
        sidebar={sidebar}
        detail={detail}
      />
    </ThemeProvider>
  );
});
