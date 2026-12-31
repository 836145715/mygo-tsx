package visualaccept

import (
	"encoding/json"
	"fmt"
	"image"
	"image/draw"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"sort"
	"time"

	"github.com/egoist/mygo/ui"
)

func decodePNG(r io.Reader) (*image.RGBA, error) {
	img, err := png.Decode(r)
	if err != nil {
		return nil, err
	}
	return toRGBA(img), nil
}

func roleString(r ui.AccessRole) string {
	return fmt.Sprintf("%v", r)
}

// Capture clones the current Tester frame together with texts and ARIA state.
// Cloning keeps snapshots independent of later renders.
func Capture(tt *ui.Tester, component, theme, state string) Snapshot {
	src := tt.Image()
	img := cloneRGBA(src)
	texts := append([]string(nil), tt.Texts()...)
	return Snapshot{
		Meta: Meta{
			Schema:    Schema,
			Component: component,
			Theme:     theme,
			State:     state,
			File:      FileName(Meta{Component: component, Theme: theme, State: state}),
			Width:     img.Bounds().Dx(),
			Height:    img.Bounds().Dy(),
			Animating: tt.Animating(),
			Texts:     texts,
			Access:    AccessFromTester(tt),
		},
		Image: img,
	}
}

// Step advances the deterministic Tester clock by d (when positive) and
// renders one frame.
func Step(tt *ui.Tester, d time.Duration) {
	if d > 0 {
		tt.Advance(d)
	}
	tt.Frame()
}

// FileName returns the canonical evidence filename for a metadata key.
func FileName(m Meta) string {
	return m.Component + "-" + m.Theme + "-" + m.State + ".png"
}

// Save writes a snapshot under root/<side>/<theme>/<name>.png plus
// root/<side>/meta/<theme>/<name>.json.
func Save(root, side string, snap Snapshot) (string, error) {
	theme := snap.Meta.Theme
	name := FileName(snap.Meta)
	if snap.Meta.File != name {
		snap.Meta.File = name
	}
	if snap.Meta.Schema == "" {
		snap.Meta.Schema = Schema
	}
	pngDir := filepath.Join(root, side, theme)
	metaDir := filepath.Join(root, side, "meta", theme)
	if err := os.MkdirAll(pngDir, 0o755); err != nil {
		return "", err
	}
	if err := os.MkdirAll(metaDir, 0o755); err != nil {
		return "", err
	}
	pngPath := filepath.Join(pngDir, name)
	f, err := os.Create(pngPath)
	if err != nil {
		return "", err
	}
	if err := png.Encode(f, snap.Image); err != nil {
		_ = f.Close()
		return "", err
	}
	if err := f.Close(); err != nil {
		return "", err
	}
	data, err := json.MarshalIndent(snap.Meta, "", "  ")
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(filepath.Join(metaDir, name[:len(name)-len(".png")]+".json"), data, 0o644); err != nil {
		return "", err
	}
	return pngPath, nil
}

// Load reads one snapshot from root/<side>/<theme> and its metadata sidecar.
func Load(root, side, component, theme, state string) (Snapshot, error) {
	meta := Meta{Component: component, Theme: theme, State: state}
	name := FileName(meta)
	metaPath := filepath.Join(root, side, "meta", theme, name[:len(name)-len(".png")]+".json")
	data, err := os.ReadFile(metaPath)
	if err != nil {
		return Snapshot{}, err
	}
	if err := json.Unmarshal(data, &meta); err != nil {
		return Snapshot{}, fmt.Errorf("decode %s: %w", metaPath, err)
	}
	pngPath := filepath.Join(root, side, theme, name)
	f, err := os.Open(pngPath)
	if err != nil {
		return Snapshot{}, err
	}
	defer f.Close()
	img, err := png.Decode(f)
	if err != nil {
		return Snapshot{}, fmt.Errorf("decode %s: %w", pngPath, err)
	}
	return Snapshot{Meta: meta, Image: toRGBA(img)}, nil
}

// Exists reports whether both the PNG and JSON sidecar exist.
func Exists(root, side, component, theme, state string) bool {
	name := FileName(Meta{Component: component, Theme: theme, State: state})
	if _, err := os.Stat(filepath.Join(root, side, theme, name)); err != nil {
		return false
	}
	_, err := os.Stat(filepath.Join(root, side, "meta", theme, name[:len(name)-len(".png")]+".json"))
	return err == nil
}

// ListMetas reads all meta sidecars of one side for reporting/auditing.
func ListMetas(root, side string) ([]Meta, error) {
	metaRoot := filepath.Join(root, side, "meta")
	var files []string
	err := filepath.WalkDir(metaRoot, func(path string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !d.IsDir() && filepath.Ext(path) == ".json" {
			files = append(files, path)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	sort.Strings(files)
	out := make([]Meta, 0, len(files))
	for _, path := range files {
		data, err := os.ReadFile(path)
		if err != nil {
			return nil, err
		}
		var m Meta
		if err := json.Unmarshal(data, &m); err != nil {
			return nil, fmt.Errorf("decode %s: %w", path, err)
		}
		out = append(out, m)
	}
	return out, nil
}

func cloneRGBA(src *image.RGBA) *image.RGBA {
	b := src.Bounds()
	dst := image.NewRGBA(image.Rect(0, 0, b.Dx(), b.Dy()))
	draw.Draw(dst, dst.Bounds(), src, b.Min, draw.Src)
	return dst
}

func toRGBA(src image.Image) *image.RGBA {
	b := src.Bounds()
	dst := image.NewRGBA(image.Rect(0, 0, b.Dx(), b.Dy()))
	draw.Draw(dst, dst.Bounds(), src, b.Min, draw.Src)
	return dst
}
