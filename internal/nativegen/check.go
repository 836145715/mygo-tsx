package nativegen

import (
	"bytes"
	"fmt"
	"go/format"
	"os"
	"path/filepath"
	"strings"
)

type generatedFile struct {
	rel     string
	content []byte
}

// GeneratedFiles renders every generated artifact in deterministic order.
func GeneratedFiles(b *Bundle) ([]generatedFile, error) {
	propsGo, err := RenderPropsGo(b)
	if err != nil {
		return nil, err
	}
	eventsGo, err := RenderEventsGo(b)
	if err != nil {
		return nil, err
	}
	ariaGo, err := RenderAriaGo(b)
	if err != nil {
		return nil, err
	}
	eventsTS, err := RenderEventsTS(b)
	if err != nil {
		return nil, err
	}
	ariaTS, err := RenderAriaTS(b)
	if err != nil {
		return nil, err
	}
	propsTS, err := RenderPropsTS(b)
	if err != nil {
		return nil, err
	}
	propsTest, err := RenderPropsTest(b)
	if err != nil {
		return nil, err
	}
	eventsTest, err := RenderEventsTest(b)
	if err != nil {
		return nil, err
	}
	ariaTest, err := RenderAriaTest(b)
	if err != nil {
		return nil, err
	}
	files := []generatedFile{
		{PropsGoRel, propsGo},
		{EventsGoRel, eventsGo},
		{AriaGoRel, ariaGo},
		{EventsTSRel, eventsTS},
		{AriaTSRel, ariaTS},
		{PropsTSRel, propsTS},
		{PropsTestRel, propsTest},
		{EventsTestRel, eventsTest},
		{AriaTestRel, ariaTest},
	}
	for i := range files {
		if strings.HasSuffix(files[i].rel, ".go") {
			formatted, fmtErr := format.Source(files[i].content)
			if fmtErr != nil {
				return nil, fmt.Errorf("nativegen: format %s: %w", files[i].rel, fmtErr)
			}
			files[i].content = formatted
		}
	}
	return files, nil
}

// RenderMap returns generated contents keyed by repo-relative path.
func RenderMap(b *Bundle) (map[string][]byte, error) {
	files, err := GeneratedFiles(b)
	if err != nil {
		return nil, err
	}
	out := make(map[string][]byte, len(files))
	for _, f := range files {
		out[f.rel] = f.content
	}
	return out, nil
}

// Write writes every generated artifact under root, returning changed paths.
func Write(root string, b *Bundle) ([]string, error) {
	files, err := GeneratedFiles(b)
	if err != nil {
		return nil, err
	}
	var changed []string
	for _, f := range files {
		path := filepath.Join(root, filepath.FromSlash(f.rel))
		if existing, err := os.ReadFile(path); err == nil && bytes.Equal(existing, f.content) {
			continue
		}
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			return changed, fmt.Errorf("nativegen: create %s: %w", filepath.Dir(f.rel), err)
		}
		if err := os.WriteFile(path, f.content, 0o644); err != nil {
			return changed, fmt.Errorf("nativegen: write %s: %w", f.rel, err)
		}
		changed = append(changed, f.rel)
	}
	return changed, nil
}

// Check verifies generated artifacts and index.d.ts wiring without writing.
func Check(root string) (issues []string, summary string, err error) {
	b, err := Load(root)
	if err != nil {
		return nil, "", err
	}
	files, err := GeneratedFiles(b)
	if err != nil {
		return nil, "", err
	}
	for _, f := range files {
		path := filepath.Join(root, filepath.FromSlash(f.rel))
		committed, readErr := os.ReadFile(path)
		if readErr != nil {
			if os.IsNotExist(readErr) {
				issues = append(issues, fmt.Sprintf("%s is missing; run `go run ./cmd/nativegen` to regenerate", f.rel))
			} else {
				issues = append(issues, fmt.Sprintf("%s: %v", f.rel, readErr))
			}
			continue
		}
		if !bytes.Equal(committed, f.content) {
			issues = append(issues, fmt.Sprintf("%s is stale; run `go run ./cmd/nativegen` to regenerate", f.rel))
		}
	}
	issues = append(issues, checkIndexWiring(root)...)
	summary = fmt.Sprintf("%d props/%d components, %d events, %d ARIA props/%d roles: generated Go/TS/tests in sync",
		len(b.PropsByName), len(b.Props.Components), len(b.Events.Events), len(b.Aria.Props), countRoleAliases(b.Aria))
	if len(issues) > 0 {
		summary = fmt.Sprintf("%d nativegen issues", len(issues))
	}
	return issues, summary, nil
}

func countRoleAliases(a *AriaSchema) int {
	n := 0
	for _, r := range a.Roles {
		n += len(r.Names)
	}
	return n
}

var requiredIndexLines = []string{
	`import type { CommonProps } from "./src/props.generated";`,
	`import type { EventPayload } from "./src/events.generated";`,
	`export type { CommonProps, EventPayload };`,
}

func checkIndexWiring(root string) []string {
	path := filepath.Join(root, filepath.FromSlash(IndexDTSRel))
	data, err := os.ReadFile(path)
	if err != nil {
		return []string{fmt.Sprintf("%s: cannot read: %v", IndexDTSRel, err)}
	}
	text := string(data)
	var issues []string
	for _, line := range requiredIndexLines {
		if !containsTrimmedLine(text, line) {
			issues = append(issues, fmt.Sprintf("%s: missing generated declaration wiring line %q", IndexDTSRel, line))
		}
	}
	if strings.Contains(text, "export interface CommonProps") {
		issues = append(issues, fmt.Sprintf("%s: hand-written CommonProps declaration must stay generated in src/props.generated.d.ts", IndexDTSRel))
	}
	if strings.Contains(text, "export interface EventPayload") {
		issues = append(issues, fmt.Sprintf("%s: hand-written EventPayload declaration must stay generated in src/events.generated.d.ts", IndexDTSRel))
	}
	return issues
}

func containsTrimmedLine(text, want string) bool {
	for _, line := range strings.Split(text, "\n") {
		if strings.TrimSpace(line) == want {
			return true
		}
	}
	return false
}
