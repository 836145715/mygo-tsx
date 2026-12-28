import {
  Box,
  ButtonBase,
  Column,
  Row,
  ScrollView,
  Show,
  Text,
  signal,
} from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  ThemeProvider,
  Badge,
  Separator,
  Kbd,
  Spinner,
  Button,
  createAppearance,
  Palette,
  Accents,
  type AccentName,
  type BadgeTone,
  type ButtonVariant,
} from "mygoui-tsx";
import { GROUPS, TOTAL_HEADLESS, findPage, type GroupEntry } from "./catalog";
import {
  CONTROL_META,
  createGallerySignals,
  renderControlPreview,
  type ApiRow,
  type KeyRow,
} from "./controls";

const badgeTones: BadgeTone[] = [
  "neutral",
  "info",
  "success",
  "warning",
  "danger",
  "teal",
  "sky",
  "orchid",
  "violet",
  "rose",
];

const variants: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];

const tokenSwatches: Array<{ key: string; pick: (t: ReturnType<typeof Palette>) => string }> = [
  { key: "accent", pick: (t) => t.accent },
  { key: "accentStrong", pick: (t) => t.accentStrong },
  { key: "accentSubtle", pick: (t) => t.accentSubtle },
  { key: "foreground", pick: (t) => t.foreground },
  { key: "surface", pick: (t) => t.surface },
  { key: "surfaceMuted", pick: (t) => t.surfaceMuted },
  { key: "border", pick: (t) => t.border },
  { key: "borderStrong", pick: (t) => t.borderStrong },
  { key: "success", pick: (t) => t.success },
  { key: "warning", pick: (t) => t.warning },
  { key: "danger", pick: (t) => t.danger },
];

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function sectionTitle(text: string, fg: () => string) {
  return (
    <Text style={() => ({ fg: fg(), fontSize: 16, fontWeight: 600, noWrap: true })}>
      {text}
    </Text>
  );
}

function ApiTable(rows: ApiRow[], t: () => ReturnType<typeof Palette>) {
  const cell = (text: string, width: number | "fill", muted = false) => (
    <Text
      style={() => ({
        w: width as any,
        fg: muted ? t().textMuted : t().textSecondary,
        fontSize: 12,
        noWrap: false,
      })}
    >
      {text}
    </Text>
  );
  return (
    <Column
      style={() => ({
        w: "fill",
        borderWidth: 1,
        borderColor: t().border,
        radius: 10,
        overflow: "clip",
        bg: t().surface,
        gap: 0,
      })}
    >
      <Row
        style={() => ({
          w: "fill",
          p: 8,
          gap: 10,
          align: "start",
          bg: t().surfaceMuted,
        })}
      >
        {cell("Prop", 120, true)}
        {cell("Type", 160, true)}
        {cell("Default", 76, true)}
        {cell("Description", "fill", true)}
      </Row>
      {rows.map((row, i) => (
        <Row
          key={i}
          style={() => ({
            w: "fill",
            p: 8,
            gap: 10,
            align: "start",
            bg: i % 2 === 1 ? t().surfaceMuted : t().surface,
          })}
        >
          {cell(row.name, 120)}
          {cell(row.type, 160)}
          {cell(row.defaultValue, 76, true)}
          {cell(row.description, "fill")}
        </Row>
      ))}
    </Column>
  );
}

function KeyboardTable(rows: KeyRow[], t: () => ReturnType<typeof Palette>) {
  return (
    <Column style={() => ({ w: "fill", gap: 6 })}>
      {rows.map((row, i) => (
        <Row key={i} style={() => ({ w: "fill", gap: 10, align: "center" })}>
          <Kbd label={"key-row-" + i} style={() => ({ minW: 96 })}>
            {row.keys}
          </Kbd>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 13, w: "fill", noWrap: false })}>
            {row.description}
          </Text>
        </Row>
      ))}
    </Column>
  );
}

interface ControlsPageProps {
  key?: string | number;
  pageId: string;
  groupTitle: string;
  pageTitle: string;
  app: ReturnType<typeof createAppearance>;
  signals: ReturnType<typeof createGallerySignals>;
  activeTab: ReturnType<typeof signal<string>>;
}

