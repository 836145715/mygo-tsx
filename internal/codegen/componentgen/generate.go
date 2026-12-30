package componentgen

import (
	"bytes"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// WriteOptions controls repository write behavior.
type WriteOptions struct {
	// UpdateDocs updates the exact count tokens in the current docs after the
	// generated code files are written.
	UpdateDocs bool
}

// RenderRepo loads the manifest under root and renders all generated files.
func RenderRepo(root string) (map[string][]byte, []*Manifest, error) {
	manifests, err := Load(root)
	if err != nil {
		return nil, nil, err
	}
	out, err := Render(manifests)
	if err != nil {
		return nil, nil, err
	}
	return out, manifests, nil
}

// Write validates the manifest and writes all generated files under root.
// Existing files are overwritten only when their content differs. When
// opts.UpdateDocs is set, the exact docs count tokens are updated as well.
func Write(root string, opts WriteOptions) ([]string, error) {
	manifests, err := Load(root)
	if err != nil {
		return nil, err
	}
	if issues := Validate(root, manifests); len(issues) > 0 {
		return nil, fmt.Errorf("componentgen: manifest validation failed:\n  - %s", strings.Join(issues, "\n  - "))
	}
	out, err := Render(manifests)
	if err != nil {
		return nil, err
	}
	var changed []string
	for _, rel := range GeneratedPaths() {
		expected, ok := out[rel]
		if !ok {
			return changed, fmt.Errorf("componentgen: missing render output for %s", rel)
		}
		abs := filepath.Join(root, filepath.FromSlash(rel))
		if existing, err := os.ReadFile(abs); err == nil && bytes.Equal(existing, expected) {
			continue
		}
		if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
			return changed, fmt.Errorf("componentgen: create dir for %s: %w", rel, err)
		}
		if err := os.WriteFile(abs, expected, 0o644); err != nil {
			return changed, fmt.Errorf("componentgen: write %s: %w", rel, err)
		}
		changed = append(changed, rel)
	}
	if opts.UpdateDocs {
		docsChanged, err := UpdateDocCounts(root, manifests)
		if err != nil {
			return changed, err
		}
		changed = append(changed, docsChanged...)
	}
	return changed, nil
}

// Check verifies that the committed generated files and docs count tokens
// match the manifest under root. It never writes to the repository.
func Check(root string) (issues []string, err error) {
	manifests, err := Load(root)
	if err != nil {
		return nil, err
	}
	issues = append(issues, Validate(root, manifests)...)
	out, err := Render(manifests)
	if err != nil {
		return nil, err
	}
	for _, rel := range GeneratedPaths() {
		expected, ok := out[rel]
		if !ok {
			issues = append(issues, fmt.Sprintf("missing render output for %s", rel))
			continue
		}
		abs := filepath.Join(root, filepath.FromSlash(rel))
		committed, readErr := os.ReadFile(abs)
		if readErr != nil {
			issues = append(issues, fmt.Sprintf("%s: missing generated file (run go run ./cmd/componentgen)", rel))
			continue
		}
		if !bytes.Equal(committed, expected) {
			issues = append(issues, fmt.Sprintf("%s is stale (run go run ./cmd/componentgen)", rel))
		}
	}
	for _, issue := range DocCountIssues(root, manifests) {
		issues = append(issues, fmt.Sprintf("%s (run go run ./cmd/componentgen -update-docs)", issue))
	}
	return issues, nil
}
