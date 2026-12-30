package drift

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func findRepositoryRoot(t *testing.T) string {
	t.Helper()
	dir, err := filepath.Abs(".")
	if err != nil {
		t.Fatal(err)
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			if st, schemaErr := os.Stat(filepath.Join(dir, "schema", "components")); schemaErr == nil && st.IsDir() {
				return dir
			}
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			t.Fatal("repository root not found")
		}
		dir = parent
	}
}

func TestRepositoryComponentgenInSync(t *testing.T) {
	root := findRepositoryRoot(t)
	issues, summary := CheckComponentgen(root)
	if len(issues) != 0 {
		t.Fatalf("componentgen issues:\n%s", strings.Join(issues, "\n"))
	}
	if summary == "" || summary == "failed" {
		t.Fatalf("unexpected componentgen summary %q", summary)
	}
}

func TestCheckComponentgenReportsMissingRoot(t *testing.T) {
	issues, summary := CheckComponentgen(t.TempDir())
	if len(issues) == 0 {
		t.Fatal("missing manifest root should report an issue")
	}
	if summary != "failed" {
		t.Fatalf("summary = %q, want failed", summary)
	}
}
