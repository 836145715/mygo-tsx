package visualaccept

import (
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

// ImageMetrics summarizes visual difference between reference and ours.
type ImageMetrics struct {
	Width         int     `json:"width"`
	Height        int     `json:"height"`
	SizeMatch     bool    `json:"sizeMatch"`
	MeanDiff      float64 `json:"meanDiff"`      // mean max-channel delta / 255
	DiffRatio     float64 `json:"diffRatio"`     // fraction of pixels with delta > 24
	TileDiff      float64 `json:"tileDiff"`      // fraction of 16px tiles with mean delta > 10
	ChangedPixels int     `json:"changedPixels"` // pixels with delta > 4
}

// Thresholds are the strict comparison gates applied to each baseline case.
type Thresholds struct {
	MaxDiffRatio   float64 `json:"maxDiffRatio"`
	MaxTileDiff    float64 `json:"maxTileDiff"`
	MaxMeanDiff    float64 `json:"maxMeanDiff"`
	MinTextOverlap float64 `json:"minTextOverlap"`
	MaxBoundsDelta float32 `json:"maxBoundsDelta"`
	RequireARIA    bool    `json:"requireARIA"`
}

// StrictThresholds returns the default acceptance gates. The frame is small
// and deterministic, so identical component stages compare at 0 diff; these
// limits allow only sub-pixel/MyGo-patch rounding (<=0.5% pixels, <=1.2% tiles,
// mean delta <=0.003) while flagging real state/style/motion mismatches.
func StrictThresholds() Thresholds {
	return Thresholds{
		MaxDiffRatio:   0.005,
		MaxTileDiff:    0.012,
		MaxMeanDiff:    0.003,
		MinTextOverlap: 1.0,
		MaxBoundsDelta: 2,
		RequireARIA:    true,
	}
}

// Comparison is the evidence and verdict for one component/theme/state case.
type Comparison struct {
	Component    string       `json:"component"`
	Theme        string       `json:"theme"`
	State        string       `json:"state"`
	RefFile      string       `json:"refFile,omitempty"`
	OursFile     string       `json:"oursFile,omitempty"`
	CompareFile  string       `json:"compareFile,omitempty"`
	Metrics      ImageMetrics `json:"metrics"`
	TextOverlap  float64      `json:"textOverlap"`
	RefOnlyTexts []string     `json:"refOnlyTexts,omitempty"`
	OursOnlyText []string     `json:"oursOnlyTexts,omitempty"`
	ARIAEqual    bool         `json:"ariaEqual"`
	ARIAProblems []string     `json:"ariaProblems,omitempty"`
	BoundsDelta  float32      `json:"boundsDelta"`
	Pass         bool         `json:"pass"`
	Reasons      []string     `json:"reasons,omitempty"`
}

func pixDelta(a, b *image.RGBA, x, y int) int {
	ia := a.PixOffset(x, y)
	ib := b.PixOffset(x, y)
	dr := int(a.Pix[ia]) - int(b.Pix[ib])
	dg := int(a.Pix[ia+1]) - int(b.Pix[ib+1])
	db := int(a.Pix[ia+2]) - int(b.Pix[ib+2])
	if dr < 0 {
		dr = -dr
	}
	if dg < 0 {
		dg = -dg
	}
	if db < 0 {
		db = -db
	}
	m := dr
	if dg > m {
		m = dg
	}
	if db > m {
		m = db
	}
	return m
}

// ImageDiff computes pixel metrics over the overlapping canvas. Size mismatch
// is reported explicitly rather than panicking.
func ImageDiff(ref, ours *image.RGBA) ImageMetrics {
	rw, rh := ref.Bounds().Dx(), ref.Bounds().Dy()
	ow, oh := ours.Bounds().Dx(), ours.Bounds().Dy()
	w, h := rw, rh
	sizeMatch := rw == ow && rh == oh
	if ow < w {
		w = ow
	}
	if oh < h {
		h = oh
	}
	m := ImageMetrics{Width: rw, Height: rh, SizeMatch: sizeMatch}
	if w <= 0 || h <= 0 {
		return m
	}
	pix, bad, sum, changed := 0, 0, 0, 0
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			d := pixDelta(ref, ours, x, y)
			pix++
			sum += d
			if d > 4 {
				changed++
			}
			if d > 24 {
				bad++
			}
		}
	}
	m.MeanDiff = float64(sum) / float64(pix) / 255.0
	m.DiffRatio = float64(bad) / float64(pix)
	m.ChangedPixels = changed
	tiles, badTiles := 0, 0
	for ty := 0; ty < h; ty += 16 {
		for tx := 0; tx < w; tx += 16 {
			tileSum, tileN := 0, 0
			for y := ty; y < ty+16 && y < h; y++ {
				for x := tx; x < tx+16 && x < w; x++ {
					tileSum += pixDelta(ref, ours, x, y)
					tileN++
				}
			}
			tiles++
			if tileN > 0 && float64(tileSum)/float64(tileN) > 10 {
				badTiles++
			}
		}
	}
	if tiles > 0 {
		m.TileDiff = float64(badTiles) / float64(tiles)
	}
	return m
}

