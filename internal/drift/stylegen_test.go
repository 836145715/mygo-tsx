package drift

import (
	"strings"
	"testing"
)

func TestRepositoryStylegenInSync(t *testing.T) {
	root := findRepositoryRoot(t)
	issues, summary := CheckStylegen(root)
	if len(issues) != 0 {
		t.Fatalf("stylegen issues:\n%s", strings.Join(issues, "\n"))
	}
	if summary == "" || summary == "failed" {
		t.Fatalf("unexpected stylegen summary %q", summary)
	}
}

func TestCheckStylegenReportsMissingRoot(t *testing.T) {
	issues, summary := CheckStylegen(t.TempDir())
	if len(issues) == 0 {
		t.Fatal("missing schema root should report an issue")
	}
	if summary != "failed" {
		t.Fatalf("summary = %q, want failed", summary)
	}
}
