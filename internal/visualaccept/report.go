package visualaccept

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// Summary aggregates the acceptance report verdicts.
type Summary struct {
	Total   int `json:"total"`
	Passed  int `json:"passed"`
	Failed  int `json:"failed"`
	Missing int `json:"missing"`
}

// Report is the machine-readable output written to metrics.json + report.md.
type Report struct {
	Schema      string         `json:"schema"`
	Baseline    string         `json:"baseline,omitempty"`
	Out         string         `json:"out,omitempty"`
	Thresholds  Thresholds     `json:"thresholds"`
	Summary     Summary        `json:"summary"`
	Comparisons []Comparison   `json:"comparisons"`
	Gates       []GateResult   `json:"gates,omitempty"`
	Motions     []MotionResult `json:"motions,omitempty"`
}

// WriteReport writes metrics.json and a concise report.md under outDir.
func WriteReport(outDir string, rep Report) error {
	if err := os.MkdirAll(outDir, 0o755); err != nil {
		return err
	}
	if rep.Schema == "" {
		rep.Schema = Schema
	}
	data, err := json.MarshalIndent(rep, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(outDir, "metrics.json"), data, 0o644); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(outDir, "report.md"), []byte(renderMarkdown(rep)), 0o644)
}

func renderMarkdown(rep Report) string {
	var b strings.Builder
	fmt.Fprintf(&b, "# Visual acceptance report\n\n")
	fmt.Fprintf(&b, "Schema: `%s`  \n", rep.Schema)
	if rep.Baseline != "" {
		fmt.Fprintf(&b, "Baseline: `%s`  \n", rep.Baseline)
	}
	fmt.Fprintf(&b, "Thresholds: diff<=%.3f, tile<=%.3f, mean<=%.3f, text>=%.2f, bounds<=%.1f, ARIA=%t  \n",
		rep.Thresholds.MaxDiffRatio, rep.Thresholds.MaxTileDiff, rep.Thresholds.MaxMeanDiff,
		rep.Thresholds.MinTextOverlap, rep.Thresholds.MaxBoundsDelta, rep.Thresholds.RequireARIA)
	fmt.Fprintf(&b, "Summary: %d total, %d passed, %d failed, %d missing\n\n", rep.Summary.Total, rep.Summary.Passed, rep.Summary.Failed, rep.Summary.Missing)
	if len(rep.Gates) > 0 {
		b.WriteString("## Gates\n\n")
		for _, g := range rep.Gates {
			status := "PASS"
			if !g.Pass {
				status = "FAIL"
			}
			fmt.Fprintf(&b, "- **%s**: %s", g.Name, status)
			if g.Detail != "" {
				fmt.Fprintf(&b, " (%s)", g.Detail)
			}
			b.WriteString("\n")
		}
		b.WriteString("\n")
	}
	if len(rep.Motions) > 0 {
		b.WriteString("## Motion frames\n\n")
		for _, m := range rep.Motions {
			fmt.Fprintf(&b, "- **%s %s %s**: animated=%t changed=%t settled=%t; ", m.Component, m.Theme, m.Prefix, m.Animated, m.Changed, m.Settled)
			fmt.Fprintf(&b, "frame-vs-start diffRatio=%s\n", formatSamples(m.Frames))
		}
		b.WriteString("\n")
	}
	if len(rep.Comparisons) > 0 {
		b.WriteString("## Comparisons\n\n")
		b.WriteString("| Component | Theme | State | diff | tile | mean | text | ARIA | bounds | Pass | Reasons |\n")
		b.WriteString("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n")
		for _, c := range rep.Comparisons {
			fmt.Fprintf(&b, "| %s | %s | %s | %.4f | %.4f | %.4f | %.2f | %t | %.1f | %t | %s |\n",
				c.Component, c.Theme, c.State, c.Metrics.DiffRatio, c.Metrics.TileDiff, c.Metrics.MeanDiff,
				c.TextOverlap, c.ARIAEqual, c.BoundsDelta, c.Pass, escapeCell(strings.Join(c.Reasons, "; ")))
		}
		b.WriteString("\n")
	}
	return b.String()
}

func formatSamples(frames []MotionFrameDelta) string {
	parts := make([]string, 0, len(frames))
	for _, f := range frames {
		parts = append(parts, fmt.Sprintf("%s:%.4f", f.Label, f.VsStartDiff))
	}
	return strings.Join(parts, ", ")
}

func escapeCell(s string) string {
	s = strings.ReplaceAll(s, "|", "\\|")
	s = strings.ReplaceAll(s, "\n", " ")
	return s
}