// NormalizeText mirrors the audit text normalization used for page/subtree
// text overlap.
func NormalizeText(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	s = strings.Join(strings.Fields(s), " ")
	return strings.TrimRight(s, " .:;!?")
}

// TextOverlap returns the overlap ratio and sorted-only texts.
func TextOverlap(ref, ours []string) (float64, []string, []string) {
	rs := map[string]bool{}
	for _, t := range ref {
		if n := NormalizeText(t); n != "" {
			rs[n] = true
		}
	}
	os := map[string]bool{}
	for _, t := range ours {
		if n := NormalizeText(t); n != "" {
			os[n] = true
		}
	}
	inter := 0
	for s := range rs {
		if os[s] {
			inter++
		}
	}
	den := math.Max(float64(len(rs)), float64(len(os)))
	overlap := 0.0
	if den > 0 {
		overlap = float64(inter) / den
	}
	var refOnly, oursOnly []string
	for s := range rs {
		if !os[s] {
			refOnly = append(refOnly, s)
		}
	}
	for s := range os {
		if !rs[s] {
			oursOnly = append(oursOnly, s)
		}
	}
	sort.Strings(refOnly)
	sort.Strings(oursOnly)
	return overlap, refOnly, oursOnly
}

func ariaKey(a Access) string {
	return fmt.Sprintf("role=%s name=%q value=%q desc=%q checked=%t mixed=%t expanded=%t selected=%t disabled=%t invalid=%t focused=%t focusable=%t offscreen=%t min=%g max=%g now=%g step=%g vertical=%t",
		a.Role, a.Name, a.Value, a.Desc, a.Checked, a.Mixed, a.Expanded, a.Selected,
		a.Disabled, a.Invalid, a.Focused, a.Focusable, a.Offscreen, a.Min, a.Max, a.Now, a.Step, a.Vertical)
}

// ARIADiff compares semantic accessibility fields (excluding bounds) as
// multisets and reports the maximum bounds delta for matching nodes.
func ARIADiff(ref, ours []Access) (equal bool, problems []string, boundsDelta float32) {
	rc, oc := map[string]int{}, map[string]int{}
	for _, a := range ref {
		rc[ariaKey(a)]++
	}
	for _, a := range ours {
		oc[ariaKey(a)]++
	}
	seen := map[string]bool{}
	for k, n := range rc {
		if oc[k] != n {
			problems = append(problems, fmt.Sprintf("ref-only/different: %s (ref=%d ours=%d)", k, n, oc[k]))
		}
		seen[k] = true
	}
	for k, n := range oc {
		if !seen[k] && rc[k] != n {
			problems = append(problems, fmt.Sprintf("ours-only/different: %s (ref=%d ours=%d)", k, rc[k], n))
		}
	}
	sort.Strings(problems)
	// Match by role+name in order for bounds delta.
	buckets := map[string][]Access{}
	for _, a := range ref {
		buckets[a.Role+"|"+a.Name] = append(buckets[a.Role+"|"+a.Name], a)
	}
	for _, o := range ours {
		k := o.Role + "|" + o.Name
		rs := buckets[k]
		if len(rs) == 0 {
			continue
		}
		r := rs[0]
		buckets[k] = rs[1:]
		for i := 0; i < 4; i++ {
			d := r.Bounds[i] - o.Bounds[i]
			if d < 0 {
				d = -d
			}
			if d > boundsDelta {
				boundsDelta = d
			}
		}
	}
	if len(problems) > 0 {
		return false, problems, boundsDelta
	}
	return true, nil, boundsDelta
}

