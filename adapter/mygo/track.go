package mygo

import (
	"fmt"
	"strconv"
	"strings"

	s "github.com/egoist/mygo/style"
)

// ---------------------------------------------------------------------------
// Grid tracks

// parseTrackList parses the TSX columns/rows prop values into MyGo
// style.TrackList. Accepts:
//   - a number n: Repeat(n, Fr(1))
//   - a string: "1fr 2fr", "220px fit-content", "repeat(3, 1fr)",
//     "repeat(auto-fill, minmax(240px, 1fr))", "minmax(240, 1fr)"
//   - an array of those or track objects {fixed|fr|percent|fit|min|max|minContent}
func parseTrackList(v any) (s.TrackList, error) {
	switch x := v.(type) {
	case nil:
		return s.TrackList{}, nil
	case float64, float32, int, int64, uint32:
		f, _ := propFloatAny(x)
		n := int(f)
		if n <= 0 {
			return s.TrackList{}, fmt.Errorf("grid track count must be positive")
		}
		return s.Repeat(n, s.Fr(1)), nil
	case string:
		return parseTrackString(x)
	case []any:
		tracks := make([]s.Track, 0, len(x))
		for i, item := range x {
			switch t := item.(type) {
			case map[string]any:
				track, err := parseTrackObject(t)
				if err != nil {
					return s.TrackList{}, fmt.Errorf("track[%d]: %w", i, err)
				}
				tracks = append(tracks, track)
			case string:
				// A single array element may itself be a repeat(...) list
				// only if it is the only element; otherwise parse one track.
				track, err := parseSingleTrack(t)
				if err != nil {
					return s.TrackList{}, fmt.Errorf("track[%d]: %w", i, err)
				}
				tracks = append(tracks, track)
			default:
				f, ok := propFloatAny(item)
				if !ok {
					return s.TrackList{}, fmt.Errorf("track[%d]: unsupported value %T", i, item)
				}
				tracks = append(tracks, s.Fixed(float32(f)))
			}
		}
		return s.Tracks(tracks...), nil
	case map[string]any:
		track, err := parseTrackObject(x)
		if err != nil {
			return s.TrackList{}, err
		}
		return s.Tracks(track), nil
	default:
		return s.TrackList{}, fmt.Errorf("unsupported grid tracks value %T", v)
	}
}

func parseTrackObject(m map[string]any) (s.Track, error) {
	var t s.Track
	set := false
	if v, ok := m["fixed"]; ok {
		f, _ := propFloatAny(v)
		t = s.Fixed(float32(f))
		set = true
	} else if v, ok := m["fr"]; ok {
		f, ok := propFloatAny(v)
		if !ok {
			return t, fmt.Errorf("fr expects a number")
		}
		t = s.Fr(float32(f))
		set = true
	} else if v, ok := m["percent"]; ok {
		f, _ := propFloatAny(v)
		t = s.PercentTrack(float32(f))
		set = true
	} else if v, ok := m["fit"]; ok {
		if propBoolAny(v) {
			t = s.FitContent()
			set = true
		}
	} else if v, ok := m["content"]; ok {
		if propBoolAny(v) {
			t = s.FitContent()
			set = true
		}
	}
	if !set {
		t = s.FitContent()
	}
	if v, ok := m["min"]; ok {
		if f, ok := propFloatAny(v); ok {
			t = t.Min(float32(f))
		}
	}
	if v, ok := m["max"]; ok {
		if f, ok := propFloatAny(v); ok {
			t = t.Max(float32(f))
		}
	}
	if v, ok := m["minContent"]; ok && propBoolAny(v) {
		t = t.MinContent()
	}
	return t, nil
}

func splitTrackTokens(input string) []string {
	var out []string
	var cur strings.Builder
	depth := 0
	for _, r := range input {
		switch r {
		case '(':
			depth++
			cur.WriteRune(r)
		case ')':
			if depth > 0 {
				depth--
			}
			cur.WriteRune(r)
		case ',', ' ', '\t', '\n':
			if depth > 0 {
				cur.WriteRune(r)
				continue
			}
			if cur.Len() > 0 {
				out = append(out, strings.TrimSpace(cur.String()))
				cur.Reset()
			}
		default:
			cur.WriteRune(r)
		}
	}
	if cur.Len() > 0 {
		out = append(out, strings.TrimSpace(cur.String()))
	}
	return out
}

