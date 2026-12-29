package drift

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// VersionEntry is one source of an engine or protocol version value.
type VersionEntry struct {
	Source string
	Value  string
}

// VersionInfo gathers engine/protocol version surfaces from the Go-only repo.
type VersionInfo struct {
	Engine   []VersionEntry
	Protocol []VersionEntry
	Notes    []string
}

var (
	protocolEngineRE   = regexp.MustCompile(`const\s+EngineVersion\s*=\s*"([^"]+)"`)
	protocolVersionRE  = regexp.MustCompile(`const\s+ProtocolVersion\s*=\s*(\d+)`)
	coreMetaBlockRE    = regexp.MustCompile(`export const __mygo_tsx_meta__\s*=\s*\{([\s\S]*?)\};`)
	coreMetaProtocolRE = regexp.MustCompile(`protocolVersion"?\s*:\s*(\d+)`)
	coreMetaMinEngRE   = regexp.MustCompile(`minEngineVersion"?\s*:\s*"([^"]+)"`)
	goMinEngineRE      = regexp.MustCompile(`minEngineVer\s*=\s*"([^"]+)"`)
	goProtocolRE       = regexp.MustCompile(`protocolVersion\s*=\s*(\d+)`)
	cliVersionRE       = regexp.MustCompile(`case\s+"--version"[\s\S]{0,240}?Fprintln\([^,]+,\s*"([^"]+)"\)`)
	cliMetaCommentRE   = regexp.MustCompile(`__MYGO_TSX_META__\s*(\{[^}]*\})`)
)

func readRepoText(rootDir, rel string) (string, error) {
	data, err := os.ReadFile(filepath.Join(rootDir, filepath.FromSlash(rel)))
	if err != nil {
		return "", err
	}
	return strings.TrimPrefix(string(data), "\ufeff"), nil
}

// ValidateVersionSet requires every engine source to agree and every protocol
// source to agree.
func ValidateVersionSet(engineEntries, protocolEntries []VersionEntry) []string {
	var issues []string
	checkGroup := func(label string, entries []VersionEntry) {
		if len(entries) == 0 {
			issues = append(issues, label+": no sources found")
			return
		}
		reference := entries[0]
		if reference.Value == "" {
			issues = append(issues, reference.Source+": missing value")
		}
		for _, entry := range entries {
			if entry.Value == "" {
				issues = append(issues, entry.Source+": missing value")
				continue
			}
			if entry.Value != reference.Value {
				issues = append(issues, fmt.Sprintf("%s = %s != %s = %s", entry.Source, entry.Value, reference.Source, reference.Value))
			}
		}
	}
	checkGroup("engine version", engineEntries)
	checkGroup("protocol version", protocolEntries)
	return issues
}

func firstSubmatch(text, pattern, label string, notes *[]string) string {
	m := regexp.MustCompile(pattern).FindStringSubmatch(text)
	if m == nil {
		*notes = append(*notes, "cannot parse "+label)
		return ""
	}
	return m[1]
}

