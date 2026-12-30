package corebuild

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBuildCoreMatchesCommittedRuntime(t *testing.T) {
	root, err := FindRoot(".")
	if err != nil {
		t.Fatal(err)
	}
	out, err := BuildCore(root)
	if err != nil {
		t.Fatal(err)
	}
	stale, err := CheckCore(root, out)
	if err != nil {
		t.Fatal(err)
	}
	if len(stale) > 0 {
		t.Fatalf("runtime core bundles are stale:\n%s", strings.Join(stale, "\n\n"))
	}
}

func TestDiffSummaryReportsChangedHunk(t *testing.T) {
	summary := DiffSummary("runtime/example.js", []byte("a\nb\nc\n"), []byte("a\nB\nc\n"))
	for _, want := range []string{"runtime/example.js is stale", "--- committed/runtime/example.js", "+++ generated/runtime/example.js", "-b", "+B"} {
		if !strings.Contains(summary, want) {
			t.Fatalf("DiffSummary missing %q:\n%s", want, summary)
		}
	}
}

func TestCheckCoreReportsStaleFile(t *testing.T) {
	root := t.TempDir()
	runtimeDir := filepath.Join(root, "runtime")
	if err := os.MkdirAll(runtimeDir, 0o755); err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string]string{
		"core_virtual.js":        "old-core\n",
		"jsx_runtime_virtual.js": "current-jsx\n",
	} {
		if err := os.WriteFile(filepath.Join(runtimeDir, name), []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	stale, err := CheckCore(root, Output{Core: []byte("new-core\n"), JSXRuntime: []byte("current-jsx\n")})
	if err != nil {
		t.Fatal(err)
	}
	if len(stale) != 1 || !strings.Contains(stale[0], "runtime/core_virtual.js is stale") {
		t.Fatalf("CheckCore stale = %#v, want only runtime/core_virtual.js", stale)
	}
}

func TestRunScriptFailureIncludesStack(t *testing.T) {
	err := RunScript("fail.js", []byte("function boom() {\n  throw new Error('assertion boom');\n}\nboom();\n"), nil)
	if err == nil {
		t.Fatal("RunScript succeeded, want failure")
	}
	text := err.Error()
	if !strings.Contains(text, "assertion boom") || !strings.Contains(text, "fail.js:2:") {
		t.Fatalf("RunScript error missing message/stack: %v", err)
	}
}

func newAssertShimFixtureRoot(t *testing.T) string {
	t.Helper()
	repo, err := FindRoot(".")
	if err != nil {
		t.Fatal(err)
	}
	root := t.TempDir()
	for _, rel := range []string{
		"packages/core/test/assert-shim.mjs",
		"packages/core/test/bridge-stub.mjs",
		"packages/core/test/bridge-stub.generated.mjs",
	} {
		data, err := os.ReadFile(filepath.Join(repo, filepath.FromSlash(rel)))
		if err != nil {
			t.Fatal(err)
		}
		dst := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(dst, data, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return root
}

func TestAssertShimDeepEqualAndErrors(t *testing.T) {
	root := newAssertShimFixtureRoot(t)
	cases := []struct {
		name       string
		source     string
		wantFail   bool
		wantSubstr string
	}{
		{
			name:       "shimAssertionFailureFailsGoTest",
			source:     "import assert from \"node:assert/strict\";\nassert.deepEqual(new Map([[\"a\", 1]]), new Map([[\"a\", 2]]));\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:   "mapDeepEqualPass",
			source: "import assert from \"node:assert/strict\";\nassert.deepEqual(new Map([[\"a\", { x: [1, 2] }]]), new Map([[\"a\", { x: [1, 2] }]]));\n",
		},
		{
			name:       "mapValueMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nassert.deepEqual(new Map([[\"a\", { x: 1 }]]), new Map([[\"a\", { x: 2 }]]));\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:       "mapKeyMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nassert.deepEqual(new Map([[\"a\", 1]]), new Map([[\"b\", 1]]));\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:   "setDeepEqualPass",
			source: "import assert from \"node:assert/strict\";\nassert.deepEqual(new Set([{ id: 1 }, [2, 3]]), new Set([[2, 3], { id: 1 }]));\n",
		},
		{
			name:       "setMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nassert.deepEqual(new Set([1, 2]), new Set([1, 3]));\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:   "errorDeepEqualPass",
			source: "import assert from \"node:assert/strict\";\nassert.deepEqual(new Error(\"boom\"), new Error(\"boom\"));\n",
		},
		{
			name:       "errorMessageMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nassert.deepEqual(new Error(\"boom\"), new Error(\"other\"));\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:       "errorNameMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nassert.deepEqual(new Error(\"boom\"), new TypeError(\"boom\"));\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:       "errorPropertyMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nconst a = new Error(\"boom\"); a.code = 1;\nconst b = new Error(\"boom\"); b.code = 2;\nassert.deepEqual(a, b);\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:   "symbolKeyPass",
			source: "import assert from \"node:assert/strict\";\nconst s = Symbol(\"k\");\nconst a = {}; a[s] = { v: 1 };\nconst b = {}; b[s] = { v: 1 };\nassert.deepEqual(a, b);\n",
		},
		{
			name:       "symbolKeyValueMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nconst s = Symbol(\"k\");\nconst a = {}; a[s] = 1;\nconst b = {}; b[s] = 2;\nassert.deepEqual(a, b);\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:       "symbolKeyIdentityMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nconst a = {}; a[Symbol(\"k\")] = 1;\nconst b = {}; b[Symbol(\"k\")] = 1;\nassert.deepEqual(a, b);\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:   "typedArrayPass",
			source: "import assert from \"node:assert/strict\";\nassert.deepEqual(new Uint16Array([1, 2, 65535]), new Uint16Array([1, 2, 65535]));\nassert.deepEqual(new Float32Array([NaN]), new Float32Array([NaN]));\n",
		},
		{
			name:       "typedArrayValueMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nassert.deepEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]));\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:       "typedArrayTypeMismatchFails",
			source:     "import assert from \"node:assert/strict\";\nassert.deepEqual(new Uint8Array([1]), new Int8Array([1]));\n",
			wantFail:   true,
			wantSubstr: "AssertionError",
		},
		{
			name:       "unsupportedAssertionFailsExplicitly",
			source:     "import assert from \"node:assert/strict\";\nassert.throws(() => {});\n",
			wantFail:   true,
			wantSubstr: "unsupported assertion",
		},
		{
			name:       "doesNotThrowAsyncDisallowed",
			source:     "import assert from \"node:assert/strict\";\nassert.doesNotThrow(async () => {});\n",
			wantFail:   true,
			wantSubstr: "does not support async",
		},
		{
			name:       "doesNotThrowReturnedPromiseDisallowed",
			source:     "import assert from \"node:assert/strict\";\nassert.doesNotThrow(() => Promise.resolve());\n",
			wantFail:   true,
			wantSubstr: "returned promises",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			entry := tc.name + ".mjs"
			if err := os.WriteFile(filepath.Join(root, entry), []byte(tc.source), 0o644); err != nil {
				t.Fatal(err)
			}
			err := RunTest(root, TestOptions{Entry: entry})
			if !tc.wantFail {
				if err != nil {
					t.Fatalf("fixture passed unexpectedly: %v", err)
				}
				return
			}
			if err == nil {
				t.Fatalf("fixture succeeded, want failure")
			}
			if !strings.Contains(err.Error(), tc.wantSubstr) {
				t.Fatalf("error = %v, want substring %q", err, tc.wantSubstr)
			}
		})
	}
}

func TestRunScriptRejectsUnhandledAndPendingAsync(t *testing.T) {
	cases := []struct {
		name       string
		source     string
		wantFail   bool
		wantSubstr string
	}{
		{
			name:       "unhandledRejectionFails",
			source:     "Promise.reject(new Error(\"unhandled-boom\"));\n",
			wantFail:   true,
			wantSubstr: "unhandled-boom",
		},
		{
			name:       "asyncThrowFails",
			source:     "(async () => { await Promise.resolve(); throw new Error(\"async-boom\"); })();\n",
			wantFail:   true,
			wantSubstr: "async-boom",
		},
		{
			name:       "pendingTopLevelPromiseFails",
			source:     "new Promise(() => {});\n",
			wantFail:   true,
			wantSubstr: "pending",
		},
		{
			name:   "handledRejectionPasses",
			source: "Promise.reject(new Error(\"handled\")).catch(() => {});\n",
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			err := RunScript(tc.name+".js", []byte(tc.source), nil)
			if !tc.wantFail {
				if err != nil {
					t.Fatalf("RunScript failed unexpectedly: %v", err)
				}
				return
			}
			if err == nil {
				t.Fatal("RunScript succeeded, want failure")
			}
			if !strings.Contains(err.Error(), tc.wantSubstr) {
				t.Fatalf("error = %v, want substring %q", err, tc.wantSubstr)
			}
		})
	}
}
