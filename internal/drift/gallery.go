package drift

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// GalleryCounts summarizes one gallery section's navigation data.
type GalleryCounts struct {
	Groups      int
	Total       int
	Implemented int
}

type galleryPage struct {
	ID          string
	Implemented bool
}

type galleryGroup struct {
	ID    string
	Pages []galleryPage
}

var (
	galleryGroupHeaderRE = regexp.MustCompile(`g\(\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*(?:true|false)\s*,\s*\[`)
	galleryPageRE        = regexp.MustCompile(`p\(\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*(?:,\s*(true|false)\s*)?\)`)
	galleryAnyGroupRE    = regexp.MustCompile(`\bg\s*\(`)
	galleryAnyPageRE     = regexp.MustCompile(`\bp\s*\(`)
	gallerySectionRE     = regexp.MustCompile(`\bid\s*:\s*"([^"]+)"[\s\S]*?\bgroups\s*:\s*([A-Za-z0-9_]+)`)
	galleryObjEntryRE    = regexp.MustCompile(`"([^"]+)"\s*:\s*"([^"]+)"`)
)

// CheckCountPattern reports a documentation count pattern mismatch, or "" when
// the pattern is present.
func CheckCountPattern(text string, pattern *regexp.Regexp, description string) string {
	if pattern.MatchString(text) {
		return ""
	}
	return fmt.Sprintf("missing/mismatched %s (expected %s)", description, pattern.String())
}

func findMatchingDelimiter(s string, open int, openCh, closeCh byte) int {
	depth := 0
	for i := open; i < len(s); i++ {
		c := s[i]
		if c == '/' && i+1 < len(s) && s[i+1] == '/' {
			i += 2
			for i < len(s) && s[i] != '\n' {
				i++
			}
			continue
		}
		if c == '/' && i+1 < len(s) && s[i+1] == '*' {
			i += 2
			for i+1 < len(s) && !(s[i] == '*' && s[i+1] == '/') {
				i++
			}
			i++
			continue
		}
		if c == '"' || c == '\'' || c == '`' {
			quote := c
			i++
			for i < len(s) {
				if s[i] == '\\' {
					i += 2
					continue
				}
				if i < len(s) && s[i] == quote {
					break
				}
				i++
			}
			continue
		}
		if c == openCh {
			depth++
		} else if c == closeCh {
			depth--
			if depth == 0 {
				return i
			}
		}
	}
	return -1
}

func extractArrayLiteral(src, name string) (string, bool) {
	re := regexp.MustCompile(`\bconst\s+` + regexp.QuoteMeta(name) + `\s*(?::[^=\n]+)?=\s*\[`)
	loc := re.FindStringIndex(src)
	if loc == nil {
		return "", false
	}
	open := loc[1] - 1
	closeIdx := findMatchingDelimiter(src, open, '[', ']')
	if closeIdx < 0 {
		return "", false
	}
	return src[open+1 : closeIdx], true
}

func extractObjectLiteral(src, name string) (string, bool) {
	re := regexp.MustCompile(`\b(?:export\s+)?const\s+` + regexp.QuoteMeta(name) + `\s*(?::[^=\n]+)?=\s*\{`)
	loc := re.FindStringIndex(src)
	if loc == nil {
		return "", false
	}
	open := loc[1] - 1
	closeIdx := findMatchingDelimiter(src, open, '{', '}')
	if closeIdx < 0 {
		return "", false
	}
	return src[open+1 : closeIdx], true
}

func parseGroupArray(arrayBody string) ([]galleryGroup, error) {
	headers := galleryGroupHeaderRE.FindAllStringSubmatchIndex(arrayBody, -1)
	if got, want := len(galleryAnyGroupRE.FindAllStringIndex(arrayBody, -1)), len(headers); got != want {
		return nil, fmt.Errorf("unsupported group declaration syntax (%d g() calls, parsed %d)", got, want)
	}
	var groups []galleryGroup
	totalPages := 0
	for idx, header := range headers {
		regionEnd := len(arrayBody)
		if idx+1 < len(headers) {
			regionEnd = headers[idx+1][0]
		}
		region := arrayBody[header[1]:regionEnd]
		group := galleryGroup{ID: arrayBody[header[2]:header[3]]}
		for _, pageMatch := range galleryPageRE.FindAllStringSubmatch(region, -1) {
			implemented := false
			if len(pageMatch) > 3 && pageMatch[3] == "true" {
				implemented = true
			}
			group.Pages = append(group.Pages, galleryPage{ID: pageMatch[1], Implemented: implemented})
		}
		groups = append(groups, group)
		totalPages += len(group.Pages)
	}
	if got, want := len(galleryAnyPageRE.FindAllStringIndex(arrayBody, -1)), totalPages; got != want {
		return nil, fmt.Errorf("unsupported page declaration syntax (%d p() calls, parsed %d)", got, want)
	}
	return groups, nil
}

