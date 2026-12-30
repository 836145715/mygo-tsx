import { Box, Button, Column, Text } from "@mygo-tsx/core";
import { useCustomTheme } from "./theme";
import { useSession } from "./session";

export interface PanelProps {
  label: string;
  children?: unknown;
}

/** Custom styled surface consuming the third-party token context. */
export function Panel(props: PanelProps) {
  const theme = useCustomTheme();
  return (
    <Column
      label={props.label}
      style={() => ({
        bg: theme.tokens.surface,
        borderColor: theme.tokens.border,
        borderWidth: 1,
        radius: theme.tokens.radius,
        p: 12,
        gap: theme.spacing,
        w: "fill",
      })}
    >
      {props.children}
    </Column>
  );
}

export interface AccentButtonProps {
  label: string;
  onClick: () => void;
  children?: unknown;
}

export function AccentButton(props: AccentButtonProps) {
  const theme = useCustomTheme();
  return (
    <Button
      label={props.label}
      onClick={props.onClick}
      style={() => ({
        bg: theme.tokens.accent,
        fg: theme.tokens.accentText,
        borderColor: theme.tokens.border,
        borderWidth: 1,
        radius: theme.tokens.radius,
        p: 8,
      })}
    >
      {props.children ?? props.label}
    </Button>
  );
}

export interface TokenSwatchProps {
  label: string;
  token: "surface" | "accent" | "bg";
}

export function TokenSwatch(props: TokenSwatchProps) {
  const theme = useCustomTheme();
  return (
    <Box
      label={props.label}
      style={() => ({
        w: 36,
        h: 20,
        radius: 4,
        bg: theme.tokens[props.token],
      })}
    />
  );
}

export function ThemeSummary(props: { label: string }) {
  const theme = useCustomTheme();
  return (
    <Text label={props.label} style={{ fg: theme.tokens.muted, fontSize: 12 }}>
      {`theme:${theme.mode} accent:${theme.accent} tag:${theme.tokens.tag} spacing:${theme.spacing}`}
    </Text>
  );
}

export function ClickMeter() {
  const theme = useCustomTheme();
  const session = useSession();
  return (
    <Text label="session-summary" style={{ fg: theme.tokens.ink, fontSize: 13 }}>
      {`session:${session.clicks}:${session.lastAction}`}
    </Text>
  );
}

export interface MotionShowcaseProps {
  wide: () => boolean;
  warm: () => boolean;
}

/** Custom styled motion surfaces driven by reusable custom animate tokens. */
export function MotionShowcase(props: MotionShowcaseProps) {
  const theme = useCustomTheme();
  return (
    <Column label="motion-showcase" style={{ gap: 8 }}>
      <Box
        label="spring-track"
        style={() => ({
          w: props.wide() ? 180 : 64,
          h: 16,
          radius: 8,
          bg: theme.tokens.accent,
          animate: theme.motion.spring,
        })}
      />
      <Box
        label="curve-badge"
        style={() => ({
          w: 64,
          h: 16,
          radius: 8,
          bg: props.warm() ? theme.tokens.accent : theme.tokens.surface,
          borderColor: theme.tokens.border,
          borderWidth: 1,
          opacity: props.warm() ? 1 : 0.55,
          animate: theme.motion.curve,
        })}
      />
    </Column>
  );
}