function ControlsPage(props: ControlsPageProps) {
  const { app, activeTab } = props;
  const meta = CONTROL_META[props.pageId];
  const t = () => Palette(app.dark.get(), app.accent.get());
  const body = () => ({ fg: t().textSecondary, fontSize: 13, noWrap: false });
  const tabStyle = (active: () => boolean) => (): StyleSpec => ({
    h: 28,
    px: 12,
    radius: 7,
    borderWidth: 0,
    w: "fit",
    shrink: 0,
    fontWeight: 500,
    fontSize: 13,
    bg: active() ? t().accentSubtle : t().surfaceMuted,
    fg: active() ? t().accent : t().textSecondary,
    hover: { bg: active() ? t().accentSubtle : t().surfaceHover },
    animate: { colors: true },
  });
  return (
    <Column style={() => ({ w: "fill", gap: 14, pb: 24 })}>
      <Column style={() => ({ w: "fill", gap: 4 })}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
          {() => "Headless / " + props.groupTitle + " / " + props.pageTitle}
        </Text>
        <Text
          style={() => ({ fg: t().foreground, fontSize: 26, fontWeight: 600, noWrap: true })}
        >
          {props.pageTitle}
        </Text>
        <Text style={body}>
          {meta.summary}
        </Text>
      </Column>

      <Row style={() => ({ gap: 8, align: "center" })}>
        <ButtonBase
          onClick={() => activeTab.set("preview")}
          style={tabStyle(() => activeTab.get() === "preview")}
        >
          <Text style={{ noWrap: true }}>Preview</Text>
        </ButtonBase>
        <ButtonBase
          onClick={() => activeTab.set("code")}
          style={tabStyle(() => activeTab.get() === "code")}
        >
          <Text style={{ noWrap: true }}>Code</Text>
        </ButtonBase>
      </Row>

      <Column
        style={() => ({
          w: "fill",
          minH: 190,
          borderWidth: 1,
          borderColor: t().border,
          radius: 14,
          bg: t().surface,
          overflow: "clip",
        })}
      >
        <Show
          when={() => activeTab.get() === "preview"}
          fallback={
            <Column style={() => ({ w: "fill", p: 14, gap: 8, bg: t().surfaceMuted })}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>
                Equivalent TSX (mygoui-tsx Headless)
              </Text>
              <Text
                style={() => ({
                  fg: t().textSecondary,
                  fontSize: 12,
                  noWrap: false,
                })}
              >
                {meta.code}
              </Text>
            </Column>
          }
        >
          {renderControlPreview(props.pageId, props.signals, app)}
        </Show>
      </Column>

      <Column style={() => ({ w: "fill", gap: 8 })}>
        {sectionTitle("API reference", () => t().foreground)}
        {ApiTable(meta.api, t)}
      </Column>

      <Column style={() => ({ w: "fill", gap: 8 })}>
        {sectionTitle("Keyboard interactions", () => t().foreground)}
        {KeyboardTable(meta.keyboard, t)}
      </Column>

      <Column style={() => ({ w: "fill", gap: 8 })}>
        {sectionTitle("Accessibility", () => t().foreground)}
        <Text style={body}>
          {meta.accessibility}
        </Text>
      </Column>

      <Column style={() => ({ w: "fill", gap: 8 })}>
        {sectionTitle("Related", () => t().foreground)}
        <Row style={() => ({ gap: 8, align: "center" })}>
          {meta.related.map((rel) => (
            <Badge key={rel} tone="neutral" size="small" label={"related-" + rel}>
              {rel}
            </Badge>
          ))}
        </Row>
      </Column>
    </Column>
  );
}

interface PlaceholderProps {
  activeGroup: ReturnType<typeof signal<string>>;
  activePage: ReturnType<typeof signal<string>>;
  app: ReturnType<typeof createAppearance>;
}

