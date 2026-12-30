import { Column } from "@mygo-tsx/core";
import { UIArcJsonViewer } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const PAYLOAD = {
  service: "edge-gateway",
  version: "2.4.0",
  healthy: true,
  replicas: [
    { region: "iad", latencyMs: 14.2, ready: true },
    { region: "fra", latencyMs: 28.6, ready: true },
  ],
  limits: {
    maxConnections: 4096,
    tlsFallback: null,
  },
};

export default defineControlPage({
  summary: "Virtualized collapsible JSON tree with search highlighting, Oklab type colors, expand/collapse controls, and value/path copy.",
  code: [
    "<UIArcJsonViewer",
    "  data={payload}",
    '  rootName="response"',
    "  defaultExpandDepth={2}",
    "  maxHeight={320}",
    "/>",
  ].join("\n"),
  api: [
    { name: "data", type: "any", defaultValue: "null", description: "Accepts string JSON, maps, slices or structs; parsed strings preserve number lexemes." },
    { name: "defaultExpandDepth", type: "number", defaultValue: "1", description: "Initial expanded depth (Collapsed: true collapses root)." },
    { name: "hideToolbar / hidePathBar", type: "boolean", defaultValue: "false", description: "Hide search/expand toolbar or bottom selected-path bar." },
  ],
  keyboard: [
    { keys: "Up / Down", description: "Move selection across visible JSON rows." },
    { keys: "Enter", description: "Expand or collapse selected object/array node." },
  ],
  accessibility: "The tree is exposed as a labelled group with a path bar announcing the selected node path and type.",
  related: ["Code block & Snippet", "Log viewer", "Diff viewer"],
}, (props: ControlPreviewProps): unknown => {
  void props;
  return (
    <Column style={{ w: "fill", maxW: 540, gap: 10, align: "start" }}>
      <UIArcJsonViewer
        data={PAYLOAD}
        rootName="cluster"
        defaultExpandDepth={2}
        maxHeight={300}
        label="Cluster status JSON"
      />
    </Column>
  );
});
