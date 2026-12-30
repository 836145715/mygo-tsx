import { Column, Row, Text, signal } from "@mygo-tsx/core";
import { HeadlessDropZone, UIArcButton } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "./types";
import { previewContext } from "./preview-context";

export default defineControlPage({
  summary: "Hover a drop zone, browse files, and accept or reject simulated drops by type.",
  code: [
    'import { signal } from "@mygo-tsx/core";',
    'import { HeadlessDropZone } from "mygoui-tsx";',
    "",
    'const files = signal(["brief.pdf"]);',
    "",
    "<HeadlessDropZone",
    '  label="Project assets"',
    '  accept=".pdf,.png"',
    "  files={files}",
    "  renderFooter={(state) => <DropActions drop={state.drop} />}",
    "/>",
  ].join("\n"),
  api: [
    { name: "files / defaultFiles", type: "Reactive<string[]>", defaultValue: "[]", description: "Accepted file names." },
    { name: "accept", type: "Reactive<string>", defaultValue: "all", description: "Comma-separated extension list used to accept or reject drops." },
    { name: "drop(names) state", type: "(names: string[]) => void", defaultValue: "—", description: "Host/OS bridge entry point exposed on render state and renderFooter." },
    { name: "onBrowse / onDrop / onReject", type: "callbacks", defaultValue: "—", description: "Browse, accepted-drop and rejected-drop notifications." },
  ],
  keyboard: [
    { keys: "Enter / Space", description: "Open the host browse callback from the focused zone." },
    { keys: "Tab", description: "Move between the zone, drop simulations, file removal and clear controls." },
  ],
  accessibility: "The zone is a labelled browse button that announces drag-over text; accepted files are a named list with per-file Remove buttons and Clear files action.",
  related: ["File dropzone", "File upload", "Swipe actions"],
}, (props: ControlPreviewProps): unknown => {
  const { app } = props;
  const { t, stateStyle } = previewContext(app);
  const files = signal(["brief.pdf"]);
  const browsed = signal(0);
  const accepted = signal(0);
  const rejectedCount = signal(0);
  return (
    <Column style={{ w: "fill", maxW: 440, gap: 10, align: "start" }}>
      <HeadlessDropZone
        label="Project assets"
        description="Drop files here or browse (.pdf, .png)"
        activeLabel="Release to drop files"
        accept=".pdf,.png"
        files={files}
        onBrowse={() => browsed.set(browsed.get() + 1)}
        onDrop={(list) => accepted.set(accepted.get() + list.length)}
        onReject={(list) => rejectedCount.set(rejectedCount.get() + list.length)}
        style={{ w: "fill", gap: 8 }}
        zoneStyle={(): any => ({
          direction: "vertical",
          align: "center",
          justify: "center",
          w: "fill",
          minH: 92,
          p: 14,
          radius: 14,
          borderWidth: 1,
          borderColor: t().borderStrong,
          bg: t().surfaceMuted,
          cursor: "pointer",
          hover: { borderColor: t().accent, bg: t().surfaceHover },
          pressed: { bg: t().surfacePressed },
          disabled: { opacity: 0.5, cursor: "default" },
        })}
        activeStyle={(): any => ({
          borderColor: t().accent,
          bg: t().accentSubtle,
        })}
        hintStyle={(): any => ({ fg: t().textSecondary, fontSize: 12, noWrap: false })}
        statusStyle={(): any => ({ fg: t().danger, fontSize: 12, noWrap: true })}
        listStyle={{ w: "fill", gap: 6 }}
        fileStyle={(): any => ({
          direction: "horizontal",
          align: "center",
          gap: 8,
          w: "fill",
          p: 8,
          px: 10,
          radius: 10,
          borderWidth: 1,
          borderColor: t().border,
          bg: t().surface,
        })}
        fileTextStyle={(): any => ({ grow: 1, minW: 0, fg: t().foreground, fontSize: 12, noWrap: true })}
        actionStyle={(): any => ({
          w: "fit",
          h: 26,
          minH: 26,
          px: 8,
          radius: 7,
          borderWidth: 0,
          bg: "#00000000",
          fg: t().textSecondary,
          fontSize: 11,
          cursor: "pointer",
          hover: { bg: t().surfaceHover },
        })}
        renderFooter={(state) => (
          <Column style={{ w: "fill", gap: 6 }}>
            <Text style={stateStyle}>
              {() =>
                "drop: " +
                (state.dragOver() ? "drag-over" : "idle") +
                " / files: " +
                (state.files().join(",") || "(none)") +
                " / browse: " +
                browsed.get() +
                " / accepted: " +
                accepted.get() +
                " / rejected: " +
                rejectedCount.get()
              }
            </Text>
            <Text style={stateStyle}>
              {() =>
                "status: " +
                state.status() +
                " / last-reject: " +
                (state.rejected().join(",") || "(none)")
              }
            </Text>
            <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
              <UIArcButton
                label="Simulate drop valid"
                text="Simulate drop valid"
                variant="secondary"
                size="small"
                onClick={() => state.drop(["spec.pdf", "logo.png"])}
              />
              <UIArcButton
                label="Simulate drop invalid"
                text="Simulate drop invalid"
                variant="ghost"
                size="small"
                onClick={() => state.drop(["readme.exe"])}
              />
            </Row>
          </Column>
        )}
      />
    </Column>
  );
});
