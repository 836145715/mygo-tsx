import { Column } from "@mygo-tsx/core";
import { UIArcDiffViewer } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const OLD_CODE = `package config

type Server struct {
	Host string
	Port int
	TLS  bool
}

func DefaultServer() Server {
	return Server{Host: "127.0.0.1", Port: 8080}
}`;

const NEW_CODE = `package config

import "time"

type Server struct {
	Host    string
	Port    int
	Timeout time.Duration
	TLS     bool
}

func DefaultServer() Server {
	return Server{
		Host:    "0.0.0.0",
		Port:    8443,
		Timeout: 15 * time.Second,
		TLS:     true,
	}
}`;

export default defineControlPage({
  summary: "Virtualized side-by-side and unified diff viewer powered by beta.13 ui/editor.DiffView with +N/-M stats and Oklab tints.",
  code: [
    "<UIArcDiffViewer",
    "  oldText={oldSource}",
    "  newText={newSource}",
    '  filename="actions.go"',
    '  layout="split"',
    "/>",
  ].join("\n"),
  api: [
    { name: "filename / language", type: "string", defaultValue: "Changes", description: "Header label and syntax highlighter language." },
    { name: "layout", type: '"split" | "unified"', defaultValue: "split", description: "DiffSplit (side-by-side) or DiffUnified." },
    { name: "layoutSignal", type: 'Reactive<"split" | "unified">', defaultValue: "—", description: "Optional caller-owned layout signal for hunk navigation/review." },
  ],
  keyboard: [{ keys: "Tab", description: "Diff content is read-only; Split/Unified and copy buttons are keyboard focusable." }],
  accessibility: "Added and removed rows carry +/- signs and tinted backgrounds so meaning does not rely on color alone.",
  related: ["Code block & Snippet", "Log viewer", "Markdown view"],
}, (props: ControlPreviewProps): unknown => {
  void props;
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 10, align: "start" }}>
      <UIArcDiffViewer
        oldText={OLD_CODE}
        newText={NEW_CODE}
        filename="server.go"
        language="go"
        layout="split"
        maxHeight={280}
        label="Config diff"
      />
    </Column>
  );
});
