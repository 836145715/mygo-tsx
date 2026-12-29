package corebuild

import (
	"errors"
	"fmt"
	"path/filepath"
	"strings"

	"github.com/MoeForge/moejs"
	"github.com/evanw/esbuild/pkg/api"
)

// TestOptions configures bundling and execution of one JavaScript test entry.
type TestOptions struct {
	// Entry is the repository-relative test entry file (for example
	// packages/core/test/core.test.mjs).
	Entry string
	// ResolveCore maps "@mygo-tsx/core" to packages/core/src/index.ts, as the
	// mygoui-tsx tests import the core source package.
	ResolveCore bool
	// Log receives console.log output from the test script. Nil discards it.
	Log func(string)
}

// RunTest bundles opts.Entry into a classic-script IIFE and executes it in a
// pure-Go moejs runtime. Assertion failures and uncaught exceptions are
// returned with their JavaScript stack.
func RunTest(root string, opts TestOptions) error {
	source, err := BundleTest(root, opts)
	if err != nil {
		return err
	}
	name := filepath.Base(opts.Entry)
	if err := RunScript(name, source, opts.Log); err != nil {
		return fmt.Errorf("corebuild: test %s failed: %w", opts.Entry, err)
	}
	return nil
}

// BundleTest bundles a JavaScript test entry and its TypeScript source graph
// into one classic-script IIFE that moejs can execute without Node built-ins.
// The virtual __mygo_bridge module resolves to the shared test stub,
// node:assert/strict resolves to the local assert shim, and (when
// ResolveCore is set) @mygo-tsx/core resolves to the TypeScript source.
func BundleTest(root string, opts TestOptions) ([]byte, error) {
	if strings.TrimSpace(opts.Entry) == "" {
		return nil, fmt.Errorf("corebuild: empty test entry")
	}
	entry := filepath.Join(root, filepath.FromSlash(opts.Entry))
	absEntry, err := filepath.Abs(entry)
	if err != nil {
		return nil, fmt.Errorf("corebuild: resolve test entry: %w", err)
	}
	stub := filepath.Join(root, "packages", "core", "test", "bridge-stub.mjs")
	assertShim := filepath.Join(root, "packages", "core", "test", "assert-shim.mjs")
	coreEntry := filepath.Join(root, "packages", "core", "src", "index.ts")
	coreJSXRuntime := filepath.Join(root, "packages", "core", "src", "jsx-runtime.ts")

	result := api.Build(api.BuildOptions{
		EntryPoints:   []string{absEntry},
		AbsWorkingDir: root,
		Bundle:        true,
		Format:        api.FormatIIFE,
		Platform:      api.PlatformNeutral,
		Target:        api.ES2022,
		Write:         false,
		LogLevel:      api.LogLevelSilent,
		Plugins: []api.Plugin{{
			Name: "mygo-tsx-test-shims",
			Setup: func(build api.PluginBuild) {
				build.OnResolve(api.OnResolveOptions{Filter: `^__mygo_bridge$`}, func(api.OnResolveArgs) (api.OnResolveResult, error) {
					return api.OnResolveResult{Path: stub}, nil
				})
				build.OnResolve(api.OnResolveOptions{Filter: `^node:assert/strict$`}, func(api.OnResolveArgs) (api.OnResolveResult, error) {
					return api.OnResolveResult{Path: assertShim}, nil
				})
				if opts.ResolveCore {
					build.OnResolve(api.OnResolveOptions{Filter: `^@mygo-tsx/core$`}, func(api.OnResolveArgs) (api.OnResolveResult, error) {
						return api.OnResolveResult{Path: coreEntry}, nil
					})
					build.OnResolve(api.OnResolveOptions{Filter: `^@mygo-tsx/core/jsx-runtime$`}, func(api.OnResolveArgs) (api.OnResolveResult, error) {
						return api.OnResolveResult{Path: coreJSXRuntime}, nil
					})
				}
			},
		}},
	})
	if len(result.Errors) > 0 {
		return nil, fmt.Errorf("corebuild: bundle %s: %s", opts.Entry, formatMessages(result.Errors))
	}
	if len(result.OutputFiles) == 0 {
		return nil, fmt.Errorf("corebuild: bundle %s: esbuild produced no output", opts.Entry)
	}
	return append([]byte(nil), result.OutputFiles[0].Contents...), nil
}

// RunScript compiles and executes a classic script in a fresh moejs runtime.
// console.log/warn/error are installed as Go-backed loggers so test scripts do
// not depend on Node globals.
func RunScript(name string, source []byte, logf func(string)) error {
	rt := moejs.NewRuntime(moejs.Options{})
	unhandledRejections := map[moejs.Value]moejs.Value{}
	rt.SetPromiseRejectionTracker(func(p moejs.Value, op moejs.PromiseRejectionOperation) {
		switch op {
		case moejs.PromiseRejectionReject:
			_, reason, _ := moejs.PromiseResult(p)
			unhandledRejections[p] = reason
		case moejs.PromiseRejectionHandle:
			delete(unhandledRejections, p)
		}
	})
	logFn := moejs.NativeFunc(func(r *moejs.Realm, _ moejs.Value, args []moejs.Value) (moejs.Value, error) {
		if logf == nil {
			return moejs.Undefined(), nil
		}
		parts := make([]string, 0, len(args))
		for _, arg := range args {
			s, err := r.ToString(arg)
			if err != nil {
				return moejs.Undefined(), err
			}
			parts = append(parts, s.GoString())
		}
		logf(strings.Join(parts, " "))
		return moejs.Undefined(), nil
	})
	if err := rt.SetGlobal("console", map[string]any{
		"log":   logFn,
		"warn":  logFn,
		"error": logFn,
		"info":  logFn,
	}); err != nil {
		return fmt.Errorf("corebuild: install console shim: %w", err)
	}

	compiled, err := moejs.CompileScriptWith(name, string(source), moejs.CompileOptions{})
	if err != nil {
		return fmt.Errorf("compile %s: %w", name, err)
	}
	res, err := rt.RunScript(compiled)
	if err != nil {
		var exc *moejs.Exception
		if errors.As(err, &exc) && exc.Stack == "" {
			if stack := rt.StackTrace(exc); stack != "" {
				exc.Stack = stack
			}
		}
		return err
	}
	if len(unhandledRejections) > 0 {
		reasons := make([]string, 0, len(unhandledRejections))
		for _, reason := range unhandledRejections {
			reasons = append(reasons, formatJSReason(rt, reason))
		}
		return fmt.Errorf("corebuild: unhandled promise rejection: %s", strings.Join(reasons, "; "))
	}
	if state, result, ok := moejs.PromiseResult(res); ok {
		switch state {
		case moejs.PromisePending:
			return errors.New("corebuild: top-level promise is still pending; async test entry points are not supported")
		case moejs.PromiseRejected:
			return fmt.Errorf("corebuild: top-level promise rejected: %s", formatJSReason(rt, result))
		}
	}
	return nil
}

// formatJSReason renders a promise rejection reason for test diagnostics,
// preferring Error name/message over the engine's generic debug string.
func formatJSReason(rt *moejs.Runtime, v moejs.Value) string {
	if v.IsObject() {
		name, msg := "", ""
		if n, err := rt.Get(v, "name"); err == nil && n.IsString() {
			name = n.String()
		}
		if m, err := rt.Get(v, "message"); err == nil && m.IsString() {
			msg = m.String()
		}
		if msg != "" {
			if name != "" {
				return name + ": " + msg
			}
			return msg
		}
		if name != "" {
			return name
		}
	}
	return v.String()
}
