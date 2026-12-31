package visualaccept

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// Summary aggregates the acceptance report verdicts.
type Summary struct {
	Total   int `json:"total"`
	Passed  int `json:"passed"`
	Failed  int `json:"failed"`
	Missing int `json:"missing"`
}

// SectionSummary aggregates one section/theme slice of the batch report.
type SectionSummary struct {
	Section    string  `json:"section"`
	Theme      string  `json:"theme"`
	Total      int     `json:"total"`
	Passed     int     `json:"passed"`
	Failed     int     `json:"failed"`
	MedianDiff float64 `json:"medianDiff"`
	P90Diff    float64 `json:"p90Diff"`
	MedianTile float64 `json:"medianTile"`
	MedianText float64 `json:"medianTextOverlap"`
}

// Report is the machine-readable output written to metrics.json + report.md.
type Report struct {
	Schema      string           `json:"schema"`
	Mode        string           `json:"mode,omitempty"`
	Baseline    string           `json:"baseline,omitempty"`
	Out         string           `json:"out,omitempty"`
	Thresholds  Thresholds       `json:"thresholds,omitempty"`
	Summary     Summary          `json:"summary"`
	Sections    []SectionSummary `json:"sections,omitempty"`
	Comparisons []Comparison     `json:"comparisons"`
	Gates       []GateResult     `json:"gates,omitempty"`
	Motions     []MotionResult   `json:"motions,omitempty"`
}

// SummarizeBatch aggregates comparisons by component(section)/theme.
func SummarizeBatch(comparisons []Comparison) []SectionSummary {
	type key struct{ section, theme string }
	groups := map[key][]Comparison{}
	var order []key
	for _, c := range comparisons {
		k := key{c.Component, c.Theme}
		if _, ok := groups[k]; !ok {
			order = append(order, k)
		}
		groups[k] = append(groups[k], c)
	}
	out := make([]SectionSummary, 0, len(order))
	for _, k := range order {
		cs := groups[k]
		s := SectionSummary{Section: k.section, Theme: k.theme, Total: len(cs)}
		diffs := make([]float64, 0, len(cs))
		tiles := make([]float64, 0, len(cs))
		texts := make([]float64, 0, len(cs))
		for _, c := range cs {
			if c.Pass {
				s.Passed++
			} else {
				s.Failed++
			}
			diffs = append(diffs, c.Metrics.DiffRatio)
			tiles = append(tiles, c.Metrics.TileDiff)
			texts = append(texts, c.TextOverlap)
		}
		sort.Float64s(diffs)
		sort.Float64s(tiles)
		sort.Float64s(texts)
		median := func(v []float64) float64 {
			if len(v) == 0 {
				return 0
			}
			return v[len(v)/2]
		}
		s.MedianDiff = median(diffs)
		s.MedianTile = median(tiles)
		s.MedianText = median(texts)
		if len(diffs) > 0 {
			idx := int(float64(len(diffs)-1) * 0.9)
			s.P90Diff = diffs[idx]
		}
		out = append(out, s)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Section != out[j].Section {
			return out[i].Section < out[j].Section
		}
		return out[i].Theme < out[j].Theme
	})
	return out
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
	if rep.Mode == "batch" {
		b.WriteString("Thresholds: per-section `visualaccept.BatchThresholds()` (visual metrics + text overlap; ARIA/keyboard handled by L2)  \n")
	} else {
		fmt.Fprintf(&b, "Thresholds: diff<=%.3f, tile<=%.3f, mean<=%.3f, text>=%.2f, bounds<=%.1f, ARIA=%t  \n",
			rep.Thresholds.MaxDiffRatio, rep.Thresholds.MaxTileDiff, rep.Thresholds.MaxMeanDiff,
			rep.Thresholds.MinTextOverlap, rep.Thresholds.MaxBoundsDelta, rep.Thresholds.RequireARIA)
	}
	fmt.Fprintf(&b, "Summary: %d total, %d passed, %d failed, %d missing\n\n", rep.Summary.Total, rep.Summary.Passed, rep.Summary.Failed, rep.Summary.Missing)
	if rep.Mode == "batch" {
		if len(rep.Sections) > 0 {
			b.WriteString("## Section aggregates\n\n")
			b.WriteString("| Section | Theme | Total | Passed | Failed | median diff | p90 diff | median tile | median text |\n")
			b.WriteString("| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n")
			for _, s := range rep.Sections {
				fmt.Fprintf(&b, "| %s | %s | %d | %d | %d | %.4f | %.4f | %.4f | %.2f |\n",
					s.Section, s.Theme, s.Total, s.Passed, s.Failed, s.MedianDiff, s.P90Diff, s.MedianTile, s.MedianText)
			}
			b.WriteString("\n")
		}
		failed := make([]Comparison, 0)
		for _, c := range rep.Comparisons {
			if !c.Pass {
				failed = append(failed, c)
			}
		}
		b.WriteString("## Failures\n\n")
		if len(failed) == 0 {
			b.WriteString("None. Passing cases keep metrics JSON only; no per-page PNG/meta images are written.\n")
		} else {
			b.WriteString("| Section | Theme | Page | diff | tile | mean | text | Reasons | Compare |\n")
			b.WriteString("| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n")
			limit := len(failed)
			if limit > 40 {
				limit = 40
			}
			for _, c := range failed[:limit] {
				fmt.Fprintf(&b, "| %s | %s | %s | %.4f | %.4f | %.4f | %.2f | %s | %s |\n",
					c.Component, c.Theme, c.State, c.Metrics.DiffRatio, c.Metrics.TileDiff, c.Metrics.MeanDiff,
					c.TextOverlap, escapeCell(strings.Join(c.Reasons, "; ")), c.CompareFile)
			}
			if len(failed) > limit {
				fmt.Fprintf(&b, "\n... %d more failures in metrics.json\n", len(failed)-limit)
			}
			b.WriteString("\nSide-by-side images are written only for failed cases under failures/. Passing cases keep metrics JSON only.\n")
		}
		return b.String()
	}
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
