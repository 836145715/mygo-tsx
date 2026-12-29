package corebuild

import (
	"fmt"
	"strings"
)

const maxDiffLinesPerSide = 24

// DiffSummary renders a compact unified-style hunk for two different files.
// The generated runtime bundles are normally whitespace-normalized by esbuild,
// so isolating the changed middle region and truncating large hunks keeps -check
// output readable without pulling in an external diff dependency.
func DiffSummary(path string, committed, generated []byte) string {
	oldLines := splitLines(committed)
	newLines := splitLines(generated)

	prefix := 0
	for prefix < len(oldLines) && prefix < len(newLines) && oldLines[prefix] == newLines[prefix] {
		prefix++
	}
	suffix := 0
	for suffix < len(oldLines)-prefix && suffix < len(newLines)-prefix &&
		oldLines[len(oldLines)-1-suffix] == newLines[len(newLines)-1-suffix] {
		suffix++
	}
	oldMid := oldLines[prefix : len(oldLines)-suffix]
	newMid := newLines[prefix : len(newLines)-suffix]

	var b strings.Builder
	fmt.Fprintf(&b, "%s is stale (committed %d bytes/%d lines, generated %d bytes/%d lines)\n",
		path, len(committed), len(oldLines), len(generated), len(newLines))
	fmt.Fprintf(&b, "--- committed/%s\n", path)
	fmt.Fprintf(&b, "+++ generated/%s\n", path)
	fmt.Fprintf(&b, "@@ -%d,%d +%d,%d @@\n", prefix+1, len(oldMid), prefix+1, len(newMid))

	if len(oldMid) == 0 && len(newMid) == 0 {
		b.WriteString("\\ bytes differ only in trailing newline or line endings\n")
	}
	writeTruncatedLines(&b, "-", oldMid, maxDiffLinesPerSide)
	writeTruncatedLines(&b, "+", newMid, maxDiffLinesPerSide)
	return strings.TrimSuffix(b.String(), "\n")
}

func splitLines(data []byte) []string {
	if len(data) == 0 {
		return nil
	}
	s := strings.TrimSuffix(string(data), "\n")
	return strings.Split(s, "\n")
}

func writeTruncatedLines(b *strings.Builder, prefix string, lines []string, limit int) {
	n := len(lines)
	if n > limit {
		n = limit
	}
	for _, line := range lines[:n] {
		b.WriteString(prefix)
		b.WriteString(line)
		b.WriteByte('\n')
	}
	if len(lines) > limit {
		fmt.Fprintf(b, "%s... (%d more lines)\n", prefix, len(lines)-limit)
	}
}
