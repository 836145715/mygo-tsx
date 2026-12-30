package drift

import (
	"strings"
	"testing"
)

func TestRepositoryNativegenInSync(t *testing.T) {
	root := findRepositoryRoot(t)
	issues, summary := CheckNativegen(root)
	if len(issues) != 0 {
		t.Fatalf("nativegen issues:\n%s", strings.Join(issues, "\n"))
	}
	if !strings.Contains(summary, "in sync") {
		t.Fatalf("nativegen summary = %q, want in sync", summary)
	}
}

func TestCheckNativegenReportsMissingRoot(t *testing.T) {
	issues, summary := CheckNativegen(t.TempDir())
	if len(issues) == 0 {
		t.Fatal("missing schema root should report an issue")
	}
	if summary != "failed" {
		t.Fatalf("summary = %q, want failed", summary)
	}
	if !strings.Contains(strings.Join(issues, "\n"), "schema/native/props.json") {
		t.Fatalf("issue missing schema path: %v", issues)
	}
}
