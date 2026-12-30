package componentgen

import (
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

const (
	galleryPagesDirRel = "examples/mygoui-tsx-gallery/src/pages"
	packageSrcDirRel   = "packages/mygoui-tsx/src"
)

var manifestPageDirs = []string{"controls", "uiarc", "blocks", "screens"}

func sourceExportRE(name string) *regexp.Regexp {
	return regexp.MustCompile(`(?m)(?:^|\n)\s*export\s+(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+` + regexp.QuoteMeta(name) + `\b`)
}

func filePathExists(path string) bool {
	st, err := os.Stat(path)
	return err == nil && !st.IsDir()
}

func sourceModulePath(root, sectionID, module string) (string, bool) {
	base := filepath.Join(root, filepath.FromSlash(packageSrcDirRel), filepath.FromSlash(sectionID), filepath.FromSlash(module))
	for _, suffix := range []string{".ts", ".tsx"} {
		if filePathExists(base + suffix) {
			return base + suffix, true
		}
	}
	if filePathExists(base) {
		return base, true
	}
	return "", false
}

func dirExportsName(dir, name string) bool {
	re := sourceExportRE(name)
	found := false
	_ = filepath.WalkDir(dir, func(path string, d fs.DirEntry, err error) error {
		if err != nil || found {
			return nil
		}
		if d.IsDir() || (!strings.HasSuffix(path, ".ts") && !strings.HasSuffix(path, ".tsx")) || strings.Contains(d.Name(), ".test.") {
			return nil
		}
		data, readErr := os.ReadFile(path)
		if readErr == nil && re.Match(data) {
			found = true
		}
		return nil
	})
	return found
}

func fileExportsName(path, name string) bool {
	data, err := os.ReadFile(path)
	if err != nil {
		return false
	}
	return sourceExportRE(name).Match(data)
}

// Validate checks manifest consistency: unique ids, every catalog page maps to
// an existing Gallery page module, every Gallery page file is covered, and
// every package component/barrel module maps to an existing source module that
// exports the declared names.
func Validate(root string, manifests []*Manifest) []string {
	var issues []string
	seenSections := map[string]bool{}
	galleryPages := map[string]bool{}
	exportNames := map[string]string{}

	for _, manifest := range manifests {
		sectionID := manifest.Section.ID
		seenSections[sectionID] = true
		if manifest.Section.Label == "" || manifest.Section.DirectoryLabel == "" || manifest.Section.FilterPlaceholder == "" {
			issues = append(issues, fmt.Sprintf("section %q: label/directoryLabel/filterPlaceholder must be non-empty", sectionID))
		}
		groupIDs := map[string]bool{}
		pageIDs := map[string]bool{}
		for _, group := range manifest.Groups {
			if group.ID == "" || group.Title == "" {
				issues = append(issues, fmt.Sprintf("section %s: group with empty id or title", sectionID))
			}
			if groupIDs[group.ID] {
				issues = append(issues, fmt.Sprintf("section %s: duplicate group id %q", sectionID, group.ID))
			}
			groupIDs[group.ID] = true
			for _, page := range group.Pages {
				if page.ID == "" || page.Title == "" {
					issues = append(issues, fmt.Sprintf("section %s group %s: page with empty id or title", sectionID, group.ID))
				}
				if pageIDs[page.ID] {
					issues = append(issues, fmt.Sprintf("section %s: duplicate page id %q", sectionID, page.ID))
				}
				pageIDs[page.ID] = true
				if page.Page == "" {
					if page.Implemented {
						issues = append(issues, fmt.Sprintf("section %s page %q: implemented page has no page module", sectionID, page.ID))
					}
					if page.Registry != "" {
						issues = append(issues, fmt.Sprintf("section %s page %q: registry requires a page module", sectionID, page.ID))
					}
					continue
				}
				if strings.Contains(page.Page, "..") || filepath.IsAbs(filepath.FromSlash(page.Page)) {
					issues = append(issues, fmt.Sprintf("section %s page %q: invalid page module path %q", sectionID, page.ID, page.Page))
					continue
				}
				abs := filepath.Join(root, filepath.FromSlash(galleryPagesDirRel), filepath.FromSlash(page.Page)+".tsx")
				if !filePathExists(abs) {
					issues = append(issues, fmt.Sprintf("section %s page %q: missing Gallery page %s.tsx", sectionID, page.ID, page.Page))
				}
				galleryPages[page.Page] = true
				if page.Registry != "" {
					if sectionID != "uiarc" {
						issues = append(issues, fmt.Sprintf("section %s page %q: registry %q is only valid for uiarc", sectionID, page.ID, page.Registry))
					}
					if page.Registry != "controls" && page.Registry != "uiarc" {
						issues = append(issues, fmt.Sprintf("section %s page %q: unknown registry %q", sectionID, page.ID, page.Registry))
					}
					if !strings.HasPrefix(page.Page, "uiarc/") {
						issues = append(issues, fmt.Sprintf("section %s page %q: registry %q requires a uiarc/ page module", sectionID, page.ID, page.Registry))
					}
				} else if sectionID == "uiarc" && strings.HasPrefix(page.Page, "uiarc/") {
					issues = append(issues, fmt.Sprintf("section %s page %q: uiarc page module %s missing registry (controls or uiarc)", sectionID, page.ID, page.Page))
				}
			}
		}

		seenModules := map[string]bool{}
		for _, item := range manifest.ModuleMap {
			if item.Page == "" || item.Module == "" {
				issues = append(issues, fmt.Sprintf("section %s: moduleMap entry needs page and module", sectionID))
				continue
			}
			if seenModules[item.Page] {
				issues = append(issues, fmt.Sprintf("section %s: duplicate moduleMap page %q", sectionID, item.Page))
			}
			seenModules[item.Page] = true
			if !pageIDs[item.Page] {
				issues = append(issues, fmt.Sprintf("section %s: moduleMap page %q is not in catalog", sectionID, item.Page))
				continue
			}
			implemented := false
			for _, group := range manifest.Groups {
				for _, page := range group.Pages {
					if page.ID == item.Page {
						implemented = page.Implemented
					}
				}
			}
			if !implemented {
				issues = append(issues, fmt.Sprintf("section %s: moduleMap page %q is not implemented", sectionID, item.Page))
			}
		}

		if manifest.Package == nil {
			continue
		}
		barrelSeen := map[string]bool{}
		for _, module := range manifest.Package.BarrelModules {
			if module == "" {
				issues = append(issues, fmt.Sprintf("section %s: empty barrel module", sectionID))
				continue
			}
			if barrelSeen[module] {
				issues = append(issues, fmt.Sprintf("section %s: duplicate barrel module %q", sectionID, module))
			}
			barrelSeen[module] = true
			if _, ok := sourceModulePath(root, sectionID, module); !ok {
				issues = append(issues, fmt.Sprintf("section %s: barrel module %q has no source file", sectionID, module))
			}
		}
		aggSeen := map[string]bool{}
		for _, comp := range manifest.Package.Components {
			if comp.Module == "" || comp.Name == "" || (comp.Aggregate == "" && comp.Props == "") {
				issues = append(issues, fmt.Sprintf("section %s: component %+v is incomplete", sectionID, comp))
				continue
			}
			if prev, ok := exportNames[comp.Name]; ok {
				issues = append(issues, fmt.Sprintf("section %s: duplicate component export %q (also section %s)", sectionID, comp.Name, prev))
			}
			exportNames[comp.Name] = sectionID
			srcPath, ok := sourceModulePath(root, sectionID, comp.Module)
			if !ok {
				issues = append(issues, fmt.Sprintf("section %s: component %s module %q has no source file", sectionID, comp.Name, comp.Module))
				continue
			}
			if sectionID == "headless" {
				if !dirExportsName(filepath.Dir(srcPath), comp.Name) {
					issues = append(issues, fmt.Sprintf("section %s: component %s is not exported in %s", sectionID, comp.Name, filepath.Dir(srcPath)))
				}
			} else if !fileExportsName(srcPath, comp.Name) {
				issues = append(issues, fmt.Sprintf("section %s: component %s is not exported by %s", sectionID, comp.Name, srcPath))
			}
			if sectionID == "blocks" || sectionID == "screens" {
				if comp.Props == "" {
					issues = append(issues, fmt.Sprintf("section %s: component %s needs props export name", sectionID, comp.Name))
				} else if !fileExportsName(srcPath, comp.Props) {
					issues = append(issues, fmt.Sprintf("section %s: props type %s is not exported by %s", sectionID, comp.Props, srcPath))
				}
			} else {
				if manifest.Package.Aggregate == "" {
					issues = append(issues, fmt.Sprintf("section %s: package.aggregate is required", sectionID))
				}
				if comp.Aggregate == "" {
					issues = append(issues, fmt.Sprintf("section %s: component %s needs aggregate name", sectionID, comp.Name))
				} else if aggSeen[comp.Aggregate] {
					issues = append(issues, fmt.Sprintf("section %s: duplicate aggregate member %q", sectionID, comp.Aggregate))
				}
				aggSeen[comp.Aggregate] = true
			}
		}
	}

	for _, required := range []string{"headless", "uiarc", "blocks", "screens", "icons"} {
		if !seenSections[required] {
			issues = append(issues, fmt.Sprintf("missing required section %q", required))
		}
	}

	for _, dir := range manifestPageDirs {
		base := filepath.Join(root, filepath.FromSlash(galleryPagesDirRel), dir)
		entries, err := os.ReadDir(base)
		if err != nil {
			issues = append(issues, fmt.Sprintf("cannot read Gallery pages dir %s: %v", dir, err))
			continue
		}
		var files []string
		for _, entry := range entries {
			if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".tsx") {
				continue
			}
			rel := dir + "/" + strings.TrimSuffix(entry.Name(), ".tsx")
			files = append(files, rel)
			if !galleryPages[rel] {
				issues = append(issues, fmt.Sprintf("Gallery page %s.tsx is not referenced by manifest", rel))
			}
		}
		sort.Strings(files)
	}
	// sort issues for deterministic diagnostics
	sort.Strings(issues)
	return issues
}
