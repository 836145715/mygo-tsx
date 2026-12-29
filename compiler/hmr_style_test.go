package compiler_test

import (
	"context"
	"strings"
	"testing"

	"mygotsx/compiler"
)

func TestTransformFSHMRStyleSitesExtractionAndDelta(t *testing.T) {
	base := map[string]string{
		"src/ui.tsx": `import { Box, Column, Text } from "@mygo-tsx/core";
export function App() {
  const style = { bg: "surface" };
  return (
    <Column>
      <Box style={{ bg: "surface", p: 8, hover: { bg: "accent" }, animate: { duration: 120 } }}><Text>static</Text></Box>
      <Box style={style}><Text>var</Text></Box>
      <Box style={() => ({ w: 10 })}><Text>dynamic</Text></Box>
    </Column>
  );
}
`,
	}
	build, err := compiler.TransformFSHMR(context.Background(), hmrFiles(base), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR: %v", err)
	}
	mod := build.Modules[0]
	if len(mod.Styles) != 1 {
		t.Fatalf("extracted styles = %+v, want exactly one static literal", mod.Styles)
	}
	site := mod.Styles[0]
	if site.Site != "src/ui.tsx#App#style0" || !strings.Contains(site.Spec, `bg: "surface"`) {
		t.Fatalf("style site = %+v", site)
	}
	if strings.Contains(mod.Code, "p: 8") || strings.Contains(mod.Code, "duration: 120") {
		t.Fatalf("static style literal leaked into transformed module code:\n%s", mod.Code)
	}
	if !strings.Contains(string(build.Bootstrap), "__mygo_hmr_kernel.styles(") {
		t.Fatal("bootstrap missing initial style bundle registration")
	}
	// The local `const style = {...}` declaration is not instrumented; only the
	// inline JSX literal produced one __mygo_hmr_style call.
	if strings.Count(mod.Code, "__mygo_hmr_style") != 1 {
		t.Fatalf("local style variable was instrumented or module call missing:\n%s", mod.Code)
	}
	// Dynamic style remains unextracted and edits change the component hash.
	changed := map[string]string{"src/ui.tsx": strings.Replace(base["src/ui.tsx"], `w: 10`, `w: 20`, 1)}
	next, err := compiler.TransformFSHMR(context.Background(), hmrFiles(changed), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR dynamic edit: %v", err)
	}
	if next.Modules[0].Components["App"] == mod.Components["App"] {
		t.Fatal("dynamic style edit did not change component hash")
	}
	if len(next.Modules[0].Styles) != 1 {
		t.Fatalf("dynamic edit changed static styles = %+v", next.Modules[0].Styles)
	}

	// Static literal-only edit keeps module/component hashes; delta only carries
	// the style bundle.
	styleChanged := map[string]string{"src/ui.tsx": strings.Replace(base["src/ui.tsx"], `p: 8`, `p: 16`, 1)}
	nextStyle, err := compiler.TransformFSHMR(context.Background(), hmrFiles(styleChanged), "src/ui.tsx")
	if err != nil {
		t.Fatalf("TransformFSHMR style edit: %v", err)
	}
	nextMod := nextStyle.Modules[0]
	if nextMod.Hash != mod.Hash {
		t.Fatalf("style-only edit changed module hash: %s -> %s", mod.Hash, nextMod.Hash)
	}
	if nextMod.Components["App"] != mod.Components["App"] {
		t.Fatal("style-only edit changed component hash")
	}
	script, manifestJSON, err := compiler.BuildHMRUpdate(build, nextStyle, 1)
	if err != nil {
		t.Fatalf("BuildHMRUpdate style-only: %v", err)
	}
	if strings.Contains(string(script), "__hmr.module(") {
		t.Fatalf("style-only delta transmitted module factory:\n%s", script)
	}
	if !strings.Contains(string(script), "__hmr.styles(") {
		t.Fatalf("style-only delta missing styles call:\n%s", script)
	}
	if !strings.Contains(string(manifestJSON), `"updatedStyles":["src/ui.tsx#App#style0"]`) {
		t.Fatalf("manifest missing updatedStyles: %s", manifestJSON)
	}
}
