package protocol

import (
	"bytes"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

// Meta is the static metadata carried by a compiled module artifact. CLI
// emits it in a leading magic comment:
//
//	/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
//
// and optionally exports __mygo_tsx_meta__ for diagnostics. Only the static
// header (or ModuleSource.Meta) is used for pre-execution validation because
// JS export values are unavailable until top-level evaluation (Phase 0).
type Meta struct {
	ProtocolVersion  int    `json:"protocolVersion"`
	MinEngineVersion string `json:"minEngineVersion,omitempty"`
	ModuleID         string `json:"moduleId,omitempty"`
	// Format identifies non-default artifact formats. Empty (or "esm") is the
	// legacy single-file ESM artifact; FormatHMR is the Phase 5 module-registry
	// HMR bootstrap produced by `mygo-tsx build --hmr` / compiler HMR builds.
	Format string `json:"format,omitempty"`
	// HMRSchema is the HMR module-registry protocol version (1 when Format is
	// FormatHMR).
	HMRSchema    int      `json:"hmrSchema,omitempty"`
	EntryID      string   `json:"entryId,omitempty"`
	Capabilities []string `json:"capabilities,omitempty"`
}

// FormatHMR is the static Meta.Format value of an HMR bootstrap artifact.
const FormatHMR = "mygo-tsx-hmr"

// HMRSchemaVersion is the current HMR module-registry payload schema version.
const HMRSchemaVersion = 1

// MetaMarker is the token identifying the static metadata comment.
const MetaMarker = "__MYGO_TSX_META__"

// MetaHeaderPrefix and MetaHeaderSuffix frame the JSON payload in source.
const (
	MetaHeaderPrefix = "/* " + MetaMarker + " "
	MetaHeaderSuffix = " */"
)

// FormatHeader returns the magic comment line for meta (without trailing
// newline).
func FormatHeader(meta Meta) (string, error) {
	b, err := json.Marshal(meta)
	if err != nil {
		return "", err
	}
	return MetaHeaderPrefix + string(b) + MetaHeaderSuffix, nil
}

// ParseMeta extracts and parses the static metadata from the leading section
// of a JS module source. found is false when no marker comment is present.
// A comment carrying malformed JSON returns a *ProtocolError.
//
// Only the first 64 KiB are scanned and only comments before the first code
// token are considered, so module-level code cannot smuggle metadata.
func ParseMeta(source []byte) (meta Meta, found bool, err error) {
	head := source
	if len(head) > 64<<10 {
		head = head[:64<<10]
	}
	// Strip UTF-8 BOM and optional hashbang line.
	head = bytes.TrimPrefix(head, []byte{0xEF, 0xBB, 0xBF})
	if bytes.HasPrefix(head, []byte("#!")) {
		if i := bytes.IndexByte(head, '\n'); i >= 0 {
			head = head[i+1:]
		} else {
			head = nil
		}
	}
	pos := 0
	for pos < len(head) {
		// Skip whitespace and line terminators.
		for pos < len(head) && isSpace(head[pos]) {
			pos++
		}
		if pos+1 >= len(head) || head[pos] != '/' {
			break
		}
		switch head[pos+1] {
		case '/':
			// Line comment: skip to end of line.
			if i := bytes.IndexByte(head[pos:], '\n'); i >= 0 {
				pos += i + 1
				continue
			}
			return meta, false, nil
		case '*':
			end := bytes.Index(head[pos+2:], []byte("*/"))
			if end < 0 {
				return meta, false, nil
			}
			comment := head[pos+2 : pos+2+end]
			trimmed := bytes.TrimSpace(comment)
			if bytes.HasPrefix(trimmed, []byte(MetaMarker)) {
				payload := bytes.TrimSpace(trimmed[len(MetaMarker):])
				if err := json.Unmarshal(payload, &meta); err != nil {
					return meta, true, &ProtocolError{Reason: "invalid metadata JSON", Err: err}
				}
				return meta, true, nil
			}
			pos = pos + 2 + end + 2
			continue
		default:
			return meta, false, nil
		}
	}
	return meta, false, nil
}

func isSpace(b byte) bool {
	switch b {
	case ' ', '\t', '\r', '\n', '\f', '\v':
		return true
	}
	return false
}

// ParseVersion parses a simple semantic version "major.minor.patch" with an
// optional leading "v". A missing minor/patch defaults to 0.
func ParseVersion(v string) (major, minor, patch int, err error) {
	v = strings.TrimSpace(v)
	v = strings.TrimPrefix(v, "v")
	if v == "" {
		return 0, 0, 0, fmt.Errorf("empty version")
	}
	if i := strings.IndexAny(v, "-+"); i >= 0 {
		v = v[:i]
	}
	parts := strings.Split(v, ".")
	if len(parts) > 3 {
		return 0, 0, 0, fmt.Errorf("invalid version %q", v)
	}
	vals := [3]int{}
	for i, p := range parts {
		if p == "" {
			return 0, 0, 0, fmt.Errorf("invalid version %q", v)
		}
		n, e := strconv.Atoi(p)
		if e != nil || n < 0 {
			return 0, 0, 0, fmt.Errorf("invalid version %q", v)
		}
		vals[i] = n
	}
	return vals[0], vals[1], vals[2], nil
}

// CompareVersions compares two semantic versions; malformed versions sort
// below valid ones and are never considered satisfied by Validate.
func CompareVersions(a, b string) (int, error) {
	amaj, amin, apat, err := ParseVersion(a)
	if err != nil {
		return 0, err
	}
	bmaj, bmin, bpat, err := ParseVersion(b)
	if err != nil {
		return 0, err
	}
	if amaj != bmaj {
		if amaj < bmaj {
			return -1, nil
		}
		return 1, nil
	}
	if amin != bmin {
		if amin < bmin {
			return -1, nil
		}
		return 1, nil
	}
	if apat != bpat {
		if apat < bpat {
			return -1, nil
		}
		return 1, nil
	}
	return 0, nil
}

// Validate checks meta against the engine's protocol and engine version.
func Validate(meta Meta) error {
	if meta.ProtocolVersion == 0 {
		return &ProtocolError{Reason: "metadata missing protocolVersion"}
	}
	if meta.ProtocolVersion != ProtocolVersion {
		return &ProtocolError{
			Reason:          "unsupported protocolVersion",
			ExpectedVersion: ProtocolVersion,
			ActualVersion:   meta.ProtocolVersion,
		}
	}
	if meta.Format != "" && meta.Format != FormatHMR {
		return &ProtocolError{Reason: "unsupported artifact format", Source: meta.Format}
	}
	if meta.Format == FormatHMR {
		if meta.HMRSchema != HMRSchemaVersion {
			return &ProtocolError{
				Reason:          "unsupported HMR schema",
				ExpectedVersion: HMRSchemaVersion,
				ActualVersion:   meta.HMRSchema,
			}
		}
		if meta.EntryID == "" {
			return &ProtocolError{Reason: "HMR artifact missing entryId"}
		}
	}
	if meta.MinEngineVersion != "" {
		cmp, err := CompareVersions(meta.MinEngineVersion, EngineVersion)
		if err != nil {
			return &ProtocolError{
				Reason:           "invalid minEngineVersion",
				MinEngineVersion: meta.MinEngineVersion,
				EngineVersion:    EngineVersion,
				Err:              err,
			}
		}
		if cmp > 0 {
			return &ProtocolError{
				Reason:           "module requires a newer engine",
				MinEngineVersion: meta.MinEngineVersion,
				EngineVersion:    EngineVersion,
			}
		}
	}
	return nil
}

// ValidateSource performs pre-execution static metadata validation for source.
// If override is non-nil it is used when the source has no header; when both
// are present they must agree.
func ValidateSource(source []byte, override *Meta) (Meta, error) {
	header, found, err := ParseMeta(source)
	if err != nil {
		return Meta{}, err
	}
	if !found {
		if override == nil {
			return Meta{}, &ProtocolError{Reason: "missing static metadata header " + MetaMarker}
		}
		if err := Validate(*override); err != nil {
			return *override, err
		}
		return *override, nil
	}
	if override != nil {
		if override.ProtocolVersion != 0 && override.ProtocolVersion != header.ProtocolVersion {
			return header, &ProtocolError{
				Reason:          "ModuleSource.Meta conflicts with source header",
				ExpectedVersion: header.ProtocolVersion,
				ActualVersion:   override.ProtocolVersion,
			}
		}
		if override.MinEngineVersion != "" && override.MinEngineVersion != header.MinEngineVersion {
			return header, &ProtocolError{
				Reason:           "ModuleSource.Meta conflicts with source header",
				MinEngineVersion: header.MinEngineVersion,
				EngineVersion:    override.MinEngineVersion,
			}
		}
		if header.MinEngineVersion == "" && override.MinEngineVersion != "" {
			header.MinEngineVersion = override.MinEngineVersion
		}
		if header.ModuleID == "" {
			header.ModuleID = override.ModuleID
		}
	}
	if err := Validate(header); err != nil {
		return header, err
	}
	return header, nil
}
