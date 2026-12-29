package drift

import (
	"encoding/json"
	"fmt"

	"github.com/MoeForge/moejs"
	"github.com/evanw/esbuild/pkg/api"
)

// galleryCatalogEval holds the evaluated exported values of catalog.ts that
// drift checks depend on. Evaluating the real TS module catches wrong reduce
// initial values, arithmetic, or mapping logic that a textual shape check
// would miss.
type galleryCatalogEval struct {
	Totals           map[string]int    `json:"totals"`
	UIARCModuleIDs   map[string]string `json:"uiarcModuleIds"`
	UnknownUIARCPage string            `json:"unknownUIARCPage"`
}

// evaluateGalleryCatalog transpiles catalog.ts to CommonJS with the same
// esbuild Go API the compiler uses and evaluates it in a fresh moejs runtime.
// It fails closed on unrecognized syntax, imports, or runtime errors.
func evaluateGalleryCatalog(src string) (galleryCatalogEval, error) {
	var out galleryCatalogEval
	res := api.Transform(src, api.TransformOptions{
		Loader:     api.LoaderTS,
		Format:     api.FormatCommonJS,
		Platform:   api.PlatformNeutral,
		Target:     api.ES2022,
		Sourcefile: "catalog.ts",
		LogLevel:   api.LogLevelSilent,
		Charset:    api.CharsetUTF8,
	})
	if len(res.Errors) > 0 {
		return out, fmt.Errorf("transform catalog.ts: %s", res.Errors[0].Text)
	}
	script := `var module = { exports: {} };
(function (module, exports) {
` + string(res.Code) + `
})(module, module.exports);
(function (exports) {
  var ids = {};
  var map = exports.UIARC_MODULE_MAP || {};
  for (var key in map) {
    if (Object.prototype.hasOwnProperty.call(map, key)) ids[key] = exports.uiarcModuleId(key);
  }
  return JSON.stringify({
    totals: {
      TOTAL_HEADLESS: exports.TOTAL_HEADLESS,
      TOTAL_UIARC: exports.TOTAL_UIARC,
      TOTAL_BLOCKS: exports.TOTAL_BLOCKS,
      TOTAL_SCREENS: exports.TOTAL_SCREENS
    },
    uiarcModuleIds: ids,
    unknownUIARCPage: exports.uiarcModuleId("__drift_unknown_page__")
  });
})(module.exports);
`
	rt := moejs.NewRuntime(moejs.Options{})
	compiled, err := moejs.CompileScriptWith("catalog.ts.cjs", script, moejs.CompileOptions{})
	if err != nil {
		return out, fmt.Errorf("compile catalog.ts: %w", err)
	}
	value, err := rt.RunScript(compiled)
	if err != nil {
		return out, fmt.Errorf("evaluate catalog.ts: %w", err)
	}
	raw, err := rt.ToGo(value)
	if err != nil {
		return out, fmt.Errorf("read catalog.ts evaluation: %w", err)
	}
	text, ok := raw.(string)
	if !ok {
		return out, fmt.Errorf("catalog.ts evaluation returned %T, want JSON string", raw)
	}
	if err := json.Unmarshal([]byte(text), &out); err != nil {
		return out, fmt.Errorf("decode catalog.ts evaluation: %w", err)
	}
	return out, nil
}
