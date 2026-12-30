import { Column, Text, signal } from "@mygo-tsx/core";
import { HeadlessNavigationStack } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

const PAGES = [
  {
    id: "home",
    title: "Home",
    content: "Workspace overview with recent files and quick links.",
    links: [{ id: "details", label: "Details" }],
  },
  {
    id: "details",
    title: "Details",
    content: "Project settings, members and integrations.",
    links: [
      { id: "settings", label: "Settings" },
      { id: "home", label: "Home" },
    ],
  },
  {
    id: "settings",
    title: "Settings",
    content: "Notification and appearance preferences.",
    links: [{ id: "details", label: "Details" }],
  },
];

export default defineControlPage({
  summary: "Push linked pages onto a history stack and navigate back with one action.",
  code: [
    'import { HeadlessNavigationStack } from "mygoui-tsx";',
    "",
    '<HeadlessNavigationStack pages={pages} defaultValue="home" onNavigate={track} />',
  ].join("\n"),
  api: [
    { name: "pages", type: "Reactive<NavigationStackPage[]>", defaultValue: "—", description: "Pages with id, title, content/render and links." },
    { name: "value / defaultValue", type: "Reactive<string> / string", defaultValue: "first page", description: "Current page id." },
    { name: "onNavigate / onBack", type: "(id, page) => void / (id) => void", defaultValue: "—", description: "Reports forward and back navigation." },
    { name: "backLabel", type: "Reactive<string>", defaultValue: '"Back"', description: "Accessible name of the history back button." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move between Back, page links and page content." },
    { keys: "Enter / Space", description: "Follow the focused link or go back." },
  ],
  accessibility: "The stack is a named navigation landmark; link buttons carry their destination labels and the Back button appears only when history has a previous entry.",
  related: ["Navigation Split View", "Document Tabs", "Breadcrumb"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const current = signal("home");
  return (
    <Column style={{ w: "fill", maxW: 460, gap: 10, align: "start" }}>
      <HeadlessNavigationStack
        label="Project stack"
        pages={PAGES}
        defaultValue="home"
        onChange={(id) => current.set(id)}
        onNavigate={(id) => current.set(id)}
        onBack={(id) => current.set(id)}
        style={() => ({
          w: "fill",
          minW: 0,
          p: 12,
          gap: 8,
          radius: 12,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        headerStyle={() => ({ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 })}
        backButtonStyle={() => ({
          w: 26,
          h: 26,
          minW: 26,
          minH: 26,
          px: 0,
          py: 0,
          radius: 7,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          fg: t().foreground,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        titleStyle={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 600, noWrap: true })}
        contentStyle={() => ({ fg: t().textSecondary, fontSize: 13, lineHeight: 1.45, noWrap: false })}
        linkStyle={() => ({
          w: "fit",
          h: 30,
          minH: 30,
          px: 10,
          radius: 8,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surfaceMuted,
          fg: t().foreground,
          fontSize: 12,
          fontWeight: 500,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
      />
      <Text style={stateStyle}>{() => "stack: " + current.get()}</Text>
    </Column>
  );
});
