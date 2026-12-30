import { Box, Column, Row, Text } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import {
  Badge,
  Button,
  Kbd,
  Separator,
  themedTokens,
  Spinner,
  type Appearance,
  type BadgeTone,
  type ButtonVariant,
  type Tokens,
} from "mygoui-tsx";
import { pageLayout, useViewport } from "../responsive";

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

const tokenSwatches: Array<{ key: string; pick: (t: Tokens) => string }> = [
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

export interface FoundationsProps {
  app: Appearance;
  count: Signal<number>;
  loading: Signal<boolean>;
}

export function FoundationsPage(props: FoundationsProps) {
  const { app, count, loading } = props;
  const t = () => themedTokens(app);
  const vp = useViewport();
  const layout = () => pageLayout(vp.width());
  const heading = () => ({
    fg: t().foreground,
    fontSize: vp.isPhone() ? 15 : 16,
    fontWeight: 500,
    noWrap: false,
  });
  const body = () => ({ fg: t().textSecondary, fontSize: 14, lineHeight: 1.5, noWrap: false });
  return (
    <Column
      label="page-content"
      style={() => {
        const l = layout();
        return {
          w: "fill",
          minW: 0,
          maxW: 860,
          alignSelf: "center",
          pt: l.pt,
          pb: l.pb,
          px: l.px,
          gap: 10,
        };
      }}
    >
      <Column style={{ w: "fill", gap: 8 }}>
        <Row
          style={() => ({
            direction: "horizontal",
            align: "center",
            gap: 6,
            w: "fill",
            minW: 0,
            shrink: 0,
            wrap: true,
          })}
        >
          <Text style={() => ({ fg: t().textSecondary, fontSize: 12, fontWeight: 500, noWrap: true })}>
            UIArc
          </Text>
          <Text style={() => ({ fg: t().textMuted, fontSize: 13, noWrap: true })}>›</Text>
          <Text
            style={() => ({
              fg: t().foreground,
              fontSize: 12,
              fontWeight: 600,
              noWrap: true,
            })}
          >
            Foundations
          </Text>
        </Row>
        <Text
          label="page-title"
          style={() => {
            const l = layout();
            return {
              fg: t().foreground,
              fontSize: l.titleSize,
              fontWeight: 500,
              letterSpacing: l.titleTracking,
              lineHeight: 1.15,
              noWrap: false,
            };
          }}
        >
          UIArc Foundations
        </Text>
        <Text
          style={() => ({
            fg: t().textSecondary,
            fontSize: 15,
            lineHeight: 1.5,
            maxW: 680,
            noWrap: false,
          })}
        >
          Existing theme foundation + 5 base components (Badge, Separator, Kbd, Spinner, Button)
          kept as regression coverage alongside the Headless gallery.
        </Text>
      </Column>

      <Row style={() => ({ gap: 4, align: "center", w: "fill", minW: 0, wrap: true })}>
        {tokenSwatches.map((sw) => (
          <Box
            key={sw.key}
            label={"swatch-" + sw.key}
            style={() => ({
              w: vp.isPhone() ? 34 : 44,
              h: vp.isPhone() ? 18 : 20,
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
      <Row style={() => ({ gap: 8, align: "center", w: "fill", wrap: true })}>
        {badgeTones.slice(0, 5).map((tone) => (
          <Badge key={tone} label={"badge-" + tone} tone={tone} size="medium">
            {tone}
          </Badge>
        ))}
      </Row>
      <Row style={() => ({ gap: 8, align: "center", w: "fill", wrap: true })}>
        {badgeTones.slice(5).map((tone) => (
          <Badge key={tone} label={"badge-" + tone} tone={tone} size="medium">
            {tone}
          </Badge>
        ))}
      </Row>
      <Row style={() => ({ gap: 8, align: "center", w: "fill", wrap: true })}>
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

      <Row style={() => ({ minH: 28, gap: 10, align: "center", wrap: true })}>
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
      <Row style={() => ({ gap: 8, align: "center", w: "fill", wrap: true })}>
        {variants.map((variant) => (
          <Button key={variant} label={"btn-" + variant} variant={variant}>
            {capitalize(variant)}
          </Button>
        ))}
      </Row>
      <Row style={() => ({ gap: 8, align: "center", w: "fill", wrap: true })}>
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
      <Row style={() => ({ gap: 8, align: "center", w: "fill", wrap: true })}>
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
      <Row style={() => ({ gap: 8, align: "center", w: "fill", wrap: true })}>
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
