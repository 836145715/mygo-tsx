package drift

import (
	"regexp"
	"strings"
	"testing"
)

func TestValidateVersionSet(t *testing.T) {
	ok := ValidateVersionSet(
		[]VersionEntry{
			{Source: "a", Value: "0.4.0"},
			{Source: "b", Value: "0.4.0"},
		},
		[]VersionEntry{
			{Source: "p", Value: "1"},
			{Source: "q", Value: "1"},
		},
	)
	if len(ok) != 0 {
		t.Fatalf("expected no issues, got %#v", ok)
	}
	issues := ValidateVersionSet(
		[]VersionEntry{
			{Source: "a", Value: "0.4.0"},
			{Source: "b", Value: "0.5.0"},
		},
		[]VersionEntry{
			{Source: "p", Value: "1"},
			{Source: "q", Value: "2"},
		},
	)
	if len(issues) != 2 {
		t.Fatalf("issues = %#v", issues)
	}
	if !strings.Contains(issues[0], "b = 0.5.0") {
		t.Fatalf("issue[0] = %q", issues[0])
	}
	if !strings.Contains(issues[1], "q = 2") {
		t.Fatalf("issue[1] = %q", issues[1])
	}
}

func TestCheckCountPattern(t *testing.T) {
	re := regexp.MustCompile(`\b39/86\b`)
	if msg := CheckCountPattern("39/86 Headless", re, "Headless"); msg != "" {
		t.Fatalf("unexpected mismatch: %s", msg)
	}
	msg := CheckCountPattern("40/86 Headless", re, "Headless")
	if !strings.Contains(msg, "missing/mismatched") {
		t.Fatalf("mismatch message = %q", msg)
	}
}