// BatchThresholds returns the visual-only page-level gates used by the
// default full-gallery batch comparison. Limits are calibrated per family
// around the current accepted envelope (page chrome + doc text differ from
// the Go reference by design, while preview/chart/layout regressions push
// pages past p90). Flagged pages are candidates for Tier L3 deep review.
// ARIA/keyboard semantics are covered by L2 structural assertions, and the
// cached page baseline metadata predates some ARIA fields.
func BatchThresholds(section string) Thresholds {
	switch NormalizeSection(section) {
	case "headless":
		return Thresholds{MaxDiffRatio: 0.0525, MaxTileDiff: 0.23, MaxMeanDiff: 0.04, MinTextOverlap: 0.22, MaxBoundsDelta: 1e9}
	case "uiarc":
		return Thresholds{MaxDiffRatio: 0.075, MaxTileDiff: 0.23, MaxMeanDiff: 0.055, MinTextOverlap: 0.16, MaxBoundsDelta: 1e9}
	case "blocks":
		return Thresholds{MaxDiffRatio: 0.078, MaxTileDiff: 0.28, MaxMeanDiff: 0.05, MinTextOverlap: 0.10, MaxBoundsDelta: 1e9}
	case "screens":
		return Thresholds{MaxDiffRatio: 0.08, MaxTileDiff: 0.30, MaxMeanDiff: 0.055, MinTextOverlap: 0.15, MaxBoundsDelta: 1e9}
	default:
		return Thresholds{MaxDiffRatio: 0.08, MaxTileDiff: 0.25, MaxMeanDiff: 0.05, MinTextOverlap: 0.10, MaxBoundsDelta: 1e9}
	}
}

// maskedPasswordText reports whether a text entry is only MyGo's password
// mask bullets (the display of a hidden editor value). Newer MyGo versions
// include it in Texts() while the beta.14 reference baseline omits it; the
// password state itself is still asserted through ARIA and the deep checks.
func maskedPasswordText(s string) bool {
	s = strings.TrimSpace(s)
	if s == "" {
		return false
	}
	for _, r := range s {
		if r != '•' {
			return false
		}
	}
	return true
}

// comparableTexts drops editor-value text entries that newer MyGo versions
// include in Texts() while the beta.14 reference baseline only reports them
// through AccessInfo.Value, so value text is compared via ARIA/fields instead.
func comparableTexts(m Meta) []string {
	values := map[string]bool{}
	for _, a := range m.Access {
		if v := NormalizeText(a.Value); v != "" {
			values[v] = true
		}
	}
	out := make([]string, 0, len(m.Texts))
	for _, t := range m.Texts {
		if values[NormalizeText(t)] || maskedPasswordText(t) {
			continue
		}
		out = append(out, t)
	}
	return out
}

// CompareVisual evaluates a full-gallery page pair on image metrics and text
// overlap only (ARIA is intentionally left to structural assertions).
func CompareVisual(ref, ours Snapshot, th Thresholds) Comparison {
	c := Comparison{
		Component: ref.Meta.Component,
		Theme:     ref.Meta.Theme,
		State:     ref.Meta.State,
		RefFile:   ref.Meta.File,
		OursFile:  ours.Meta.File,
		Metrics:   ImageDiff(ref.Image, ours.Image),
		ARIAEqual: true,
	}
	c.TextOverlap, c.RefOnlyTexts, c.OursOnlyText = TextOverlap(comparableTexts(ref.Meta), comparableTexts(ours.Meta))
	if len(c.RefOnlyTexts) > 20 {
		c.RefOnlyTexts = c.RefOnlyTexts[:20]
	}
	if len(c.OursOnlyText) > 20 {
		c.OursOnlyText = c.OursOnlyText[:20]
	}
	if !c.Metrics.SizeMatch {
		c.Reasons = append(c.Reasons, fmt.Sprintf("size mismatch ref=%dx%d ours=%dx%d", ref.Image.Bounds().Dx(), ref.Image.Bounds().Dy(), ours.Image.Bounds().Dx(), ours.Image.Bounds().Dy()))
	}
	if c.Metrics.DiffRatio > th.MaxDiffRatio {
		c.Reasons = append(c.Reasons, fmt.Sprintf("diffRatio %.4f > %.4f", c.Metrics.DiffRatio, th.MaxDiffRatio))
	}
	if c.Metrics.TileDiff > th.MaxTileDiff {
		c.Reasons = append(c.Reasons, fmt.Sprintf("tileDiff %.4f > %.4f", c.Metrics.TileDiff, th.MaxTileDiff))
	}
	if c.Metrics.MeanDiff > th.MaxMeanDiff {
		c.Reasons = append(c.Reasons, fmt.Sprintf("meanDiff %.4f > %.4f", c.Metrics.MeanDiff, th.MaxMeanDiff))
	}
	if c.TextOverlap < th.MinTextOverlap {
		c.Reasons = append(c.Reasons, fmt.Sprintf("textOverlap %.3f < %.3f", c.TextOverlap, th.MinTextOverlap))
	}
	c.Pass = len(c.Reasons) == 0
	if c.Pass {
		c.RefOnlyTexts = nil
		c.OursOnlyText = nil
	}
	return c
}