function PlaceholderPage(props: PlaceholderProps) {
  const { app } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());
  const current = () => findPage(props.activeGroup.get(), props.activePage.get());
  const implementedCount = GROUPS.filter((g) => g.implemented).reduce((n, g) => n + g.pages.length, 0);
  return (
    <Column style={() => ({ w: "fill", gap: 14, pb: 24 })}>
      <Column style={() => ({ w: "fill", gap: 4 })}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
          {() => {
            const cur = current();
            return cur ? "Headless / " + cur.group.title + " / " + cur.page.title : "Headless";
          }}
        </Text>
        <Text style={() => ({ fg: t().foreground, fontSize: 26, fontWeight: 600, noWrap: true })}>
          {() => {
            const cur = current();
            return cur ? cur.page.title : "Placeholder";
          }}
        </Text>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 13, noWrap: false })}>
          {() => {
            const cur = current();
            if (!cur) return "";
            return cur.page.title + " is listed in the mirrored mygoui Headless navigation. This page is a TODO placeholder for a later slice.";
          }}
        </Text>
      </Column>
      <Column
        style={() => ({
          w: "fill",
          p: 18,
          gap: 10,
          borderWidth: 1,
          borderColor: t().border,
          radius: 14,
          bg: t().surfaceMuted,
        })}
      >
        <Row style={() => ({ gap: 8, align: "center" })}>
          <Badge tone="warning" size="medium">
            TODO
          </Badge>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 13, noWrap: true })}>
            {() => {
              const cur = current();
              return cur ? cur.group.title + " — placeholder" : "Placeholder";
            }}
          </Text>
        </Row>
        <Text style={() => ({ fg: t().textSecondary, fontSize: 13, noWrap: false })}>
          {() =>
            "Progress: " +
            implementedCount +
            "/" +
            TOTAL_HEADLESS +
            " Headless examples implemented; Controls (9/9) complete, remaining " +
            (GROUPS.length - 1) +
            " groups are navigation placeholders."
          }
        </Text>
        <Separator label="placeholder-sep" />
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: false })}>
          Preview, Code, API reference, Keyboard interactions, Accessibility and Related sections
          will be filled when this group is implemented.
        </Text>
      </Column>
    </Column>
  );
}

interface FoundationsProps {
  app: ReturnType<typeof createAppearance>;
  count: ReturnType<typeof signal<number>>;
  loading: ReturnType<typeof signal<boolean>>;
}

function FoundationsPage(props: FoundationsProps) {
  const { app, count, loading } = props;
  const t = () => Palette(app.dark.get(), app.accent.get());
  const heading = () => ({ fg: t().foreground, fontSize: 16, fontWeight: 600, noWrap: true });
  const body = () => ({ fg: t().textSecondary, fontSize: 13, noWrap: false });
  return (
    <Column style={() => ({ w: "fill", gap: 12, pb: 24 })}>
      <Column style={() => ({ w: "fill", gap: 4 })}>
        <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
          UIArc / Foundations
        </Text>
        <Text style={() => ({ fg: t().foreground, fontSize: 26, fontWeight: 600, noWrap: true })}>
          UIArc Foundations
        </Text>
        <Text style={body}>
          Existing theme foundation + 5 base components (Badge, Separator, Kbd, Spinner, Button)
          kept as regression coverage alongside the Headless gallery.
        </Text>
      </Column>

      <Row style={() => ({ gap: 4, align: "center", w: "fill" })}>
        {tokenSwatches.map((sw) => (
          <Box
            key={sw.key}
            label={"swatch-" + sw.key}
            style={() => ({
              w: 44,
              h: 20,
              radius: 6,
              bg: sw.pick(t()),
              borderWidth: 1,
              borderColor: t().border,
            })}
          />
        ))}
      </Row>

      <Separator label="sep-h" />

      <Text style={heading}>Badges</Text>
      <Row style={() => ({ gap: 8, align: "center", w: "fill" })}>
        {badgeTones.slice(0, 5).map((tone) => (
          <Badge key={tone} label={"badge-" + tone} tone={tone} size="medium">
            {tone}
          </Badge>
        ))}
      </Row>
      <Row style={() => ({ gap: 8, align: "center", w: "fill" })}>
        {badgeTones.slice(5).map((tone) => (
          <Badge key={tone} label={"badge-" + tone} tone={tone} size="medium">
            {tone}
          </Badge>
        ))}
      </Row>
      <Row style={() => ({ gap: 8, align: "center", w: "fill" })}>
        <Badge label="badge-sm-dot" tone="success" size="small" dot>
          sm dot
        </Badge>
        <Badge label="badge-md-outline" tone="info" size="medium" outline>
          md outline
        </Badge>
        <Badge label="badge-lg-pill" tone="danger" size="large" pill>
          lg pill
        </Badge>
        <Badge label="badge-outline-pill" tone="neutral" outline pill>
          neutral pill
        </Badge>
        <Badge label="badge-dot" tone="violet" dot>
          dot
        </Badge>
      </Row>

      <Separator label="sep-h-2" />

      <Row style={() => ({ h: 28, gap: 10, align: "center" })}>
        <Text style={heading}>Inline</Text>
        <Kbd label="kbd-ctrl">Ctrl K</Kbd>
        <Kbd label="kbd-subtle" subtle>
          Esc
        </Kbd>
        <Separator orientation="vertical" label="sep-v" />
        <Spinner size="small" label="spinner-small" />
        <Spinner size="medium" label="spinner-medium" />
        <Spinner size="large" label="spinner-large" />
        <Text style={body}>Kbd / Separator / Spinner</Text>
      </Row>

      <Separator label="sep-h-3" />

      <Text style={heading}>Buttons</Text>
      <Row style={() => ({ gap: 8, align: "center", w: "fill" })}>
        {variants.map((variant) => (
          <Button key={variant} label={"btn-" + variant} variant={variant}>
            {capitalize(variant)}
          </Button>
        ))}
      </Row>
      <Row style={() => ({ gap: 8, align: "center", w: "fill" })}>
        <Button label="btn-small" variant="secondary" size="small">
          Small
        </Button>
        <Button label="btn-medium" variant="secondary" size="medium">
          Medium
        </Button>
        <Button label="btn-large" variant="secondary" size="large">
          Large
        </Button>
      </Row>
      <Row style={() => ({ gap: 8, align: "center", w: "fill" })}>
        <Button label="btn-disabled" variant="secondary" disabled>
          Disabled
        </Button>
        <Button label="btn-disabled-click" variant="secondary" disabled onClick={() => count.update((n) => n + 1)}>
          Disabled click
        </Button>
        <Button
          label="btn-loading"
          variant="primary"
          loading={() => loading.get()}
          onClick={() => count.update((n) => n + 1)}
        >
          Loading action
        </Button>
      </Row>
      <Row style={() => ({ gap: 8, align: "center", w: "fill" })}>
        <Button label="btn-start-load" variant="secondary" onClick={() => loading.set(true)}>
          Start load
        </Button>
        <Button label="btn-stop-load" variant="ghost" onClick={() => loading.set(false)}>
          Stop load
        </Button>
        <Button label="btn-increment" variant="primary" onClick={() => count.update((n) => n + 1)}>
          Increment
        </Button>
        <Text style={body}>{() => "clicks: " + count.get()}</Text>
        <Text style={body}>{() => "loading: " + (loading.get() ? "yes" : "no")}</Text>
      </Row>
    </Column>
  );
}

