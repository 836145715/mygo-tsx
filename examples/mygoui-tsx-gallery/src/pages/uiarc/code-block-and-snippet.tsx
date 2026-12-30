import { Column } from "@mygo-tsx/core";
import { UIArcCodeBlock, UIArcSnippet } from "mygoui-tsx";
import { defineControlPage, type ControlPreviewProps } from "../controls/types";

const MAIN_GO = `package main

import (
	kit "github.com/Cyenoch/mygoui/uiarc"
	"github.com/egoist/mygo"
	"github.com/egoist/mygo/ui"
)

func main() {
	mygo.App.WhenReady(func() {
		mygo.NewWindow(kit.WindowOptions(kit.WindowChrome{
			Title:   "Hello mygoui",
			Content: ui.View(func() { kit.Button("Click me", kit.ButtonOptions{}) }),
		}))
	})
	_ = mygo.App.Run()
}`;

export default defineControlPage({
  summary: "Syntax-highlighted CodeBlock powered by mygo/ui/syntax and single-line Snippet command bar.",
  code: [
    '<UIArcSnippet command="go get github.com/Cyenoch/mygoui" prefix="$" notifyToast />',
    "",
    '<UIArcCodeBlock',
    '  code={sourceCode}',
    '  filename="main.go"',
    '  language="go"',
    "  lineNumbers",
    "  lineNumbersToggle",
    "  notifyToast",
    "/>",
  ].join("\n"),
  api: [
    { name: "filename / language", type: "string", defaultValue: "—", description: "Header label and tokenizer language selector." },
    { name: "lineNumbers / lineNumbersToggle", type: "boolean", defaultValue: "false", description: "Initial gutter visibility and interactive # toggle." },
    { name: "highlightLines / maxLines", type: "number[] / number", defaultValue: "—", description: "Emphasized rows and Show-all collapse threshold." },
  ],
  keyboard: [
    { keys: "Tab", description: "Code and command bars are focusable; header buttons expose Copy code and Toggle line numbers." },
  ],
  accessibility: "Code blocks are labelled groups named after the filename or language; line numbers are unselectable gutter text.",
  related: ["JSON viewer", "Markdown view", "Diff viewer"],
}, (props: ControlPreviewProps): unknown => {
  void props;
  return (
    <Column style={{ w: "fill", maxW: 560, gap: 12, align: "start" }}>
      <UIArcSnippet command="go run ./cmd/gallery" prefix="$" notifyToast />
      <UIArcCodeBlock
        code={MAIN_GO}
        filename="main.go"
        language="go"
        lineNumbers
        lineNumbersToggle
        highlightLines={[11]}
        notifyToast
      />
    </Column>
  );
});
