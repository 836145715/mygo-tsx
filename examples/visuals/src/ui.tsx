import {
  signal,
  Show,
  Column,
  Row,
  Box,
  Text,
  Button,
  Svg,
  Canvas,
  ShaderBox,
  type CanvasCommand,
} from "@mygo-tsx/core";

const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect x="4" y="4" width="56" height="56" rx="12" fill="#3b82f6"/>
  <circle cx="32" cy="32" r="14" fill="#ffffff"/>
</svg>`;

const heroAnim = {
  duration: 240,
  easing: "easeInOut" as const,
  position: true,
  size: true,
  fly: true,
};

export default function App() {
  const panel = signal(true);
  const detail = signal(false);
  const canvasAlt = signal(false);

  const canvasCommands = (): CanvasCommand[] => {
    const base: CanvasCommand[] = [
      ["rect", 0, 0, 120, 80, "surface"],
      ["line", 0, 20, 120, 20, 2, "border"],
    ];
    if (canvasAlt.get()) {
      base.push(["circle", 60, 48, 20, "accent"]);
      base.push(["text", "alt", 8, 40, "fg", 14]);
    } else {
      base.push(["rect", 36, 32, 48, 28, "accent", 8]);
      base.push(["text", "base", 8, 40, "fg", 14]);
    }
    return base;
  };

  return (
    <Column style={{ p: 16, gap: 12, bg: "background", w: 860, h: 620 }}>
      <Text style={{ fontSize: 20, fg: "fg" }}>mygo-tsx Visuals</Text>
      <Row style={{ gap: 10, align: "center" }}>
        <Button
          style={{ bg: "accent", fg: "accentText", p: 8, radius: 6, hover: { bg: "accentHover" } }}
          onClick={() => panel.set(!panel.get())}
        >
          Toggle animation
        </Button>
        <Button style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }} onClick={() => detail.set(!detail.get())}>
          Toggle shared element
        </Button>
        <Button style={{ bg: "surface", fg: "fg", p: 8, radius: 6 }} onClick={() => canvasAlt.set(!canvasAlt.get())}>
          Update canvas
        </Button>
        <Text style={{ fg: "fg" }}>{() => (panel.get() ? "anim: on" : "anim: off")}</Text>
        <Text style={{ fg: "fg" }}>{() => (detail.get() ? "detail: on" : "detail: off")}</Text>
        <Text style={{ fg: "fg" }}>{() => (canvasAlt.get() ? "canvas: alt" : "canvas: base")}</Text>
      </Row>

      <Row style={{ gap: 16, align: "start" }}>
        <Show when={() => panel.get()} fallback={<Text style={{ fg: "muted" }}>Motion panel hidden</Text>}>
          <Box
            style={{
              w: 260,
              p: 12,
              radius: 10,
              bg: "surface",
              opacity: 1,
              enter: { opacity: 0, y: 10, scale: 0.97 },
              exit: { opacity: 0, y: -8, scale: 0.97 },
              animate: { spring: "snappy", colors: true, opacity: true, pose: true },
            }}
          >
            <Column style={{ gap: 6 }}>
              <Text style={{ fg: "fg", fontSize: 16 }}>Motion panel</Text>
              <Text style={{ fg: "muted" }}>s.Enter / s.Exit + spring transition</Text>
            </Column>
          </Box>
        </Show>

        <Show
          when={() => detail.get()}
          fallback={
            <Box
              label="shared-card"
              matchId="visuals-hero"
              animate={heroAnim}
              style={{ w: 96, h: 64, radius: 8, bg: "accent" }}
            >
              <Row style={{ p: 10, gap: 6, align: "center" }}>
                <Svg svg={logoSvg} style={{ w: 24, h: 24 }} />
                <Text style={{ fg: "accentText" }}>thumb</Text>
              </Row>
            </Box>
          }
        >
          <Box
            label="shared-card"
            matchId="visuals-hero"
            animate={heroAnim}
            style={{ w: 280, h: 140, radius: 14, bg: "accent" }}
          >
            <Column style={{ p: 14, gap: 8 }}>
              <Svg label="visuals-svg" svg={logoSvg} style={{ w: 36, h: 36 }} />
              <Text style={{ fg: "accentText", fontSize: 16 }}>Shared detail</Text>
            </Column>
          </Box>
        </Show>
      </Row>

      <Row style={{ gap: 16, align: "start" }}>
        <Column style={{ gap: 4 }}>
          <Text style={{ fg: "muted" }}>Canvas (offscreen cache)</Text>
          <Canvas
            label="visuals-canvas"
            width={120}
            height={80}
            commands={canvasCommands}
            style={{ w: 120, h: 80, radius: 6 }}
          />
        </Column>

        <Column style={{ gap: 4 }}>
          <Text style={{ fg: "muted" }}>ShaderBox presets</Text>
          <Row style={{ gap: 8 }}>
            <ShaderBox
              label="shader-shimmer"
              preset="shimmer"
              fps={30}
              uniforms={{ speed: 1 }}
              style={{ w: 80, h: 56, radius: 8 }}
            />
            <ShaderBox
              label="shader-wave"
              preset="wave"
              fps={30}
              uniforms={{ speed: 1.2, amplitude: 6, frequency: 18 }}
              style={{ w: 80, h: 56, radius: 8 }}
            />
            <ShaderBox
              label="shader-mesh"
              preset="meshGradient"
              fps={30}
              uniforms={{ speed: 0.6 }}
              style={{ w: 80, h: 56, radius: 8 }}
            />
            <ShaderBox
              label="shader-blur"
              preset="blur"
              uniforms={{ tint: "#336699", blur: 10 }}
              style={{ w: 80, h: 56, radius: 8 }}
            />
          </Row>
        </Column>
      </Row>
    </Column>
  );
}
