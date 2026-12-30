package componentgen

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
)

var docCountFiles = []string{
	"docs/notes/CURRENT.md",
	"examples/mygoui-tsx-gallery/README.md",
	"packages/mygoui-tsx/README.md",
}

// DocCountIssues verifies the derived count tokens in the current docs match
// the manifest counts. Only the exact count snippets are inspected; prose is
// never modified.
func DocCountIssues(root string, manifests []*Manifest) []string {
	var issues []string
	for _, rel := range docCountFiles {
		abs := filepath.Join(root, filepath.FromSlash(rel))
		data, err := os.ReadFile(abs)
		if err != nil {
			issues = append(issues, fmt.Sprintf("%s: cannot read count tokens: %v", rel, err))
			continue
		}
		issues = append(issues, checkDocCounts(rel, string(data), manifests)...)
	}
	return issues
}

// UpdateDocCounts rewrites only the exact count tokens in the current docs to
// match the manifest counts. It returns the changed repository-relative paths.
func UpdateDocCounts(root string, manifests []*Manifest) ([]string, error) {
	var changed []string
	for _, rel := range docCountFiles {
		abs := filepath.Join(root, filepath.FromSlash(rel))
		data, err := os.ReadFile(abs)
		if err != nil {
			return changed, fmt.Errorf("componentgen: read %s: %w", rel, err)
		}
		updated := updateDocCountsForRel(rel, string(data), manifests)
		if updated == string(data) {
			continue
		}
		if err := os.WriteFile(abs, []byte(updated), 0o644); err != nil {
			return changed, fmt.Errorf("componentgen: write %s: %w", rel, err)
		}
		changed = append(changed, rel)
	}
	return changed, nil
}

func sectionCounts(manifests []*Manifest, id string) (Counts, bool) {
	for _, manifest := range manifests {
		if manifest.Section.ID == id {
			return manifest.Count(), true
		}
	}
	return Counts{}, false
}

func fraction(c Counts) string {
	return fmt.Sprintf("%d/%d", c.Implemented, c.Total)
}

type currentDocPattern struct {
	name       string
	re         *regexp.Regexp
	implIndex  int
	totalIndex int
	sectionID  string
}

var currentDocPatterns = []currentDocPattern{
	{name: "Headless fraction", re: regexp.MustCompile(`(\d+)/(\d+)(\s+Headless\b)`), implIndex: 1, totalIndex: 2, sectionID: "headless"},
	{name: "UIArc fraction", re: regexp.MustCompile(`(\d+)/(\d+)(\s+UIArc\b)`), implIndex: 1, totalIndex: 2, sectionID: "uiarc"},
	{name: "Blocks fraction", re: regexp.MustCompile(`(Blocks\s+)(\d+)/(\d+)`), implIndex: 2, totalIndex: 3, sectionID: "blocks"},
	{name: "Screens fraction", re: regexp.MustCompile(`(Screens\s+)(\d+)/(\d+)`), implIndex: 2, totalIndex: 3, sectionID: "screens"},
}

func checkCurrentDoc(rel, text string, manifests []*Manifest) []string {
	var issues []string
	for _, spec := range currentDocPatterns {
		counts, ok := sectionCounts(manifests, spec.sectionID)
		if !ok {
			continue
		}
		matches := spec.re.FindAllStringSubmatch(text, -1)
		if len(matches) == 0 {
			issues = append(issues, fmt.Sprintf("%s: missing %s count token", rel, spec.name))
			continue
		}
		wantImpl := strconv.Itoa(counts.Implemented)
		wantTotal := strconv.Itoa(counts.Total)
		for _, m := range matches {
			if m[spec.implIndex] != wantImpl || m[spec.totalIndex] != wantTotal {
				issues = append(issues, fmt.Sprintf("%s: stale %s count %s/%s (want %s/%s)",
					rel, spec.name, m[spec.implIndex], m[spec.totalIndex], wantImpl, wantTotal))
				break
			}
		}
	}
	return issues
}

func updateCurrentDoc(text string, manifests []*Manifest) string {
	for _, spec := range currentDocPatterns {
		counts, ok := sectionCounts(manifests, spec.sectionID)
		if !ok {
			continue
		}
		replacement := ""
		switch spec.sectionID {
		case "headless", "uiarc":
			replacement = fmt.Sprintf("%d/%d${3}", counts.Implemented, counts.Total)
		default:
			replacement = fmt.Sprintf("${1}%d/%d", counts.Implemented, counts.Total)
		}
		text = spec.re.ReplaceAllString(text, replacement)
	}
	return text
}

