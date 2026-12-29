package protocol_test

import (
	"errors"
	"reflect"
	"strings"
	"testing"

	"mygotsx/protocol"
)

func TestMetaHeaderRoundTrip(t *testing.T) {
	meta := protocol.Meta{ProtocolVersion: 1, MinEngineVersion: "0.1.0", ModuleID: "counter"}
	header, err := protocol.FormatHeader(meta)
	if err != nil {
		t.Fatal(err)
	}
	src := "#!/usr/bin/env node\n// leading comment\n" + header + "\nexport default 1;\n"
	got, found, err := protocol.ParseMeta([]byte(src))
	if err != nil || !found {
		t.Fatalf("ParseMeta found=%v err=%v", found, err)
	}
	if !reflect.DeepEqual(got, meta) {
		t.Fatalf("meta = %+v, want %+v", got, meta)
	}
	if _, err := protocol.ValidateSource([]byte(src), nil); err != nil {
		t.Fatalf("ValidateSource: %v", err)
	}
}

func TestMetaValidation(t *testing.T) {
	cases := []struct {
		name         string
		src          string
		override     *protocol.Meta
		wantProtocol bool
		wantReason   string
	}{
		{
			name:         "missing",
			src:          "export default function App() { return 1; }",
			wantProtocol: true,
			wantReason:   "missing static metadata header",
		},
		{
			name:         "version mismatch",
			src:          `/* __MYGO_TSX_META__ {"protocolVersion":2,"minEngineVersion":"0.1.0"} */` + "\nexport default 1;",
			wantProtocol: true,
			wantReason:   "protocolVersion",
		},
		{
			name:         "min engine too new",
			src:          `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"9.0.0"} */` + "\nexport default 1;",
			wantProtocol: true,
			wantReason:   "newer engine",
		},
		{
			name:         "invalid header json",
			src:          `/* __MYGO_TSX_META__ {bad json} */` + "\nexport default 1;",
			wantProtocol: true,
			wantReason:   "invalid metadata JSON",
		},
		{
			name:         "marker after code ignored",
			src:          `export default 1; /* __MYGO_TSX_META__ {"protocolVersion":1} */`,
			wantProtocol: true,
			wantReason:   "missing static metadata header",
		},
		{
			name:     "override valid",
			src:      "export default 1;",
			override: &protocol.Meta{ProtocolVersion: 1, MinEngineVersion: "0.1.0"},
		},
		{
			name:         "override conflict",
			src:          `/* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */` + "\nexport default 1;",
			override:     &protocol.Meta{ProtocolVersion: 2},
			wantProtocol: true,
			wantReason:   "conflicts",
		},
		{
			name:         "missing protocolVersion",
			src:          `/* __MYGO_TSX_META__ {"minEngineVersion":"0.1.0"} */`,
			wantProtocol: true,
			wantReason:   "protocolVersion",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := protocol.ValidateSource([]byte(tc.src), tc.override)
			if tc.wantProtocol {
				var pe *protocol.ProtocolError
				if !errors.As(err, &pe) {
					t.Fatalf("err = %v (%T), want *ProtocolError", err, err)
				}
				if tc.wantReason != "" && !strings.Contains(err.Error(), tc.wantReason) {
					t.Fatalf("err = %q, want substring %q", err.Error(), tc.wantReason)
				}
				if protocol.CodeOf(err) != protocol.CodeProtocol {
					t.Fatalf("code = %q", protocol.CodeOf(err))
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected err: %v", err)
			}
		})
	}
}

func TestProtocolErrorFields(t *testing.T) {
	err := &protocol.ProtocolError{Reason: "bad", ExpectedVersion: 1, ActualVersion: 3}
	var se protocol.StructuredError = err
	if se.Code() != protocol.CodeProtocol {
		t.Fatalf("code = %q", se.Code())
	}
	var pe *protocol.ProtocolError
	if !errors.As(err, &pe) || pe.ActualVersion != 3 {
		t.Fatal("errors.As failed")
	}
}

func TestDecodeOps(t *testing.T) {
	data := []byte(`[
		{"op":"registerStyles","styles":{"1":{"w":100,"bg":"surface"}}},
		{"op":"createNode","id":1,"type":"Column","props":{}},
		{"op":"createText","id":2,"text":"hello"},
		{"op":"setProp","id":2,"key":"text","value":"world"},
		{"op":"insertChild","parent":1,"child":2},
		{"op":"addEvent","id":2,"event":"click","cbId":7},
		{"op":"removeEvent","id":2,"event":"click","cbId":7},
		{"op":"removeChild","parent":1,"child":2}
	]`)
	ops, err := protocol.DecodeOps(data)
	if err != nil {
		t.Fatal(err)
	}
	if len(ops) != 8 {
		t.Fatalf("len = %d", len(ops))
	}
	if ops[0].Op != protocol.OpRegisterStyles || ops[0].Styles[1]["w"] != float64(100) {
		t.Fatalf("styles op = %+v", ops[0])
	}
	if ops[4].Parent != 1 || ops[4].Child != 2 || ops[4].Anchor != 0 {
		t.Fatalf("insert op = %+v", ops[4])
	}
	if ops[5].Event != "click" || ops[5].CbID != 7 {
		t.Fatalf("addEvent op = %+v", ops[5])
	}
	if _, err := protocol.DecodeOps([]byte(`{not array}`)); err == nil {
		t.Fatal("invalid JSON accepted")
	} else {
		var be *protocol.BridgeError
		if !errors.As(err, &be) {
			t.Fatalf("err = %T, want *BridgeError", err)
		}
	}
}

func TestVersionCompare(t *testing.T) {
	cases := []struct {
		a, b string
		want int
	}{
		{"0.1.0", "0.1.0", 0},
		{"0.1.0", "0.2.0", -1},
		{"v1.0.0", "0.9.9", 1},
		{"0.1", "0.1.0", 0},
	}
	for _, tc := range cases {
		got, err := protocol.CompareVersions(tc.a, tc.b)
		if err != nil || got != tc.want {
			t.Fatalf("CompareVersions(%q,%q) = %d,%v want %d", tc.a, tc.b, got, err, tc.want)
		}
	}
	if _, err := protocol.CompareVersions("abc", "0.1.0"); err == nil {
		t.Fatal("invalid version accepted")
	}
}
