package main

import (
	"strings"
	"testing"
)

func TestStripReleaseDevToolsRejectsMalformedOutput(t *testing.T) {
	header := "/* __MYGO_TSX_META__ {\"protocolVersion\":1} */\n"
	cases := []struct {
		name       string
		code       string
		wantSubstr string
	}{
		{
			name:       "missingTrailingExportBlock",
			code:       header + "const x = 1;\n",
			wantSubstr: "expected trailing export block not found",
		},
		{
			name:       "exportBlockWithoutDevTools",
			code:       header + "const x = 1;\nexport {\n  x,\n};\n",
			wantSubstr: "expected devtools helper exports not found",
		},
		{
			name:       "malformedExportBlock",
			code:       header + "export {\n  __mygo_devtools_set_enabled,\n",
			wantSubstr: "malformed export block",
		},
		{
			name:       "missingOneExpectedDevToolsExport",
			code:       header + "const x = 1;\nexport {\n  x,\n  __mygo_devtools_set_enabled,\n};\n",
			wantSubstr: "missing expected devtools helper exports",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := stripReleaseDevTools([]byte(tc.code))
			if err == nil {
				t.Fatalf("stripReleaseDevTools succeeded, want error")
			}
			if !strings.Contains(err.Error(), tc.wantSubstr) {
				t.Fatalf("error = %v, want substring %q", err, tc.wantSubstr)
			}
		})
	}
}