// CollectVersionInfo reads the remaining Go/protocol/TS version surfaces.
// npm metadata (package.json/package-lock/packages/cli) is intentionally not
// consulted: the repository is Node-free.
func CollectVersionInfo(rootDir string) VersionInfo {
	info := VersionInfo{}

	if text, err := readRepoText(rootDir, "protocol/protocol.go"); err != nil {
		info.Engine = append(info.Engine, VersionEntry{Source: "protocol/protocol.go EngineVersion"})
		info.Protocol = append(info.Protocol, VersionEntry{Source: "protocol/protocol.go ProtocolVersion"})
		info.Notes = append(info.Notes, fmt.Sprintf("protocol/protocol.go: %v", err))
	} else {
		ev := firstSubmatch(text, protocolEngineRE.String(), "protocol.EngineVersion", &info.Notes)
		pv := firstSubmatch(text, protocolVersionRE.String(), "protocol.ProtocolVersion", &info.Notes)
		info.Engine = append(info.Engine, VersionEntry{Source: "protocol/protocol.go EngineVersion", Value: ev})
		info.Protocol = append(info.Protocol, VersionEntry{Source: "protocol/protocol.go ProtocolVersion", Value: pv})
	}

	if text, err := readRepoText(rootDir, "packages/core/src/meta.ts"); err != nil {
		info.Engine = append(info.Engine, VersionEntry{Source: "packages/core/src/meta.ts minEngineVersion"})
		info.Protocol = append(info.Protocol, VersionEntry{Source: "packages/core/src/meta.ts protocolVersion"})
		info.Notes = append(info.Notes, fmt.Sprintf("packages/core/src/meta.ts: %v", err))
	} else {
		meta := coreMetaBlockRE.FindStringSubmatch(text)
		if meta == nil {
			info.Notes = append(info.Notes, "cannot parse packages/core/src/meta.ts __mygo_tsx_meta__")
			info.Engine = append(info.Engine, VersionEntry{Source: "packages/core/src/meta.ts minEngineVersion"})
			info.Protocol = append(info.Protocol, VersionEntry{Source: "packages/core/src/meta.ts protocolVersion"})
		} else {
			body := meta[1]
			pv := ""
			if m := coreMetaProtocolRE.FindStringSubmatch(body); m != nil {
				pv = m[1]
			} else {
				info.Notes = append(info.Notes, "cannot parse __mygo_tsx_meta__.protocolVersion")
			}
			mv := ""
			if m := coreMetaMinEngRE.FindStringSubmatch(body); m != nil {
				mv = m[1]
			} else {
				info.Notes = append(info.Notes, "cannot parse __mygo_tsx_meta__.minEngineVersion")
			}
			info.Engine = append(info.Engine, VersionEntry{Source: "packages/core/src/meta.ts minEngineVersion", Value: mv})
			info.Protocol = append(info.Protocol, VersionEntry{Source: "packages/core/src/meta.ts protocolVersion", Value: pv})
		}
	}

	if text, err := readRepoText(rootDir, "cmd/mygotsx/workspace.go"); err != nil {
		info.Engine = append(info.Engine, VersionEntry{Source: "cmd/mygotsx/workspace.go minEngineVer"})
		info.Protocol = append(info.Protocol, VersionEntry{Source: "cmd/mygotsx/workspace.go protocolVersion"})
		info.Notes = append(info.Notes, fmt.Sprintf("cmd/mygotsx/workspace.go: %v", err))
	} else {
		mv := firstSubmatch(text, goMinEngineRE.String(), "cmd/mygotsx/workspace.go minEngineVer", &info.Notes)
		pv := firstSubmatch(text, goProtocolRE.String(), "cmd/mygotsx/workspace.go protocolVersion", &info.Notes)
		info.Engine = append(info.Engine, VersionEntry{Source: "cmd/mygotsx/workspace.go minEngineVer", Value: mv})
		info.Protocol = append(info.Protocol, VersionEntry{Source: "cmd/mygotsx/workspace.go protocolVersion", Value: pv})
	}

	if text, err := readRepoText(rootDir, "cmd/mygotsx/run.go"); err != nil {
		info.Engine = append(info.Engine, VersionEntry{Source: "cmd/mygotsx/run.go --version"})
		info.Notes = append(info.Notes, fmt.Sprintf("cmd/mygotsx/run.go: %v", err))
	} else {
		vv := firstSubmatch(text, cliVersionRE.String(), "cmd/mygotsx/run.go --version", &info.Notes)
		info.Engine = append(info.Engine, VersionEntry{Source: "cmd/mygotsx/run.go --version", Value: vv})
	}

	if text, err := readRepoText(rootDir, "cmd/mygotsx/args.go"); err != nil {
		info.Engine = append(info.Engine, VersionEntry{Source: "cmd/mygotsx/args.go meta minEngineVersion"})
		info.Protocol = append(info.Protocol, VersionEntry{Source: "cmd/mygotsx/args.go meta protocolVersion"})
		info.Notes = append(info.Notes, fmt.Sprintf("cmd/mygotsx/args.go: %v", err))
	} else if m := cliMetaCommentRE.FindStringSubmatch(text); m == nil {
		info.Notes = append(info.Notes, "cannot parse cmd/mygotsx/args.go __MYGO_TSX_META__")
		info.Engine = append(info.Engine, VersionEntry{Source: "cmd/mygotsx/args.go meta minEngineVersion"})
		info.Protocol = append(info.Protocol, VersionEntry{Source: "cmd/mygotsx/args.go meta protocolVersion"})
	} else {
		body := m[1]
		mv := ""
		if mm := coreMetaMinEngRE.FindStringSubmatch(body); mm != nil {
			mv = mm[1]
		} else {
			info.Notes = append(info.Notes, "cannot parse cmd/mygotsx/args.go meta minEngineVersion")
		}
		pv := ""
		if mm := coreMetaProtocolRE.FindStringSubmatch(body); mm != nil {
			pv = mm[1]
		} else {
			info.Notes = append(info.Notes, "cannot parse cmd/mygotsx/args.go meta protocolVersion")
		}
		info.Engine = append(info.Engine, VersionEntry{Source: "cmd/mygotsx/args.go meta minEngineVersion", Value: mv})
		info.Protocol = append(info.Protocol, VersionEntry{Source: "cmd/mygotsx/args.go meta protocolVersion", Value: pv})
	}

	return info
}