// Compare evaluates one reference/ours snapshot pair under th.
func Compare(ref, ours Snapshot, th Thresholds) Comparison {
	c := Comparison{
		Component: ref.Meta.Component,
		Theme:     ref.Meta.Theme,
		State:     ref.Meta.State,
		RefFile:   ref.Meta.File,
		OursFile:  ours.Meta.File,
		Metrics:   ImageDiff(ref.Image, ours.Image),
	}
	c.TextOverlap, c.RefOnlyTexts, c.OursOnlyText = TextOverlap(comparableTexts(ref.Meta), comparableTexts(ours.Meta))
	c.ARIAEqual, c.ARIAProblems, c.BoundsDelta = ARIADiff(ref.Meta.Access, ours.Meta.Access)
	if !c.Metrics.SizeMatch {
		c.Reasons = append(c.Reasons, fmt.Sprintf("size mismatch ref=%dx%d ours=%dx%d", ref.Image.Bounds().Dx(), ref.Image.Bounds().Dy(), ours.Image.Bounds().Dx(), ours.Image.Bounds().Dy()))
	}
	if c.Metrics.DiffRatio > th.MaxDiffRatio {
		c.Reasons = append(c.Reasons, fmt.Sprintf("diffRatio %.4f > %.4f", c.Metrics.DiffRatio, th.MaxDiffRatio))
	}
	if c.Metrics.TileDiff > th.MaxTileDiff {
		c.Reasons = append(c.Reasons, fmt.Sprintf("tileDiff %.4f > %.4f", c.Metrics.TileDiff, th.MaxTileDiff))
	}
	if c.Metrics.MeanDiff > th.MaxMeanDiff {
		c.Reasons = append(c.Reasons, fmt.Sprintf("meanDiff %.4f > %.4f", c.Metrics.MeanDiff, th.MaxMeanDiff))
	}
	if c.TextOverlap < th.MinTextOverlap {
		c.Reasons = append(c.Reasons, fmt.Sprintf("textOverlap %.3f < %.3f", c.TextOverlap, th.MinTextOverlap))
	}
	if th.RequireARIA && !c.ARIAEqual {
		c.Reasons = append(c.Reasons, "ARIA mismatch: "+strings.Join(c.ARIAProblems, "; "))
	}
	if c.BoundsDelta > th.MaxBoundsDelta {
		c.Reasons = append(c.Reasons, fmt.Sprintf("boundsDelta %.2f > %.2f", c.BoundsDelta, th.MaxBoundsDelta))
	}
	c.Pass = len(c.Reasons) == 0
	return c
}

// WriteSideBySide writes ref (left) and ours (right) with an 8px divider.
func WriteSideBySide(path string, ref, ours image.Image) error {
	rb, ob := ref.Bounds(), ours.Bounds()
	w := rb.Dx() + 8 + ob.Dx()
	h := rb.Dy()
	if ob.Dy() > h {
		h = ob.Dy()
	}
	canvas := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.Draw(canvas, canvas.Bounds(), &image.Uniform{C: color.RGBA{R: 0xf0, G: 0xf0, B: 0xf0, A: 0xff}}, image.Point{}, draw.Src)
	draw.Draw(canvas, image.Rect(0, 0, rb.Dx(), rb.Dy()), ref, rb.Min, draw.Src)
	divider := image.Rect(rb.Dx(), 0, rb.Dx()+8, h)
	draw.Draw(canvas, divider, &image.Uniform{C: color.RGBA{R: 0x80, G: 0x80, B: 0x80, A: 0xff}}, image.Point{}, draw.Src)
	draw.Draw(canvas, image.Rect(rb.Dx()+8, 0, rb.Dx()+8+ob.Dx(), ob.Dy()), ours, ob.Min, draw.Src)
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	if err := png.Encode(f, canvas); err != nil {
		_ = f.Close()
		return err
	}
	return f.Close()
}
