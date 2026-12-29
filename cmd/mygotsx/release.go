package main

import (
	"bytes"
	"fmt"
	"sort"
	"strings"

	"github.com/evanw/esbuild/pkg/api"
)

// stripReleaseDevTools removes the optional devtools helper exports from a
// compiled ESM artifact for --release. compiler.TransformFS always emits the
// devtools wrapper exports, so the CLI drops those export specifiers and runs
// one tree-shaking esbuild pass so the now-unused wrapper and core devtools
// helpers disappear without touching compiler/ internals.
func stripReleaseDevTools(code []byte) ([]byte, error) {
	header, body := splitMetaHeader(code)
	updated, removed, err := stripDevToolsExports(string(body))
	if err != nil {
		return nil, err
	}
	if !removed {
		return nil, fmt.Errorf("release strip: expected devtools helper exports were not removed")
	}
	result := api.Build(api.BuildOptions{
		Stdin: &api.StdinOptions{
			Contents:   updated,
			Sourcefile: "release.js",
			Loader:     api.LoaderJS,
		},
		Bundle:   true,
		Write:    false,
		Format:   api.FormatESModule,
		Platform: api.PlatformNeutral,
		Target:   api.ES2022,
		// The artifact is already a single bundled module; only runtime
		// virtual/host-module imports (e.g. __mygo_bridge and bare host
		// specifiers) remain, so keep every import external.
		External:      []string{"*"},
		TreeShaking:   api.TreeShakingTrue,
		LogLevel:      api.LogLevelSilent,
		Charset:       api.CharsetUTF8,
		LegalComments: api.LegalCommentsNone,
		Sourcemap:     api.SourceMapNone,
	})
	if len(result.Errors) > 0 {
		return nil, fmt.Errorf("release strip: %s", result.Errors[0].Text)
	}
	if len(result.OutputFiles) == 0 {
		return nil, fmt.Errorf("release strip: esbuild produced no output")
	}
	out := make([]byte, 0, len(header)+1+len(result.OutputFiles[0].Contents))
	if len(header) > 0 {
		out = append(out, header...)
		out = append(out, '\n')
	}
	out = append(out, result.OutputFiles[0].Contents...)
	return out, nil
}

// splitMetaHeader separates the leading static metadata comment line from the
// JS body so the second esbuild pass cannot drop the comment.
func splitMetaHeader(code []byte) (header, body []byte) {
	nl := bytes.IndexByte(code, '\n')
	if nl < 0 {
		return nil, code
	}
	first := code[:nl]
	if !bytes.HasPrefix(first, []byte("/* __MYGO_TSX_META__")) {
		return nil, code
	}
	return first, code[nl+1:]
}

var devToolsExports = map[string]bool{
	"__mygo_devtools_set_enabled": true,
	"__mygo_devtools_snapshot":    true,
}

// stripDevToolsExports rewrites the trailing ESM export block, dropping the
// devtools helper specifiers. It reports whether anything was removed.
func stripDevToolsExports(body string) (string, bool, error) {
	idx := strings.LastIndex(body, "export {")
	if idx < 0 {
		return body, false, fmt.Errorf("release strip: expected trailing export block not found")
	}
	endRel := strings.Index(body[idx:], "};")
	if endRel < 0 {
		return body, false, fmt.Errorf("release strip: malformed export block")
	}
	end := idx + endRel + len("};")
	block := body[idx:end]
	inner := strings.TrimPrefix(block, "export {")
	inner = strings.TrimSuffix(inner, "};")
	var kept []string
	found := map[string]bool{}
	for _, raw := range strings.Split(inner, "\n") {
		line := strings.TrimSpace(raw)
		if line == "" {
			continue
		}
		line = strings.TrimSuffix(line, ",")
		exported := line
		if pos := strings.Index(line, " as "); pos >= 0 {
			exported = strings.TrimSpace(line[pos+4:])
		}
		if devToolsExports[exported] {
			found[exported] = true
			continue
		}
		kept = append(kept, line)
	}
	removed := len(found) > 0
	if !removed {
		return body, false, fmt.Errorf("release strip: expected devtools helper exports not found in trailing export block")
	}
	if len(found) != len(devToolsExports) {
		missing := make([]string, 0, len(devToolsExports)-len(found))
		for name := range devToolsExports {
			if !found[name] {
				missing = append(missing, name)
			}
		}
		sort.Strings(missing)
		return body, false, fmt.Errorf("release strip: missing expected devtools helper exports in trailing export block: %s", strings.Join(missing, ", "))
	}
	var b strings.Builder
	b.WriteString(body[:idx])
	b.WriteString("export {\n")
	for i, spec := range kept {
		b.WriteString("  ")
		b.WriteString(spec)
		if i < len(kept)-1 {
			b.WriteString(",")
		}
		b.WriteString("\n")
	}
	b.WriteString("};")
	b.WriteString(body[end:])
	return b.String(), true, nil
}
