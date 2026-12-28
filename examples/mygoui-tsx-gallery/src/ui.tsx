import { signal, Column, Row, Box, Text } from "@mygo-tsx/core";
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

export default function App() {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const count = signal(0);
  const loading = signal(false);
  const t = () => Palette(app.dark.get(), app.accent.get());
  const heading = () => ({ fg: t().foreground, fontSize: 16, fontWeight: 600 });
  const body = () => ({ fg: t().textSecondary, fontSize: 13 });

  return (
    <ThemeProvider appearance={app}>
      <Column style={() => ({ p: 20, gap: 12, w: 900, h: 680, bg: t().background })}>
        <Row style={{ justify: "spaceBetween", align: "center", gap: 12 }}>
          <Column style={{ gap: 2 }}>
            <Text style={() => ({ fg: t().foreground, fontSize: 24, fontWeight: 600 })}>
              mygoui-tsx Gallery
            </Text>
            <Text style={body}>UIArc theme foundation + 5 base components</Text>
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

        <Text style={body}>
          {() =>
            "theme: " +
            (app.dark.get() ? "dark" : "light") +
            " / accent: " +
            app.accent.get() +
            " / reduce-motion: " +
            (app.reduceMotion.get() ? "on" : "off")
          }
        </Text>

        <Row style={{ gap: 6, align: "center" }}>
          {tokenSwatches.map((sw) => (
            <Box
              label={"swatch-" + sw.key}
              style={() => ({ w: 56, h: 20, radius: 6, bg: sw.pick(t()), borderWidth: 1, borderColor: t().border })}
            />
          ))}
        </Row>

        <Separator label="sep-h" />

        <Text style={heading}>Badges</Text>
        <Row style={{ gap: 8, align: "center", w: "fill" }}>
          {badgeTones.map((tone) => (
            <Badge label={"badge-" + tone} tone={tone} size="medium">
              {tone}
            </Badge>
          ))}
        </Row>
        <Row style={{ gap: 8, align: "center", w: "fill" }}>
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

        <Row style={{ h: 28, gap: 10, align: "center" }}>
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
        <Row style={{ gap: 8, align: "center", w: "fill" }}>
          {variants.map((variant) => (
            <Button label={"btn-" + variant} variant={variant}>
              {capitalize(variant)}
            </Button>
          ))}
        </Row>
        <Row style={{ gap: 8, align: "center", w: "fill" }}>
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
        <Row style={{ gap: 8, align: "center", w: "fill" }}>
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
          <Button label="btn-start-load" variant="secondary" onClick={() => loading.set(true)}>
            Start load
          </Button>
          <Button label="btn-stop-load" variant="ghost" onClick={() => loading.set(false)}>
            Stop load
          </Button>
          <Button label="btn-increment" variant="primary" onClick={() => count.update((n) => n + 1)}>
            Increment
          </Button>
        </Row>
        <Row style={{ gap: 12, align: "center" }}>
          <Text style={body}>{() => "clicks: " + count.get()}</Text>
          <Text style={body}>{() => "loading: " + (loading.get() ? "yes" : "no")}</Text>
        </Row>
      </Column>
    </ThemeProvider>
  );
}
