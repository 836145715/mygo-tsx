import { Box, Column, Row, Text } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { UIArcButton, UIArcTitleBar } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";
import { previewContext } from "../controls/preview-context";

const TRAFFIC = ["#ff5f57", "#febc2e", "#28c840"];

export default defineControlPage({
  summary: "Draggable native-integrated TitleBar clearing macOS traffic lights via Context.TitleBar plus WindowOptions & ApplyWindowTheme.",
  code: [
    'import { UIArcTitleBar } from "mygoui-tsx";',
    "",
    '<UIArcTitleBar title="Workspace · Preview" minHeight={48} embedded',
    "  leading={<TrafficLights />} trailing={<ShareButton />} />",
  ].join("\n"),
  api: [
    { name: "WindowOptions / ConfigureWindow", type: "window chrome helpers", defaultValue: "—", description: "Hidden-inset titlebar defaults, traffic-light alignment and light-dark backing (native host API)." },
    { name: "title / leading / trailing / center", type: "Reactive<string> / slots", defaultValue: "—", description: "Centered 14px Medium title with optional leading and trailing groups." },
    { name: "minHeight / borderless / embedded", type: "number / boolean", defaultValue: "52 / false / false", description: "Titlebar height, bottom hairline toggle and embedded preview mode." },
    { name: "showWindowControls / onMinimize / onMaximize / onClose", type: "boolean / callbacks", defaultValue: "false / —", description: "Optional 32px Lucide icon window control buttons." },
  ],
  keyboard: [
    { keys: "Tab", description: "Move focus across leading, trailing and window control buttons." },
    { keys: "Enter / Space", description: "Activate the focused window control." },
  ],
  accessibility: "The bar is named banner chrome with labelled 32px window control buttons, 14% danger hover on close and token-driven hover/pressed states.",
  related: ["Scaffold", "Blocks & Chrome", "Sidebar"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t } = previewContext(app);
  return (
    <Column style={{ w: "fill", maxW: 640, gap: 10, align: "start" }}>
      <Column
        style={(): StyleSpec => ({
          w: "fill",
          minW: 0,
          radius: 16,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
          overflow: "clip",
          gap: 0,
        })}
      >
        <UIArcTitleBar
          label="Workspace preview title bar"
          title="Workspace · Preview"
          minHeight={48}
          embedded
          showWindowControls={false}
          leading={
            <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
              {TRAFFIC.map((color) => (
                <Box key={color} style={{ w: 11, h: 11, minW: 11, minH: 11, radius: 9999, bg: color, shrink: 0 }} />
              ))}
            </Row>
          }
          trailing={
            <UIArcButton
              label="Share workspace"
              text="Share"
              variant="secondary"
              size="small"
            />
          }
          style={(): StyleSpec => ({ borderBottomWidth: 1 })}
        />
        <Box
          style={(): StyleSpec => ({
            w: "fill",
            minW: 0,
            p: 20,
          })}
        >
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontSize: 12,
              lineHeight: 1.45,
              noWrap: false,
            })}
          >
            Look at the top of this very Gallery window—powered by TitleBar + WindowOptions!
          </Text>
        </Box>
      </Column>
    </Column>
  );
});