func countGroups(groups []galleryGroup) GalleryCounts {
	counts := GalleryCounts{Groups: len(groups)}
	for _, group := range groups {
		counts.Total += len(group.Pages)
		for _, page := range group.Pages {
			if page.Implemented {
				counts.Implemented++
			}
		}
	}
	return counts
}

func checkDocsFile(rootDir, rel string, fractions [][3]interface{}, groups [][3]interface{}, issues *[]string) {
	abs := filepath.Join(rootDir, filepath.FromSlash(rel))
	data, err := os.ReadFile(abs)
	if err != nil {
		*issues = append(*issues, "missing doc "+rel)
		return
	}
	text := string(data)
	for _, f := range fractions {
		n := f[0].(int)
		d := f[1].(int)
		desc := f[2].(string)
		re := regexp.MustCompile(fmt.Sprintf(`\b%d/%d\b`, n, d))
		if msg := CheckCountPattern(text, re, desc); msg != "" {
			*issues = append(*issues, fmt.Sprintf("%s: %s", rel, msg))
		}
	}
	for _, g := range groups {
		grp := g[0].(int)
		total := g[1].(int)
		desc := g[2].(string)
		re := regexp.MustCompile(fmt.Sprintf(`\b%d\s*组\s*/\s*%d\b`, grp, total))
		if msg := CheckCountPattern(text, re, desc); msg != "" {
			*issues = append(*issues, fmt.Sprintf("%s: %s", rel, msg))
		}
	}
}