type fractionDocPattern struct {
	sectionID  string
	label      string
	implGroup  int
	totalGroup int
}

var fractionDocPatterns = []fractionDocPattern{
	{sectionID: "headless", label: "Headless", implGroup: 7, totalGroup: 8},
	{sectionID: "uiarc", label: "UIArc", implGroup: 7, totalGroup: 8},
	{sectionID: "blocks", label: "Blocks", implGroup: 7, totalGroup: 8},
	{sectionID: "screens", label: "Screens", implGroup: 7, totalGroup: 8},
}

func groupedCountRE(label string) *regexp.Regexp {
	return regexp.MustCompile(`(` + regexp.QuoteMeta(label) + `)([^\n]*?)(\d+)(\s*组\s*/\s*)(\d+)([^\n]*?\*\*)(\d+)/(\d+)`)
}

var progressCountRE = regexp.MustCompile(`(进度 )(\d+)/(\d+)( 与 )(\d+)/(\d+)`)

func checkGroupedDoc(rel, text string, manifests []*Manifest) []string {
	var issues []string
	for _, spec := range fractionDocPatterns {
		counts, ok := sectionCounts(manifests, spec.sectionID)
		if !ok {
			continue
		}
		re := groupedCountRE(spec.label)
		matches := re.FindAllStringSubmatch(text, -1)
		if len(matches) == 0 {
			issues = append(issues, fmt.Sprintf("%s: missing %s grouped count token", rel, spec.label))
			continue
		}
		for _, m := range matches {
			if m[3] != strconv.Itoa(counts.Groups) || m[5] != strconv.Itoa(counts.Total) ||
				m[7] != strconv.Itoa(counts.Implemented) || m[8] != strconv.Itoa(counts.Total) {
				issues = append(issues, fmt.Sprintf("%s: stale %s grouped count %s 组 / %s, %s/%s (want %d 组 / %d, %s)",
					rel, spec.label, m[3], m[5], m[7], m[8], counts.Groups, counts.Total, fraction(counts)))
				break
			}
		}
	}
	if strings.Contains(text, "进度 ") {
		matches := progressCountRE.FindAllStringSubmatch(text, -1)
		if len(matches) == 0 {
			issues = append(issues, fmt.Sprintf("%s: missing progress count token", rel))
		} else {
			headless, _ := sectionCounts(manifests, "headless")
			uiarc, _ := sectionCounts(manifests, "uiarc")
			for _, m := range matches {
				if m[2] != strconv.Itoa(headless.Implemented) || m[3] != strconv.Itoa(headless.Total) ||
					m[5] != strconv.Itoa(uiarc.Implemented) || m[6] != strconv.Itoa(uiarc.Total) {
					issues = append(issues, fmt.Sprintf("%s: stale progress count %s/%s and %s/%s (want %s and %s)",
						rel, m[2], m[3], m[5], m[6], fraction(headless), fraction(uiarc)))
					break
				}
			}
		}
	}
	return issues
}

func updateGroupedDoc(text string, manifests []*Manifest) string {
	for _, spec := range fractionDocPatterns {
		counts, ok := sectionCounts(manifests, spec.sectionID)
		if !ok {
			continue
		}
		re := groupedCountRE(spec.label)
		repl := fmt.Sprintf("${1}${2}%d${4}%d${6}%d/%d", counts.Groups, counts.Total, counts.Implemented, counts.Total)
		text = re.ReplaceAllString(text, repl)
	}
	if strings.Contains(text, "进度 ") {
		headless, _ := sectionCounts(manifests, "headless")
		uiarc, _ := sectionCounts(manifests, "uiarc")
		repl := fmt.Sprintf("${1}%d/%d${4}%d/%d", headless.Implemented, headless.Total, uiarc.Implemented, uiarc.Total)
		text = progressCountRE.ReplaceAllString(text, repl)
	}
	return text
}

func checkDocCounts(rel, text string, manifests []*Manifest) []string {
	if rel == "docs/notes/CURRENT.md" {
		return checkCurrentDoc(rel, text, manifests)
	}
	return checkGroupedDoc(rel, text, manifests)
}

func updateDocCountsForRel(rel, text string, manifests []*Manifest) string {
	if rel == "docs/notes/CURRENT.md" {
		return updateCurrentDoc(text, manifests)
	}
	return updateGroupedDoc(text, manifests)
}
