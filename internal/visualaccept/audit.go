package visualaccept

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// AuditMeta is the page-level metadata format written by the full-gallery
// visual audit (reference side: root/ref/meta/<theme>/*.json).
type AuditMeta struct {
	Section string   `json:"section"`
	ID      string   `json:"id"`
	Title   string   `json:"title"`
	Theme   string   `json:"theme"`
	File    string   `json:"file"`
	Width   int      `json:"width"`
	Height  int      `json:"height"`
	Texts   []string `json:"texts"`
	Access  []Access `json:"access"`
}

// NormalizeSection maps reference gallery section labels and our section ids
// onto the same canonical key.
func NormalizeSection(s string) string {
	switch strings.ToLower(strings.TrimSpace(s)) {
	case "headless":
		return "headless"
	case "components", "uiarc", "uiarc components":
		return "uiarc"
	case "blocks":
		return "blocks"
	case "screens":
		return "screens"
	default:
		return strings.ToLower(strings.TrimSpace(s))
	}
}

// NormTitle keeps lowercase ASCII letters/digits so reference "Badge anchor"
// and gallery titles match regardless of punctuation/spacing.
func NormTitle(s string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(s) {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// AuditKey builds the lookup key for a gallery page across reference/ours.
func AuditKey(section, theme, title string) string {
	return NormalizeSection(section) + "|" + theme + "|" + NormTitle(title)
}

// LoadAuditIndex loads the cached reference page baseline index. The root is
// expected to contain ref/<theme>/*.png and ref/meta/<theme>/*.json.
func LoadAuditIndex(root string) (map[string]AuditMeta, error) {
	metaRoot := filepath.Join(root, "ref", "meta")
	var files []string
	if err := filepath.WalkDir(metaRoot, func(path string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !d.IsDir() && filepath.Ext(path) == ".json" {
			files = append(files, path)
		}
		return nil
	}); err != nil {
		return nil, fmt.Errorf("read reference meta index %s: %w", metaRoot, err)
	}
	sort.Strings(files)
	index := make(map[string]AuditMeta, len(files))
	for _, path := range files {
		data, err := os.ReadFile(path)
		if err != nil {
			return nil, err
		}
		var m AuditMeta
		if err := json.Unmarshal(data, &m); err != nil {
			return nil, fmt.Errorf("decode %s: %w", path, err)
		}
		if m.Theme == "" {
			m.Theme = filepath.Base(filepath.Dir(path))
		}
		if m.Access == nil {
			m.Access = []Access{}
		}
		if m.Texts == nil {
			m.Texts = []string{}
		}
		index[AuditKey(m.Section, m.Theme, m.Title)] = m
	}
	return index, nil
}

// LoadAuditSnapshot loads the reference PNG for one page metadata entry.
func LoadAuditSnapshot(root string, m AuditMeta) (Snapshot, error) {
	pngPath := filepath.Join(root, "ref", m.Theme, m.File)
	f, err := os.Open(pngPath)
	if err != nil {
		return Snapshot{}, err
	}
	defer f.Close()
	img, err := decodePNG(f)
	if err != nil {
		return Snapshot{}, fmt.Errorf("decode %s: %w", pngPath, err)
	}
	if m.Width == 0 {
		m.Width = img.Bounds().Dx()
	}
	if m.Height == 0 {
		m.Height = img.Bounds().Dy()
	}
	return Snapshot{
		Meta: Meta{
			Schema:    Schema,
			Component: NormalizeSection(m.Section),
			Theme:     m.Theme,
			State:     m.Title,
			File:      m.File,
			Width:     m.Width,
			Height:    m.Height,
			Texts:     m.Texts,
			Access:    m.Access,
		},
		Image: img,
	}, nil
}