// CheckGalleryCatalog cross-checks the gallery catalog data against the
// actual controls page files and the visible counts in docs/README files.
func CheckGalleryCatalog(rootDir string) (issues []string, summary string, counts map[string]GalleryCounts) {
	catalogPath := filepath.Join(rootDir, "examples", "mygoui-tsx-gallery", "src", "catalog.ts")
	data, err := os.ReadFile(catalogPath)
	if err != nil {
		return []string{fmt.Sprintf("cannot read catalog.ts: %v", err)}, "", nil
	}
	src := string(data)

	arrays := map[string][]galleryGroup{}
	for _, name := range []string{"HEADLESS_GROUPS", "UIARC_GROUPS", "BLOCK_GROUPS", "SCREEN_GROUPS", "ICON_GROUPS"} {
		body, ok := extractArrayLiteral(src, name)
		if !ok {
			return []string{fmt.Sprintf("cannot parse catalog.ts array %s", name)}, "", nil
		}
		parsed, err := parseGroupArray(body)
		if err != nil {
			return []string{fmt.Sprintf("cannot parse catalog.ts %s: %v", name, err)}, "", nil
		}
		arrays[name] = parsed
	}

	sectionsBody, ok := extractArrayLiteral(src, "SECTIONS")
	if !ok {
		return []string{"cannot parse catalog.ts SECTIONS"}, "", nil
	}
	sectionMatches := gallerySectionRE.FindAllStringSubmatch(sectionsBody, -1)
	idCount := len(regexp.MustCompile(`\bid\s*:\s*"`).FindAllString(sectionsBody, -1))
	if idCount != len(sectionMatches) {
		return []string{fmt.Sprintf("cannot parse catalog.ts SECTIONS (%d section objects, parsed %d)", idCount, len(sectionMatches))}, "", nil
	}
	sectionVars := map[string]string{}
	for _, m := range sectionMatches {
		sectionVars[m[1]] = m[2]
	}

	counts = map[string]GalleryCounts{}
	for _, id := range []string{"headless", "uiarc", "blocks", "screens"} {
		v, ok := sectionVars[id]
		if !ok {
			return []string{"catalog.ts is missing one of headless/uiarc/blocks/screens sections"}, "", counts
		}
		groups, ok := arrays[v]
		if !ok {
			return []string{fmt.Sprintf("catalog.ts section %q references unknown group array %q", id, v)}, "", counts
		}
		counts[id] = countGroups(groups)
	}
	h := counts["headless"]
	u := counts["uiarc"]
	b := counts["blocks"]
	s := counts["screens"]

	expectedArrays := []struct {
		total string
		array string
	}{
		{"TOTAL_HEADLESS", "HEADLESS_GROUPS"},
		{"TOTAL_UIARC", "UIARC_GROUPS"},
		{"TOTAL_BLOCKS", "BLOCK_GROUPS"},
		{"TOTAL_SCREENS", "SCREEN_GROUPS"},
	}
	for _, item := range expectedArrays {
		re := regexp.MustCompile(`export\s+const\s+` + item.total + `\s*=\s*([A-Za-z0-9_]+)\.reduce\(`)
		m := re.FindStringSubmatch(src)
		if m == nil {
			issues = append(issues, fmt.Sprintf("catalog.ts %s is not a simple .reduce() over %s", item.total, item.array))
		} else if m[1] != item.array {
			issues = append(issues, fmt.Sprintf("catalog.ts %s is derived from %s, expected %s", item.total, m[1], item.array))
		}
	}
	moduleMap := map[string]string{}
	if mapBody, ok := extractObjectLiteral(src, "UIARC_MODULE_MAP"); ok {
		for _, m := range galleryObjEntryRE.FindAllStringSubmatch(mapBody, -1) {
			moduleMap[m[1]] = m[2]
		}
	}
	evaluated, evalErr := evaluateGalleryCatalog(src)
	if evalErr != nil {
		issues = append(issues, fmt.Sprintf("cannot evaluate catalog.ts: %v", evalErr))
	} else {
		wantTotals := map[string]int{
			"TOTAL_HEADLESS": h.Total,
			"TOTAL_UIARC":    u.Total,
			"TOTAL_BLOCKS":   b.Total,
			"TOTAL_SCREENS":  s.Total,
		}
		for _, name := range []string{"TOTAL_HEADLESS", "TOTAL_UIARC", "TOTAL_BLOCKS", "TOTAL_SCREENS"} {
			if got := evaluated.Totals[name]; got != wantTotals[name] {
				issues = append(issues, fmt.Sprintf("catalog.ts %s evaluates to %d, want %d", name, got, wantTotals[name]))
			}
		}
		for key, want := range moduleMap {
			if got := evaluated.UIARCModuleIDs[key]; got != want {
				issues = append(issues, fmt.Sprintf("catalog.ts uiarcModuleId(%q) evaluates to %q, want %q", key, got, want))
			}
		}
		if evaluated.UnknownUIARCPage != "__drift_unknown_page__" {
			issues = append(issues, fmt.Sprintf("catalog.ts uiarcModuleId fallback evaluates to %q", evaluated.UnknownUIARCPage))
		}
	}
	expectedSections := map[string]string{
		"headless": "HEADLESS_GROUPS",
		"uiarc":    "UIARC_GROUPS",
		"blocks":   "BLOCK_GROUPS",
		"screens":  "SCREEN_GROUPS",
	}
	for id, expected := range expectedSections {
		if sectionVars[id] != expected {
			issues = append(issues, fmt.Sprintf("catalog.ts section %q uses %s, expected %s", id, sectionVars[id], expected))
		}
	}

	controlsDir := filepath.Join(rootDir, "examples", "mygoui-tsx-gallery", "src", "pages", "controls")
	pageFileSet := map[string]bool{}
	entries, err := os.ReadDir(controlsDir)
	if err != nil {
		issues = append(issues, fmt.Sprintf("cannot read gallery controls pages: %v", err))
	} else {
		for _, entry := range entries {
			name := entry.Name()
			if !entry.IsDir() && strings.HasSuffix(name, ".tsx") {
				pageFileSet[strings.TrimSuffix(name, ".tsx")] = true
			}
		}
	}
	// UIArc-only previews may live in pages/uiarc; shared previews keep using
	// pages/controls. An entry ending with .tsx is a preview module for page id.
	uiarcDir := filepath.Join(rootDir, "examples", "mygoui-tsx-gallery", "src", "pages", "uiarc")
	uiarcPageFileSet := map[string]bool{}
	if uiarcEntries, err := os.ReadDir(uiarcDir); err == nil {
		for _, entry := range uiarcEntries {
			name := entry.Name()
			if !entry.IsDir() && strings.HasSuffix(name, ".tsx") {
				uiarcPageFileSet[strings.TrimSuffix(name, ".tsx")] = true
			}
		}
	} else if !os.IsNotExist(err) {
		issues = append(issues, fmt.Sprintf("cannot read gallery uiarc pages: %v", err))
	}

	headlessPages := arrays[sectionVars["headless"]]
	var headlessImplemented []string
	for _, group := range headlessPages {
		for _, page := range group.Pages {
			if page.Implemented {
				headlessImplemented = append(headlessImplemented, page.ID)
			}
		}
	}
	if len(headlessImplemented) > 0 {
		implSet := map[string]bool{}
		for _, id := range headlessImplemented {
			implSet[id] = true
		}
		sortedImpl := append([]string{}, headlessImplemented...)
		sort.Strings(sortedImpl)
		for _, id := range sortedImpl {
			if !pageFileSet[id] {
				issues = append(issues, fmt.Sprintf("Headless catalog marks %q implemented but pages/controls/%s.tsx is missing", id, id))
			}
		}
		pageIDs := make([]string, 0, len(pageFileSet))
		for id := range pageFileSet {
			pageIDs = append(pageIDs, id)
		}
		sort.Strings(pageIDs)
		for _, id := range pageIDs {
			if !implSet[id] {
				issues = append(issues, fmt.Sprintf("pages/controls/%s.tsx exists but Headless catalog does not mark %q implemented", id, id))
			}
		}
	}

	uiarcPages := arrays[sectionVars["uiarc"]]
	var uiarcImplemented []string
	for _, group := range uiarcPages {
		for _, page := range group.Pages {
			if page.Implemented {
				uiarcImplemented = append(uiarcImplemented, page.ID)
			}
		}
	}
	if len(uiarcImplemented) > 0 {
		implSet := map[string]bool{}
		usedModules := map[string]bool{}
		for _, id := range uiarcImplemented {
			implSet[id] = true
		}
		sortedImpl := append([]string{}, uiarcImplemented...)
		sort.Strings(sortedImpl)
		for _, id := range sortedImpl {
			moduleID := moduleMap[id]
			if moduleID == "" {
				moduleID = id
			}
			usedModules[moduleID] = true
			if !pageFileSet[moduleID] && !uiarcPageFileSet[moduleID] {
				issues = append(issues, fmt.Sprintf("UIArc catalog marks %q implemented but mapped module %q has no pages/controls/%s.tsx or pages/uiarc/%s.tsx", id, moduleID, moduleID, moduleID))
			}
		}
		mapKeys := make([]string, 0, len(moduleMap))
		for key := range moduleMap {
			mapKeys = append(mapKeys, key)
		}
		sort.Strings(mapKeys)
		for _, key := range mapKeys {
			if !implSet[key] {
				issues = append(issues, fmt.Sprintf("UIARC_MODULE_MAP maps %q but catalog does not mark that UIArc page implemented", key))
			}
		}
		uiarcIDs := make([]string, 0, len(uiarcPageFileSet))
		for id := range uiarcPageFileSet {
			uiarcIDs = append(uiarcIDs, id)
		}
		sort.Strings(uiarcIDs)
		for _, id := range uiarcIDs {
			if !usedModules[id] {
				issues = append(issues, fmt.Sprintf("pages/uiarc/%s.tsx exists but no implemented UIArc catalog page maps to module %q", id, id))
			}
		}
	}

	fracHeadless := [3]interface{}{h.Implemented, h.Total, "Headless implemented/total"}
	fracUIArc := [3]interface{}{u.Implemented, u.Total, "UIArc implemented/total"}
	allGroupPatterns := [][3]interface{}{
		{h.Groups, h.Total, "Headless groups/total"},
		{u.Groups, u.Total, "UIArc groups/total"},
		{b.Groups, b.Total, "Blocks groups/total"},
		{s.Groups, s.Total, "Screens groups/total"},
	}
	checkDocsFile(rootDir, "docs/notes/CURRENT.md",
		[][3]interface{}{fracHeadless, fracUIArc},
		nil,
		&issues)
	checkDocsFile(rootDir, "examples/mygoui-tsx-gallery/README.md",
		[][3]interface{}{fracHeadless, fracUIArc},
		allGroupPatterns,
		&issues)
	checkDocsFile(rootDir, "packages/mygoui-tsx/README.md",
		[][3]interface{}{fracHeadless, fracUIArc},
		allGroupPatterns,
		&issues)

	summary = fmt.Sprintf(
		"Headless %d/%d (%d groups), UIArc %d/%d (%d groups), Blocks %d/%d (%d groups), Screens %d/%d (%d groups)",
		h.Implemented, h.Total, h.Groups,
		u.Implemented, u.Total, u.Groups,
		b.Implemented, b.Total, b.Groups,
		s.Implemented, s.Total, s.Groups,
	)
	return issues, summary, counts
}