export default function App() {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const activeGroup = signal("controls");
  const activePage = signal("button");
  const activeTab = signal("preview");
  const signals = createGallerySignals();
  const count = signal(0);
  const loading = signal(false);
  const t = () => Palette(app.dark.get(), app.accent.get());

  const go = (groupId: string, pageId: string) => {
    activeGroup.set(groupId);
    activePage.set(pageId);
    activeTab.set("preview");
  };
  const isActive = (groupId: string, pageId: string) => () =>
    activeGroup.get() === groupId && activePage.get() === pageId;
  const navButtonStyle = (active: () => boolean) => (): StyleSpec => ({
    w: "fill",
    h: 26,
    px: 8,
    py: 0,
    radius: 6,
    borderWidth: 0,
    direction: "horizontal",
    align: "center",
    justify: "spaceBetween",
    gap: 6,
    bg: active() ? t().accentSubtle : "#00000000",
    fg: active() ? t().accent : t().textSecondary,
    hover: { bg: t().surfaceHover },
    animate: { colors: true },
  });

  const controlsPage = (pageId: string) => {
    const found = findPage("controls", pageId);
    if (!found) return null;
    return (
      <ControlsPage
        key={pageId}
        pageId={pageId}
        groupTitle={found.group.title}
        pageTitle={found.page.title}
        app={app}
        signals={signals}
        activeTab={activeTab}
      />
    );
  };

  const controlsSwitch = (
    <>
      <Show when={() => activePage.get() === "button"}>{controlsPage("button")}</Show>
      <Show when={() => activePage.get() === "checkbox"}>{controlsPage("checkbox")}</Show>
      <Show when={() => activePage.get() === "checkbox-group"}>{controlsPage("checkbox-group")}</Show>
      <Show when={() => activePage.get() === "switch"}>{controlsPage("switch")}</Show>
      <Show when={() => activePage.get() === "toggle"}>{controlsPage("toggle")}</Show>
      <Show when={() => activePage.get() === "toggle-group"}>{controlsPage("toggle-group")}</Show>
      <Show when={() => activePage.get() === "radio-group"}>{controlsPage("radio-group")}</Show>
      <Show when={() => activePage.get() === "slider"}>{controlsPage("slider")}</Show>
      <Show when={() => activePage.get() === "toolbar"}>{controlsPage("toolbar")}</Show>
    </>
  );

  return (
    <ThemeProvider appearance={app}>
      <Column style={() => ({ w: 920, h: 700, bg: t().background })}>
        <Column style={() => ({ w: "fill", px: 16, pt: 12, pb: 8, gap: 6, shrink: 0 })}>
          <Row style={() => ({ justify: "spaceBetween", align: "center", gap: 12, w: "fill" })}>
            <Column style={{ gap: 2 }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 22, fontWeight: 600, noWrap: true })}>
                mygoui-tsx Gallery
              </Text>
              <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
                Headless parity gallery · Controls 9/9 · 12 groups as placeholders
              </Text>
            </Column>
            <Row style={{ gap: 8, align: "center" }}>
              <Button variant="secondary" size="small" onClick={() => app.dark.set(!app.dark.get())}>
                Toggle theme
              </Button>
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  const idx = Accents.indexOf(app.accent.get() as AccentName);
                  app.accent.set(Accents[(idx + 1) % Accents.length]);
                }}
              >
                Next accent
              </Button>
              <Button
                variant="ghost"
                size="small"
                onClick={() => app.reduceMotion.set(!app.reduceMotion.get())}
              >
                Toggle motion
              </Button>
            </Row>
          </Row>
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>
            {() =>
              "theme: " +
              (app.dark.get() ? "dark" : "light") +
              " / accent: " +
              app.accent.get() +
              " / reduce-motion: " +
              (app.reduceMotion.get() ? "on" : "off")
            }
          </Text>
        </Column>

        <Row style={() => ({ w: "fill", grow: 1, direction: "horizontal", align: "start", gap: 0 })}>
          <ScrollView
            label="gallery-nav"
            style={() => ({ w: 224, h: "fill", bg: t().surfaceMuted, py: 8, px: 8, gap: 4 })}
          >
            <Column style={{ w: "fill", gap: 4 }}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 600, noWrap: true })}>
                UIArc
              </Text>
              <ButtonBase
                label="nav-foundations"
                onClick={() => go("uiarc", "foundations")}
                style={navButtonStyle(() => activeGroup.get() === "uiarc")}
              >
                <Text style={{ fontSize: 12, noWrap: true }}>Foundations</Text>
              </ButtonBase>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 600, noWrap: true })}>
                Headless
              </Text>
              {GROUPS.map((group: GroupEntry) => (
                <Column key={group.id} style={{ w: "fill", gap: 1 }}>
                  <Row
                    label={"nav-group-" + group.title}
                    style={() => ({
                      w: "fill",
                      px: 4,
                      py: 3,
                      gap: 6,
                      align: "center",
                      justify: "spaceBetween",
                    })}
                  >
                    <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 600, noWrap: true })}>
                      {group.title}
                    </Text>
                    <Badge
                      label={"nav-count-" + group.id}
                      tone={group.implemented ? "success" : "neutral"}
                      size="small"
                    >
                      {String(group.pages.length)}
                    </Badge>
                  </Row>
                  {group.pages.map((page) => (
                    <ButtonBase
                      key={page.id}
                      label={"nav-" + page.id}
                      onClick={() => go(group.id, page.id)}
                      style={navButtonStyle(isActive(group.id, page.id))}
                    >
                      <Text style={{ fontSize: 12, noWrap: true }}>{page.title}</Text>
                      {group.implemented ? null : (
                        <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                          TODO
                        </Text>
                      )}
                    </ButtonBase>
                  ))}
                </Column>
              ))}
            </Column>
          </ScrollView>

          <ScrollView
            label="gallery-main"
            style={() => ({
              w: "fill",
              h: "fill",
              grow: 1,
              bg: t().background,
              p: 20,
              gap: 14,
            })}
          >
            <Column style={{ w: "fill", gap: 14 }}>
              <Show when={() => activeGroup.get() === "uiarc"}>
                <FoundationsPage app={app} count={count} loading={loading} />
              </Show>
              <Show when={() => activeGroup.get() === "controls"}>{controlsSwitch}</Show>
              <Show when={() => activeGroup.get() !== "uiarc" && activeGroup.get() !== "controls"}>
                <PlaceholderPage activeGroup={activeGroup} activePage={activePage} app={app} />
              </Show>
            </Column>
          </ScrollView>
        </Row>
      </Column>
    </ThemeProvider>
  );
}