func parseTrackString(input string) (s.TrackList, error) {
	tokens := splitTrackTokens(input)
	if len(tokens) == 0 {
		return s.TrackList{}, fmt.Errorf("empty grid tracks")
	}
	if len(tokens) == 1 {
		if list, ok, err := parseRepeatToken(tokens[0]); ok || err != nil {
			return list, err
		}
		track, err := parseSingleTrack(tokens[0])
		if err != nil {
			return s.TrackList{}, err
		}
		return s.Tracks(track), nil
	}
	tracks := make([]s.Track, 0, len(tokens))
	for _, tok := range tokens {
		track, err := parseSingleTrack(tok)
		if err != nil {
			return s.TrackList{}, err
		}
		tracks = append(tracks, track)
	}
	return s.Tracks(tracks...), nil
}

func parseRepeatToken(tok string) (s.TrackList, bool, error) {
	low := strings.ToLower(strings.TrimSpace(tok))
	if !strings.HasPrefix(low, "repeat(") || !strings.HasSuffix(low, ")") {
		return s.TrackList{}, false, nil
	}
	inner := tok[len("repeat(") : len(tok)-1]
	comma := strings.Index(inner, ",")
	if comma < 0 {
		return s.TrackList{}, true, fmt.Errorf("repeat expects repeat(count, track)")
	}
	countStr := strings.TrimSpace(inner[:comma])
	trackStr := strings.TrimSpace(inner[comma+1:])
	track, err := parseSingleTrack(trackStr)
	if err != nil {
		return s.TrackList{}, true, err
	}
	switch strings.ToLower(countStr) {
	case "auto-fill":
		return s.RepeatAutoFill(track), true, nil
	case "auto-fit":
		return s.RepeatAutoFit(track), true, nil
	default:
		n, err := strconv.Atoi(countStr)
		if err != nil || n <= 0 {
			return s.TrackList{}, true, fmt.Errorf("invalid repeat count %q", countStr)
		}
		return s.Repeat(n, track), true, nil
	}
}

func parseSingleTrack(tok string) (s.Track, error) {
	tok = strings.TrimSpace(tok)
	low := strings.ToLower(tok)
	if low == "auto" || low == "content" || low == "fit" || low == "fit-content" || low == "auto-content" {
		return s.FitContent(), nil
	}
	if strings.HasPrefix(low, "minmax(") && strings.HasSuffix(low, ")") {
		inner := tok[len("minmax(") : len(tok)-1]
		parts := strings.SplitN(inner, ",", 2)
		if len(parts) != 2 {
			return s.Track{}, fmt.Errorf("minmax expects two arguments")
		}
		minStr := strings.TrimSpace(parts[0])
		maxStr := strings.TrimSpace(parts[1])
		var track s.Track
		maxLower := strings.ToLower(maxStr)
		switch {
		case strings.HasSuffix(maxLower, "fr"):
			f, err := strconv.ParseFloat(strings.TrimSuffix(maxLower, "fr"), 32)
			if err != nil {
				return s.Track{}, fmt.Errorf("invalid fr track %q", maxStr)
			}
			track = s.Fr(float32(f))
		case maxLower == "auto" || maxLower == "content":
			track = s.FitContent()
		default:
			f, err := strconv.ParseFloat(strings.TrimSuffix(maxLower, "px"), 32)
			if err != nil {
				return s.Track{}, fmt.Errorf("invalid track max %q", maxStr)
			}
			track = s.Fixed(float32(f))
		}
		if minLower := strings.ToLower(minStr); !(minLower == "auto" || minLower == "0") {
			if f, err := strconv.ParseFloat(strings.TrimSuffix(minLower, "px"), 32); err == nil {
				track = track.Min(float32(f))
			}
		}
		if strings.Contains(low, "mincontent") {
			track = track.MinContent()
		}
		return track, nil
	}
	if strings.HasSuffix(low, "fr") {
		f, err := strconv.ParseFloat(strings.TrimSuffix(low, "fr"), 32)
		if err != nil {
			return s.Track{}, fmt.Errorf("invalid fr track %q", tok)
		}
		return s.Fr(float32(f)), nil
	}
	if strings.HasSuffix(low, "%") {
		f, err := strconv.ParseFloat(strings.TrimSuffix(low, "%"), 32)
		if err != nil {
			return s.Track{}, fmt.Errorf("invalid percent track %q", tok)
		}
		return s.PercentTrack(float32(f)), nil
	}
	if strings.HasSuffix(low, "mincontent") {
		// e.g. "1fr:mincontent" or "fr-mincontent"
		return s.Fr(1).MinContent(), nil
	}
	if f, err := strconv.ParseFloat(strings.TrimSuffix(low, "px"), 32); err == nil {
		return s.Fixed(float32(f)), nil
	}
	return s.Track{}, fmt.Errorf("unknown grid track %q", tok)
}
