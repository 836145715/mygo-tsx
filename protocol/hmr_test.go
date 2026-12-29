package protocol_test

import (
	"errors"
	"strings"
	"testing"

	"mygotsx/protocol"
)

func TestHMRMetaValidation(t *testing.T) {
	valid := protocol.Meta{
		ProtocolVersion:  1,
		MinEngineVersion: "0.4.0",
		Format:           protocol.FormatHMR,
		HMRSchema:        protocol.HMRSchemaVersion,
		EntryID:          "src/ui.tsx",
		Capabilities:     []string{"hmr-module-registry", "hmr-hot-update"},
	}
	header, err := protocol.FormatHeader(valid)
	if err != nil {
		t.Fatal(err)
	}
	src := []byte(header + "\nexport function __mygo_mount() { return 1; }\n")
	got, found, err := protocol.ParseMeta(src)
	if err != nil || !found {
		t.Fatalf("ParseMeta: found=%v err=%v", found, err)
	}
	if got.Format != protocol.FormatHMR || got.HMRSchema != 1 || got.EntryID != "src/ui.tsx" || len(got.Capabilities) != 2 {
		t.Fatalf("parsed HMR meta = %+v", got)
	}
	if err := protocol.Validate(got); err != nil {
		t.Fatalf("Validate HMR meta: %v", err)
	}

	cases := []struct {
		name string
		meta protocol.Meta
		want string
	}{
		{
			name: "missing schema",
			meta: protocol.Meta{ProtocolVersion: 1, Format: protocol.FormatHMR, EntryID: "ui.tsx"},
			want: "HMR schema",
		},
		{
			name: "wrong schema",
			meta: protocol.Meta{ProtocolVersion: 1, Format: protocol.FormatHMR, HMRSchema: 2, EntryID: "ui.tsx"},
			want: "HMR schema",
		},
		{
			name: "missing entry",
			meta: protocol.Meta{ProtocolVersion: 1, Format: protocol.FormatHMR, HMRSchema: 1},
			want: "entryId",
		},
		{
			name: "unknown format",
			meta: protocol.Meta{ProtocolVersion: 1, Format: "other-format"},
			want: "artifact format",
		},
	}
	for _, tc := range cases {
		err := protocol.Validate(tc.meta)
		var pe *protocol.ProtocolError
		if !errors.As(err, &pe) || !strings.Contains(pe.Reason, tc.want) {
			t.Errorf("%s: err=%v, want ProtocolError containing %q", tc.name, err, tc.want)
		}
	}

	// Legacy artifacts without a format field remain valid.
	if err := protocol.Validate(protocol.Meta{ProtocolVersion: 1, MinEngineVersion: "0.4.0"}); err != nil {
		t.Fatalf("legacy meta validation changed: %v", err)
	}
}

func TestHotUpdateErrorWrapping(t *testing.T) {
	inner := &protocol.CompileError{File: "hot-update.js", Message: "bad syntax"}
	err := &protocol.HotUpdateError{Stage: protocol.HotUpdateStageCompile, Generation: 3, Err: inner}
	if protocol.HotUpdateStageOf(err) != protocol.HotUpdateStageCompile {
		t.Fatalf("HotUpdateStageOf = %q", protocol.HotUpdateStageOf(err))
	}
	if protocol.CodeOf(err) != protocol.CodeCompile {
		t.Fatalf("CodeOf(HotUpdateError) = %q, want compile", protocol.CodeOf(err))
	}
	var ce *protocol.CompileError
	if !errors.As(err, &ce) || ce != inner {
		t.Fatalf("errors.As unwrap = %#v", ce)
	}
	if !strings.Contains(err.Error(), "compile") {
		t.Fatalf("HotUpdateError text = %q", err.Error())
	}
}
