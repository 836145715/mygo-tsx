package visualaccept

import (
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"os"
	"path/filepath"
)

// ContactTile is one labeled frame placed on a component contact sheet.
type ContactTile struct {
	Label string
	Image *image.RGBA
}

// SheetTile records a tile's position in the composed contact sheet.
type SheetTile struct {
	Label string `json:"label"`
	Row   int    `json:"row"`
	Col   int    `json:"col"`
	X     int    `json:"x"`
	Y     int    `json:"y"`
	W     int    `json:"w"`
	H     int    `json:"h"`
}

// ContactSheet is the composed image plus its tile order metadata.
type ContactSheet struct {
	Component string
	Image     *image.RGBA
	Tiles     []SheetTile
}

// ComposeContactSheet lays tiles out in a cols-wide grid with 6px gaps. All
// tiles must have the same dimensions; labels live in the JSON sidecar so the
// PNG needs no font rendering.
func ComposeContactSheet(component string, tiles []ContactTile, cols int) (ContactSheet, error) {
	if len(tiles) == 0 {
		return ContactSheet{}, fmt.Errorf("contact sheet %s: no tiles", component)
	}
	if cols <= 0 {
		cols = len(tiles)
	}
	w, h := tiles[0].Image.Bounds().Dx(), tiles[0].Image.Bounds().Dy()
	for _, t := range tiles {
		if t.Image == nil {
			return ContactSheet{}, fmt.Errorf("contact sheet %s: nil tile %q", component, t.Label)
		}
		if t.Image.Bounds().Dx() != w || t.Image.Bounds().Dy() != h {
			return ContactSheet{}, fmt.Errorf("contact sheet %s: tile %q is %dx%d, want %dx%d", component, t.Label, t.Image.Bounds().Dx(), t.Image.Bounds().Dy(), w, h)
		}
	}
	const gap = 6
	rows := (len(tiles) + cols - 1) / cols
	canvas := image.NewRGBA(image.Rect(0, 0, cols*w+(cols+1)*gap, rows*h+(rows+1)*gap))
	draw.Draw(canvas, canvas.Bounds(), &image.Uniform{C: color.RGBA{R: 0x80, G: 0x80, B: 0x80, A: 0xff}}, image.Point{}, draw.Src)
	out := ContactSheet{Component: component, Image: canvas}
	for i, t := range tiles {
		row, col := i/cols, i%cols
		x, y := gap+col*(w+gap), gap+row*(h+gap)
		draw.Draw(canvas, image.Rect(x, y, x+w, y+h), t.Image, t.Image.Bounds().Min, draw.Src)
		out.Tiles = append(out.Tiles, SheetTile{Label: t.Label, Row: row, Col: col, X: x, Y: y, W: w, H: h})
	}
	return out, nil
}

// SaveContactSheet writes sheets/<component>-contact.png and its .json
// sidecar under outDir.
func SaveContactSheet(outDir string, sheet ContactSheet) (string, error) {
	dir := filepath.Join(outDir, "sheets")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	pngPath := filepath.Join(dir, sheet.Component+"-contact.png")
	f, err := os.Create(pngPath)
	if err != nil {
		return "", err
	}
	if err := png.Encode(f, sheet.Image); err != nil {
		_ = f.Close()
		return "", err
	}
	if err := f.Close(); err != nil {
		return "", err
	}
	data, err := json.MarshalIndent(struct {
		Component string      `json:"component"`
		Width     int         `json:"width"`
		Height    int         `json:"height"`
		Tiles     []SheetTile `json:"tiles"`
	}{sheet.Component, sheet.Image.Bounds().Dx(), sheet.Image.Bounds().Dy(), sheet.Tiles}, "", "  ")
	if err != nil {
		return "", err
	}
	if err := os.WriteFile(pngPath[:len(pngPath)-len(".png")]+".json", data, 0o644); err != nil {
		return "", err
	}
	return pngPath, nil
}
