package registry

import (
	"context"
	"errors"
	"math"
	"net/url"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"mygotsx/runtime"
)

type testHostSession struct {
	id       string
	cleanups []func()
}

func (s *testHostSession) ID() string { return s.id }
func (s *testHostSession) OnCleanup(fn func()) {
	if fn != nil {
		s.cleanups = append(s.cleanups, fn)
	}
}
func (s *testHostSession) runCleanups() {
	for i := len(s.cleanups) - 1; i >= 0; i-- {
		s.cleanups[i]()
	}
}

type testAddress struct {
	City string  `json:"city"`
	Zip  *string `json:"zip,omitempty"`
}

type testProfile struct {
	Name    string             `json:"name"`
	Age     int                `json:"age,omitempty"`
	Tags    []string           `json:"tags"`
	Scores  map[string]float64 `json:"scores,omitempty"`
	Address *testAddress       `json:"address"`
	Ignored string             `json:"-"`
	hidden  string
}

type testNode struct {
	Name string    `json:"name"`
	Next *testNode `json:"next,omitempty"`
}

type testService struct {
	prefix  string
	calls   int
	closed  int
	onClose func()
}

func (s *testService) Add(a, b int) int { s.calls++; return a + b }
func (s *testService) Scale(v float64, factor float32) float64 {
	return v * float64(factor)
}
func (s *testService) Join(parts []string, sep string) string {
	return strings.Join(parts, sep)
}
func (s *testService) Counts(m map[string]int) int {
	total := 0
	for _, v := range m {
		total += v
	}
	return total
}
func (s *testService) EchoProfile(p testProfile) (testProfile, error) {
	if p.Name == "" {
		return testProfile{}, errors.New("name is required")
	}
	p.hidden = "stays-in-go"
	return p, nil
}
func (s *testService) Normalize(p testProfile) testProfile {
	if p.Tags == nil {
		p.Tags = []string{}
	}
	return p
}
func (s *testService) Stamp(t time.Time) string { return t.UTC().Format(time.RFC3339Nano) }
func (s *testService) Maybe(v *string) string {
	if v == nil {
		return "nil"
	}
	return *v
}
func (s *testService) Bool(v bool) bool      { return !v }
func (s *testService) Bytes(b []byte) []byte { return b }
func (s *testService) Node(n *testNode) *testNode {
	if n == nil {
		return nil
	}
	return &testNode{Name: strings.ToUpper(n.Name), Next: n.Next}
}
func (s *testService) Fail(msg string) error { return errors.New(msg) }
func (s *testService) OnlyError() error      { return nil }
func (s *testService) NoReturn()             { s.calls++ }
func (s *testService) Panic() string         { panic("boom") }
func (s *testService) Prefix() string        { return s.prefix }
func (s *testService) unexported() string    { return "secret" }
func (s *testService) Close() error {
	s.closed++
	if s.onClose != nil {
		s.onClose()
	}
	return nil
}

func newTestService(prefix string) *testService {
	return &testService{prefix: prefix}
}

func callHostFunc(t *testing.T, fn func([]any) (any, error), args ...any) (any, error) {
	t.Helper()
	return fn(args)
}

func TestServiceBindingRuntimeConversion(t *testing.T) {
	var created []*testService
	r := New()
	if err := r.RegisterService("host:demo", func(sess HostSession) any {
		svc := newTestService(sess.ID())
		created = append(created, svc)
		return svc
	}); err != nil {
		t.Fatal(err)
	}
	sess := &testHostSession{id: "sess-1"}
	mods, virtuals, err := r.BuildHostModules(sess)
	if err != nil {
		t.Fatalf("BuildHostModules: %v", err)
	}
	if _, ok := virtuals["host:demo"]; !ok {
		t.Fatalf("missing virtual module source for host:demo")
	}
	if len(mods) != 1 || len(mods[0].Host) == 0 {
		t.Fatalf("mods = %+v", mods)
	}
	host := mods[0].Host
	if _, ok := host["Close"]; ok {
		t.Fatalf("Close lifecycle hook must not be exported: %v", host)
	}
	if _, ok := host["unexported"]; ok {
		t.Fatalf("unexported method must not be exported: %v", host)
	}
	if _, ok := host["Dispose"]; ok {
		t.Fatalf("unexpected Dispose export")
	}

	// Primitive parameters/returns with JS-shaped Go values (int64/float64).
	out, err := callHostFunc(t, host["Add"], int64(20), int64(22))
	if err != nil || out != int64(42) {
		t.Fatalf("Add = %#v, %v", out, err)
	}
	out, err = callHostFunc(t, host["Scale"], float64(1.5), int64(4))
	if err != nil || out != float64(6) {
		t.Fatalf("Scale = %#v, %v", out, err)
	}
	out, err = callHostFunc(t, host["Join"], []any{"a", "b", "c"}, "-")
	if err != nil || out != "a-b-c" {
		t.Fatalf("Join = %#v, %v", out, err)
	}
	out, err = callHostFunc(t, host["Counts"], map[string]any{"a": int64(2), "b": int64(3)})
	if err != nil || out != int64(5) {
		t.Fatalf("Counts = %#v, %v", out, err)
	}
	out, err = callHostFunc(t, host["Bool"], true)
	if err != nil || out != false {
		t.Fatalf("Bool = %#v, %v", out, err)
	}
	out, err = callHostFunc(t, host["Maybe"], nil)
	if err != nil || out != "nil" {
		t.Fatalf("Maybe(nil) = %#v, %v", out, err)
	}
	out, err = callHostFunc(t, host["Maybe"], "ok")
	if err != nil || out != "ok" {
		t.Fatalf("Maybe(ok) = %#v, %v", out, err)
	}
	out, err = callHostFunc(t, host["Bytes"], []any{int64(1), int64(2), int64(3)})
	if err != nil {
		t.Fatalf("Bytes err = %v", err)
	}
	if b, ok := out.([]any); !ok || len(b) != 3 || b[0] != uint64(1) {
		t.Fatalf("Bytes = %#v", out)
	}

	// time.Time accepts an RFC3339 string (and a date/time value).
	ts := "2026-12-29T10:11:12.5Z"
	out, err = callHostFunc(t, host["Stamp"], ts)
	if err != nil || out != ts {
		t.Fatalf("Stamp string = %#v, %v", out, err)
	}
	parsed, _ := time.Parse(time.RFC3339Nano, ts)
	out, err = callHostFunc(t, host["Stamp"], parsed)
	if err != nil || out != ts {
		t.Fatalf("Stamp time.Time = %#v, %v", out, err)
	}

	// Struct with json tags, nested pointer struct, slices, maps and omission.
	zip := "10001"
	profile := map[string]any{
		"name": "Ada",
		"age":  int64(36),
		"tags": []any{"go", "tsx"},
		"scores": map[string]any{
			"math": 9.5,
		},
		"address": map[string]any{"city": "NYC", "zip": zip},
		"ignored": "should-be-unknown",
	}
	if _, err := callHostFunc(t, host["EchoProfile"], profile); err == nil || !strings.Contains(err.Error(), "unknown field") {
		t.Fatalf("EchoProfile with unknown field err = %v", err)
	}
	delete(profile, "ignored")
	out, err = callHostFunc(t, host["EchoProfile"], profile)
	if err != nil {
		t.Fatalf("EchoProfile err = %v", err)
	}
	got, _ := out.(map[string]any)
	if got["name"] != "Ada" || got["age"] != int64(36) {
		t.Fatalf("EchoProfile result = %#v", out)
	}
	if _, ok := got["Ignored"]; ok {
		t.Fatalf("json:\"-\" field leaked: %#v", got)
	}
	addr, _ := got["address"].(map[string]any)
	if addr["city"] != "NYC" || addr["zip"] != zip {
		t.Fatalf("address = %#v", addr)
	}
	tags, _ := got["tags"].([]any)
	if len(tags) != 2 || tags[1] != "tsx" {
		t.Fatalf("tags = %#v", tags)
	}
	scores, _ := got["scores"].(map[string]any)
	if scores["math"] != 9.5 {
		t.Fatalf("scores = %#v", scores)
	}

	// Missing required field, optional fields absent, null handling.
	if _, err := callHostFunc(t, host["EchoProfile"], map[string]any{
		"name":    "Ada",
		"tags":    []any{},
		"address": nil,
	}); err != nil {
		t.Fatalf("profile without optional fields err = %v", err)
	}
	_, err = callHostFunc(t, host["EchoProfile"], map[string]any{
		"name": "Ada",
		"tags": []any{},
	})
	if err == nil || !strings.Contains(err.Error(), "missing required field") || !strings.Contains(err.Error(), "address") {
		t.Fatalf("missing required field err = %v", err)
	}
	_, err = callHostFunc(t, host["EchoProfile"], map[string]any{
		"name":    nil,
		"tags":    []any{},
		"address": nil,
	})
	if err == nil || !strings.Contains(err.Error(), "null is not allowed") {
		t.Fatalf("null required field err = %v", err)
	}
	_, err = callHostFunc(t, host["EchoProfile"], map[string]any{
		"name":    "Ada",
		"age":     float64(1.5),
		"tags":    []any{},
		"address": nil,
	})
	if err == nil || !strings.Contains(err.Error(), "non-integer") {
		t.Fatalf("fractional int err = %v", err)
	}
	_, err = callHostFunc(t, host["EchoProfile"], map[string]any{
		"name":    "Ada",
		"age":     float64(9007199254740992),
		"tags":    []any{},
		"address": nil,
	})
	if err == nil || !strings.Contains(err.Error(), "safe integer") {
		t.Fatalf("unsafe int err = %v", err)
	}

	// Return error propagation includes service/method context.
	_, err = callHostFunc(t, host["EchoProfile"], map[string]any{
		"name":    "",
		"tags":    []any{},
		"address": nil,
		"age":     int64(0),
	})
	if err == nil || !strings.Contains(err.Error(), "name is required") || !strings.Contains(err.Error(), `method "EchoProfile"`) {
		t.Fatalf("method error err = %v", err)
	}
	_, err = callHostFunc(t, host["Fail"], "bad")
	if err == nil || !strings.Contains(err.Error(), "bad") || !strings.Contains(err.Error(), `service "host:demo"`) {
		t.Fatalf("Fail err = %v", err)
	}
	if out, err := callHostFunc(t, host["Fail"], "bad"); out != nil || err == nil {
		t.Fatalf("Fail returned %#v, %v", out, err)
	}
	if out, err := callHostFunc(t, host["OnlyError"]); out != nil || err != nil {
		t.Fatalf("OnlyError = %#v, %v", out, err)
	}
	if out, err := callHostFunc(t, host["NoReturn"]); out != nil || err != nil {
		t.Fatalf("NoReturn = %#v, %v", out, err)
	}

	// Argument count/type validation never panics.
	if _, err := callHostFunc(t, host["Add"], int64(1)); err == nil || !strings.Contains(err.Error(), "expected 2 argument(s), got 1") {
		t.Fatalf("arity err = %v", err)
	}
	if _, err := callHostFunc(t, host["Add"], int64(1), int64(2), int64(3)); err == nil || !strings.Contains(err.Error(), "got 3") {
		t.Fatalf("extra arg err = %v", err)
	}
	if _, err := callHostFunc(t, host["Add"], "1", int64(2)); err == nil || !strings.Contains(err.Error(), "expected integer") {
		t.Fatalf("type err = %v", err)
	}
	if _, err := callHostFunc(t, host["Add"], nil, int64(2)); err == nil || !strings.Contains(err.Error(), "expected integer") {
		t.Fatalf("null arg err = %v", err)
	}
	out, err = callHostFunc(t, host["Add"], int64(200), int64(200))
	if err != nil || out != int64(400) {
		t.Fatalf("Add 400 = %#v, %v", out, err)
	}
	// int8 range check through a dedicated method below via signed target?
	// Add uses int (64-bit on most platforms), so use the dedicated validation tests.

	// Panic is recovered and converted to an error.
	_, err = callHostFunc(t, host["Panic"])
	if err == nil || !strings.Contains(err.Error(), "panicked") || !strings.Contains(err.Error(), "boom") {
		t.Fatalf("panic err = %v", err)
	}

	// Recursive struct pointer round trip and nil pointer result.
	out, err = callHostFunc(t, host["Node"], map[string]any{
		"name": "root",
		"next": map[string]any{"name": "leaf"},
	})
	if err != nil {
		t.Fatalf("Node err = %v", err)
	}
	node, _ := out.(map[string]any)
	if node["name"] != "ROOT" {
		t.Fatalf("Node = %#v", node)
	}
	next, _ := node["next"].(map[string]any)
	if next["name"] != "leaf" {
		t.Fatalf("Node next = %#v", next)
	}
	if _, hasNext := next["next"]; hasNext {
		t.Fatalf("nil omitempty next should be omitted: %#v", next)
	}
	out, err = callHostFunc(t, host["Node"], nil)
	if err != nil || out != nil {
		t.Fatalf("Node(nil) = %#v, %v", out, err)
	}

	// Nil slice/map fields normalize to [] / {} for JS, matching the .d.ts.
	out, err = callHostFunc(t, host["Normalize"], map[string]any{
		"name":    "Ada",
		"tags":    nil,
		"address": nil,
	})
	if err != nil {
		t.Fatalf("Normalize err = %v", err)
	}
	norm, _ := out.(map[string]any)
	if arr, ok := norm["tags"].([]any); !ok || len(arr) != 0 {
		t.Fatalf("nil tags = %#v, want empty array", norm["tags"])
	}

	// Instance isolation + cleanup: factory is called per Session.
	sess2 := &testHostSession{id: "sess-2"}
	if _, _, err := r.BuildHostModules(sess2); err != nil {
		t.Fatalf("second BuildHostModules: %v", err)
	}
	if len(created) != 2 || created[0].prefix != "sess-1" || created[1].prefix != "sess-2" {
		t.Fatalf("service instances not recreated per session: %#v", created)
	}
	if created[0] == created[1] {
		t.Fatal("sessions share one service instance")
	}
	if created[0].closed != 0 || created[1].closed != 0 {
		t.Fatalf("services closed before cleanup: %d/%d", created[0].closed, created[1].closed)
	}
	sess.runCleanups()
	if created[0].closed != 1 || created[1].closed != 0 {
		t.Fatalf("sess1 cleanup affected wrong instance: %d/%d", created[0].closed, created[1].closed)
	}
	// The module function table belongs to its own session's instance.
	_, err = callHostFunc(t, host["Prefix"])
	if err != nil || created[0].prefix != "sess-1" {
		t.Fatalf("first session prefix = %#v, %v", out, err)
	}
	sess2.runCleanups()
	if created[1].closed != 1 {
		t.Fatalf("sess2 cleanup close count = %d, want 1", created[1].closed)
	}
}

type disposeServiceImpl struct{ onDispose func() }

func (s *disposeServiceImpl) Ping() string { return "pong" }
func (s *disposeServiceImpl) Dispose() error {
	s.onDispose()
	return nil
}

type disposeValueService struct{ onDispose func() }

func (s *disposeValueService) Ping() string { return "pong" }
func (s *disposeValueService) Dispose()     { s.onDispose() }

func TestServiceLifecycleDisposeOnly(t *testing.T) {
	closed := 0
	sess := &testHostSession{id: "s"}
	r := New()
	if err := r.RegisterService("host:dispose", func(HostSession) any {
		return &disposeServiceImpl{onDispose: func() { closed++ }}
	}); err != nil {
		t.Fatal(err)
	}
	if err := r.RegisterService("host:dispose2", func(HostSession) any {
		return &disposeValueService{onDispose: func() { closed += 10 }}
	}); err != nil {
		t.Fatal(err)
	}
	if _, _, err := r.BuildHostModules(sess); err != nil {
		t.Fatal(err)
	}
	sess.runCleanups()
	if closed != 11 {
		t.Fatalf("dispose cleanups = %d, want 11", closed)
	}
}

func TestServiceUnsupportedSignatures(t *testing.T) {
	cases := []struct {
		name    string
		service any
		want    []string
	}{
		{"nil", nil, []string{`service "host:bad"`, "nil"}},
		{"non-struct", 42, []string{`service "host:bad"`, "want a struct"}},
		{"nil-pointer", (*testBadVariadic)(nil), []string{`service "host:bad"`, "nil"}},
		{"no-methods", &testNoMethods{}, []string{`service "host:bad"`, "no exported bindable methods"}},
		{"variadic", &testBadVariadic{}, []string{`method "Sum"`, "variadic"}},
		{"multi-return", &badMultiReturn{}, []string{`method "Two"`, "unsupported return shape"}},
		{"bad-second-return", &badSecondReturn{}, []string{`method "SecondNotError"`, "trailing error"}},
		{"multiple-errors", &badDoubleError{}, []string{`method "DoubleError"`, "multiple error"}},
		{"chan-param", &badChanParam{}, []string{`method "WithChan"`, "parameter 1", "channel"}},
		{"interface-param", &badAnyParam{}, []string{`method "WithAny"`, "parameter 1", "interface"}},
		{"func-param", &badFuncParam{}, []string{`method "WithFunc"`, "parameter 1", "function"}},
		{"array-param", &badArrayParam{}, []string{`method "WithArray"`, "parameter 1", "array"}},
		{"map-key", &badMapKey{}, []string{`method "WithIntMap"`, "parameter 1", "map key"}},
		{"pointer-pointer", &badPtrPtr{}, []string{`method "WithPtrPtr"`, "pointer-to-pointer"}},
		{"chan-return", &badChanReturn{}, []string{`method "ReturnChan"`, "return value", "channel"}},
		{"bad-struct-field", &badStructParam{}, []string{`method "WithStruct"`, "parameter 1.bad", "channel"}},
		{"embedded", &badEmbeddedParam{}, []string{`method "WithEmbedded"`, "embedded field"}},
		{"unexported-embedded", &badUnexportedEmbeddedParam{}, []string{`method "WithEmbedded"`, "parameter 1", "embedded field", `"unexportedEmbedBase"`}},
		{"bad-json-option", &badTagOptionParam{}, []string{`method "WithTagOption"`, `json tag option "string"`}},
		{"anonymous-struct", &badAnonParam{}, []string{`method "WithAnon"`, "parameter 1", "anonymous struct"}},
		{"external-struct", &badExternalURLParam{}, []string{`method "WithURL"`, "parameter 1", "unsupported external type", "net/url.URL"}},
		{"external-basic", &badExternalDurationParam{}, []string{`method "WithDuration"`, "parameter 1", "unsupported external type", "time.Duration"}},
		{"generic-dto", &badGenericParam{}, []string{`method "WithGeneric"`, "parameter 1", "generic type"}},
		{"non-ascii-method", &badUnicodeMethod{}, []string{`service "host:bad"`, `"Café"`, "valid JS identifier"}},
	}
	// Additional invalid services must be constructed as separate values.
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			r := New()
			if err := r.RegisterService("host:bad", func(HostSession) any { return tc.service }); err != nil {
				t.Fatalf("RegisterService: %v", err)
			}
			_, _, err := r.BuildHostModules(&testHostSession{id: "s"})
			if err == nil {
				t.Fatalf("expected error")
			}
			for _, want := range tc.want {
				if !strings.Contains(err.Error(), want) {
					t.Fatalf("error = %q, want substring %q", err.Error(), want)
				}
			}
		})
	}
}

type testNoMethods struct{}

type testBadVariadic struct{}

func (s *testBadVariadic) Sum(nums ...int) int { return 0 }

type badMultiReturn struct{}

func (s *badMultiReturn) Two() (int, string) { return 0, "" }

type badSecondReturn struct{}

func (s *badSecondReturn) SecondNotError() (string, bool) { return "", false }

type badDoubleError struct{}

func (s *badDoubleError) DoubleError() (error, error) { return nil, nil }

type badStruct struct {
	Bad chan int `json:"bad"`
}

type EmbeddedBase struct {
	Name string `json:"name"`
}

type embeddedStruct struct {
	EmbeddedBase
	Age int `json:"age"`
}

type tagOptionStruct struct {
	Count int `json:"count,string"`
}

type badChanParam struct{}

func (s *badChanParam) WithChan(c chan int) {}

type badAnyParam struct{}

func (s *badAnyParam) WithAny(v any) {}

type badFuncParam struct{}

func (s *badFuncParam) WithFunc(f func()) {}

type badArrayParam struct{}

func (s *badArrayParam) WithArray(a [2]int) {}

type badMapKey struct{}

func (s *badMapKey) WithIntMap(m map[int]string) {}

type badPtrPtr struct{}

func (s *badPtrPtr) WithPtrPtr(p **int) {}

type badChanReturn struct{}

func (s *badChanReturn) ReturnChan() chan int { return nil }

type badStructParam struct{}

func (s *badStructParam) WithStruct(v badStruct) {}

type badEmbeddedParam struct{}

func (s *badEmbeddedParam) WithEmbedded(v embeddedStruct) {}

type badTagOptionParam struct{}

func (s *badTagOptionParam) WithTagOption(v tagOptionStruct) {}

type unexportedEmbedBase struct {
	Name string `json:"name"`
}

type badUnexportedEmbeddedDTO struct {
	unexportedEmbedBase
	Age int `json:"age"`
}

type badUnexportedEmbeddedParam struct{}

func (s *badUnexportedEmbeddedParam) WithEmbedded(v badUnexportedEmbeddedDTO) {}

type badAnonParam struct{}

func (s *badAnonParam) WithAnon(v struct {
	X int `json:"x"`
}) {
}

type badExternalURLParam struct{}

func (s *badExternalURLParam) WithURL(v url.URL) {}

type badExternalDurationParam struct{}

func (s *badExternalDurationParam) WithDuration(v time.Duration) {}

type genericDTO[T any] struct {
	Value T `json:"value"`
}

type badGenericParam struct{}

func (s *badGenericParam) WithGeneric(v genericDTO[int]) {}

type badUnicodeMethod struct{}

func (s *badUnicodeMethod) Café() string { return "" }

func TestServiceDuplicateJSONFieldRejected(t *testing.T) {
	// Build the struct type dynamically so `go vet`'s structtag analyzer does
	// not reject this intentional duplicate-tag fixture at compile time.
	typ := reflect.StructOf([]reflect.StructField{
		{Name: "A", Type: reflect.TypeOf(""), Tag: `json:"same"`},
		{Name: "B", Type: reflect.TypeOf(0), Tag: `json:"same"`},
	})
	b := newServiceBuilder("host:bad", "")
	err := b.validateStruct(typ, "parameter 1")
	if err == nil || !strings.Contains(err.Error(), "duplicate json field name") {
		t.Fatalf("duplicate json field err = %v", err)
	}
}

func TestServiceRegistrationConflictsAndFactoryPanic(t *testing.T) {
	r := New()
	if err := r.RegisterService("host:x", func(HostSession) any { return &testService{} }); err != nil {
		t.Fatal(err)
	}
	if err := r.RegisterService("host:x", func(HostSession) any { return &testService{} }); err == nil || !strings.Contains(err.Error(), "already registered") {
		t.Fatalf("duplicate service err = %v", err)
	}
	if err := r.RegisterModule("host:x", func(HostSession) (map[string]runtime.HostFunc, error) { return nil, nil }); err == nil || !strings.Contains(err.Error(), "conflicts") {
		t.Fatalf("service/module conflict err = %v", err)
	}
	if err := r.RegisterModule("host:y", func(HostSession) (map[string]runtime.HostFunc, error) { return nil, nil }); err != nil {
		t.Fatal(err)
	}
	if err := r.RegisterService("host:y", func(HostSession) any { return &testService{} }); err == nil || !strings.Contains(err.Error(), "conflicts") {
		t.Fatalf("module/service conflict err = %v", err)
	}
	if err := r.RegisterService("", func(HostSession) any { return &testService{} }); err == nil {
		t.Fatal("empty specifier accepted")
	}
	if err := r.RegisterService("host:nil", nil); err == nil {
		t.Fatal("nil factory accepted")
	}

	// Factory panic is converted into a structured error, not a crash.
	r2 := New()
	if err := r2.RegisterService("host:panic", func(HostSession) any { panic("factory-boom") }); err != nil {
		t.Fatal(err)
	}
	_, _, err := r2.BuildHostModules(&testHostSession{id: "s"})
	if err == nil || !strings.Contains(err.Error(), "factory panicked") || !strings.Contains(err.Error(), "factory-boom") {
		t.Fatalf("factory panic err = %v", err)
	}
}

type valueHelloService struct{}

func (valueHelloService) Hello(name string) string { return "hi " + name }

type valueWithPointerMethod struct{}

func (*valueWithPointerMethod) Hello() string { return "hi" }

func TestServiceValueAndPointerMethodSets(t *testing.T) {
	r := New()
	if err := r.RegisterService("host:value", func(HostSession) any { return valueHelloService{} }); err != nil {
		t.Fatal(err)
	}
	sess := &testHostSession{id: "v"}
	mods, _, err := r.BuildHostModules(sess)
	if err != nil {
		t.Fatalf("value service with value method rejected: %v", err)
	}
	out, err := mods[0].Host["Hello"]([]any{"Ada"})
	if err != nil || out != "hi Ada" {
		t.Fatalf("value service Hello = %#v, %v", out, err)
	}

	r2 := New()
	if err := r2.RegisterService("host:badvalue", func(HostSession) any { return valueWithPointerMethod{} }); err != nil {
		t.Fatal(err)
	}
	_, _, err = r2.BuildHostModules(&testHostSession{id: "v"})
	if err == nil || !strings.Contains(err.Error(), "pointer-receiver method") || !strings.Contains(err.Error(), "Hello") {
		t.Fatalf("value service with pointer method err = %v", err)
	}
}

func TestServiceNumericValidationRanges(t *testing.T) {
	svc := &numberService{}
	sess := &testHostSession{id: "s"}
	r := New()
	if err := r.RegisterService("host:nums", func(HostSession) any { return svc }); err != nil {
		t.Fatal(err)
	}
	mods, _, err := r.BuildHostModules(sess)
	if err != nil {
		t.Fatal(err)
	}
	host := mods[0].Host
	cases := []struct {
		name string
		args []any
		ok   bool
		want string
	}{
		{"int8 ok", []any{int64(127)}, true, ""},
		{"int8 high", []any{int64(128)}, false, "out of range"},
		{"int8 low", []any{int64(-129)}, false, "out of range"},
		{"uint8 ok", []any{int64(255)}, true, ""},
		{"uint8 negative", []any{int64(-1)}, false, "unsigned"},
		{"uint8 high", []any{int64(256)}, false, "out of range"},
		{"float32 overflow", []any{float64(1e40)}, false, "float32"},
		{"float NaN", []any{math.NaN()}, false, "non-finite"},
		{"float Inf", []any{math.Inf(1)}, false, "non-finite"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			method := host["In8"]
			if strings.HasPrefix(tc.name, "uint8") {
				method = host["U8"]
			}
			if strings.HasPrefix(tc.name, "float") {
				method = host["F32"]
			}
			_, err := method(tc.args)
			if tc.ok && err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if !tc.ok {
				if err == nil || !strings.Contains(err.Error(), tc.want) {
					t.Fatalf("err = %v, want %q", err, tc.want)
				}
			}
		})
	}
	// Safe-integer boundary for int64 params.
	if _, err := host["I64"]([]any{int64(maxSafeInteger)}); err != nil {
		t.Fatalf("max safe int err = %v", err)
	}
	if _, err := host["I64"]([]any{float64(maxSafeInteger + 1)}); err == nil || !strings.Contains(err.Error(), "safe integer") {
		t.Fatalf("unsafe float int err = %v", err)
	}
	if _, err := host["I64"]([]any{float64(1.5)}); err == nil || !strings.Contains(err.Error(), "non-integer") {
		t.Fatalf("non-integer err = %v", err)
	}
}

type numberService struct{}

func (s *numberService) In8(v int8) int8       { return v }
func (s *numberService) U8(v uint8) uint8      { return v }
func (s *numberService) F32(v float32) float32 { return v }
func (s *numberService) I64(v int64) int64     { return v }

type optionalText *string

type namedPointerDTO struct {
	Maybe optionalText `json:"maybe,omitempty"`
}

type namedPointerService struct{}

func (s *namedPointerService) Echo(v optionalText) optionalText {
	if v == nil {
		return nil
	}
	suffix := *v + "!"
	return optionalText(&suffix)
}

func (s *namedPointerService) EchoDTO(v namedPointerDTO) namedPointerDTO {
	return v
}

func TestServiceNestingDepthLimit(t *testing.T) {
	r := New()
	if err := r.RegisterService("host:depth", func(HostSession) any { return &testService{} }); err != nil {
		t.Fatal(err)
	}
	mods, _, err := r.BuildHostModules(&testHostSession{id: "s"})
	if err != nil {
		t.Fatal(err)
	}
	var nested any = map[string]any{"name": "leaf"}
	for i := 0; i < maxServiceDepth+5; i++ {
		nested = map[string]any{"name": "n", "next": nested}
	}
	_, err = mods[0].Host["Node"]([]any{nested})
	if err == nil || !strings.Contains(err.Error(), "nesting exceeds") {
		t.Fatalf("deep input err = %v, want nesting limit error", err)
	}
	// A shallow value still works after rejecting the deep one.
	if out, err := mods[0].Host["Node"]([]any{map[string]any{"name": "root"}}); err != nil {
		t.Fatalf("shallow Node after deep rejection: %v", err)
	} else if node, ok := out.(map[string]any); !ok || node["name"] != "ROOT" {
		t.Fatalf("shallow Node = %#v", out)
	}
}

func TestServiceNamedPointerTypes(t *testing.T) {
	r := New()
	if err := r.RegisterService("host:namedptr", func(HostSession) any { return &namedPointerService{} }); err != nil {
		t.Fatal(err)
	}
	mods, _, err := r.BuildHostModules(&testHostSession{id: "s"})
	if err != nil {
		t.Fatalf("BuildHostModules with named pointer types: %v", err)
	}
	host := mods[0].Host
	if out, err := host["Echo"]([]any{nil}); err != nil || out != nil {
		t.Fatalf("Echo(nil) = %#v, %v", out, err)
	}
	if out, err := host["Echo"]([]any{"hi"}); err != nil || out != "hi!" {
		t.Fatalf("Echo(hi) = %#v, %v", out, err)
	}
	if out, err := host["EchoDTO"]([]any{map[string]any{}}); err != nil {
		t.Fatalf("EchoDTO(empty) err = %v", err)
	} else if dto, ok := out.(map[string]any); !ok || len(dto) != 0 {
		t.Fatalf("EchoDTO(empty) = %#v", out)
	}
	if out, err := host["EchoDTO"]([]any{map[string]any{"maybe": "yes"}}); err != nil {
		t.Fatalf("EchoDTO(maybe) err = %v", err)
	} else if dto, ok := out.(map[string]any); !ok || dto["maybe"] != "yes" {
		t.Fatalf("EchoDTO(maybe) = %#v", out)
	}
}

func TestServiceConcurrentCallsWithLockedHost(t *testing.T) {
	svc := &lockedService{}
	r := New()
	if err := r.RegisterService("host:locked", func(HostSession) any { return svc }); err != nil {
		t.Fatal(err)
	}
	mods, _, err := r.BuildHostModules(&testHostSession{id: "s"})
	if err != nil {
		t.Fatal(err)
	}
	fn := mods[0].Host["Put"]
	var wg sync.WaitGroup
	errCh := make(chan error, 32)
	for i := 0; i < 32; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			for j := 0; j < 100; j++ {
				if _, err := fn([]any{int64(i), int64(j)}); err != nil {
					errCh <- err
					return
				}
			}
		}(i)
	}
	wg.Wait()
	close(errCh)
	for err := range errCh {
		t.Fatalf("concurrent call failed: %v", err)
	}
	if _, err := fn([]any{int64(1), int64(2), int64(3)}); err == nil {
		t.Fatal("unexpected success with wrong arity after concurrent calls")
	}
}

func TestServiceSpecifierEscapedInVirtualModule(t *testing.T) {
	spec := "host:quo'te\n// injected"
	r := New()
	if err := r.RegisterService(spec, func(HostSession) any { return &testService{} }); err != nil {
		t.Fatal(err)
	}
	_, virtuals, err := r.BuildHostModules(&testHostSession{id: "s"})
	if err != nil {
		t.Fatalf("BuildHostModules: %v", err)
	}
	src := string(virtuals[spec])
	if strings.Contains(src, "host:quo'te\n// injected is not installed") {
		t.Fatalf("specifier broke the generated JS string literal:\n%s", src)
	}
	if !strings.Contains(src, `host:quo'te\n// injected is not installed`) {
		t.Fatalf("generated JS source did not escape the specifier:\n%s", src)
	}
}

type lockedService struct {
	mu     sync.Mutex
	counts map[int]int
}

func (s *lockedService) Put(k, v int) int {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.counts == nil {
		s.counts = make(map[int]int)
	}
	s.counts[k] += v
	return s.counts[k]
}

type asyncTestService struct{}

func (s *asyncTestService) SyncAdd(a, b int) int { return a + b }

func (s *asyncTestService) EchoContext(c context.Context, value string) (string, error) {
	if value == "fail" {
		return "", errors.New("async denied")
	}
	return "echo:" + value, nil
}

func (s *asyncTestService) NoReturn(ctx context.Context) { _ = ctx }

func (s *asyncTestService) ErrorOnly(ctx context.Context) error { return nil }

func (s *asyncTestService) PanicAsync(ctx context.Context) string { panic("async-boom") }

type contextAlias = context.Context

func (s *asyncTestService) AliasContext(c contextAlias, value int) (int, error) {
	return value + 1, nil
}

func (s *asyncTestService) NonContextNamedCtx(ctx string) string { return "sync:" + ctx }

func TestServiceAsyncContextBinding(t *testing.T) {
	r := New()
	if err := r.RegisterService("host:async", func(HostSession) any { return &asyncTestService{} }); err != nil {
		t.Fatal(err)
	}
	sess := &testHostSession{id: "async-sess"}
	mods, virtuals, err := r.BuildHostModules(sess)
	if err != nil {
		t.Fatalf("BuildHostModules: %v", err)
	}
	if len(mods) != 1 {
		t.Fatalf("mods = %d, want 1", len(mods))
	}
	host := mods[0].Host
	async := mods[0].AsyncHost
	if _, ok := host["SyncAdd"]; !ok {
		t.Fatal("sync method not bound as HostFunc")
	}
	if _, ok := async["SyncAdd"]; ok {
		t.Fatal("sync method unexpectedly bound as AsyncHostFunc")
	}
	if _, ok := host["NonContextNamedCtx"]; !ok {
		t.Fatal("non-context param named ctx must remain synchronous")
	}
	if _, ok := async["NonContextNamedCtx"]; ok {
		t.Fatal("non-context param named ctx must not be async")
	}
	for _, name := range []string{"EchoContext", "NoReturn", "ErrorOnly", "PanicAsync", "AliasContext"} {
		if _, ok := async[name]; !ok {
			t.Fatalf("method %s not bound as AsyncHostFunc", name)
		}
		if _, ok := host[name]; ok {
			t.Fatalf("async method %s also bound as sync HostFunc", name)
		}
	}
	if src := string(virtuals["host:async"]); !strings.Contains(src, "export function EchoContext(...args)") {
		t.Fatalf("virtual module missing async export:\n%s", src)
	}

	ctx := context.Background()
	out, err := async["EchoContext"](ctx, []any{"Ada"})
	if err != nil || out != "echo:Ada" {
		t.Fatalf("EchoContext = %#v, %v", out, err)
	}
	if _, err := async["EchoContext"](ctx, []any{"fail"}); err == nil || !strings.Contains(err.Error(), `service "host:async": method "EchoContext": async denied`) {
		t.Fatalf("EchoContext error = %v", err)
	}
	if out, err := async["NoReturn"](ctx, nil); err != nil || out != nil {
		t.Fatalf("NoReturn = %#v, %v", out, err)
	}
	if out, err := async["ErrorOnly"](ctx, nil); err != nil || out != nil {
		t.Fatalf("ErrorOnly = %#v, %v", out, err)
	}
	out, err = async["AliasContext"](ctx, []any{int64(41)})
	if err != nil || out != int64(42) {
		t.Fatalf("AliasContext = %#v, %v", out, err)
	}
	if _, err := async["EchoContext"](ctx, []any{int64(1)}); err == nil || !strings.Contains(err.Error(), `method "EchoContext": argument 1: expected string`) {
		t.Fatalf("argument validation error = %v", err)
	}
	if _, err := async["EchoContext"](ctx, nil); err == nil || !strings.Contains(err.Error(), "expected 1 argument(s), got 0") {
		t.Fatalf("argument count error = %v", err)
	}
	if _, err := async["PanicAsync"](ctx, nil); err == nil || !strings.Contains(err.Error(), `service "host:async": method "PanicAsync": panicked: async-boom`) {
		t.Fatalf("PanicAsync error = %v", err)
	}
}

func TestServiceAsyncContextCancellationPropagates(t *testing.T) {
	r := New()
	if err := r.RegisterService("host:wait", func(HostSession) any { return &slowAsyncService{} }); err != nil {
		t.Fatal(err)
	}
	mods, _, err := r.BuildHostModules(&testHostSession{id: "wait"})
	if err != nil {
		t.Fatal(err)
	}
	fn := mods[0].AsyncHost["Wait"]
	ctx, cancel := context.WithCancel(context.Background())
	errCh := make(chan error, 1)
	go func() {
		_, err := fn(ctx, nil)
		errCh <- err
	}()
	time.Sleep(20 * time.Millisecond)
	cancel()
	select {
	case err := <-errCh:
		if err == nil || !strings.Contains(err.Error(), `method "Wait": context canceled`) {
			t.Fatalf("canceled Wait error = %v", err)
		}
	case <-time.After(time.Second):
		t.Fatal("Wait did not observe context cancellation")
	}
}

type slowAsyncService struct{}

func (s *slowAsyncService) Wait(ctx context.Context) (string, error) {
	<-ctx.Done()
	return "", ctx.Err()
}

type badContextPositionService struct{}

func (s *badContextPositionService) Bad(name string, ctx context.Context) string { return name }

type badContextReturnService struct{}

func (s *badContextReturnService) Bad() context.Context { return context.Background() }

func TestServiceContextValidationErrors(t *testing.T) {
	r := New()
	if err := r.RegisterService("host:badctx", func(HostSession) any { return &badContextPositionService{} }); err != nil {
		t.Fatal(err)
	}
	_, _, err := r.BuildHostModules(&testHostSession{id: "s"})
	if err == nil || !strings.Contains(err.Error(), `service "host:badctx"`) ||
		!strings.Contains(err.Error(), `method "Bad"`) ||
		!strings.Contains(err.Error(), "context.Context") ||
		!strings.Contains(err.Error(), "first parameter") {
		t.Fatalf("non-leading context error = %v", err)
	}

	r2 := New()
	if err := r2.RegisterService("host:badret", func(HostSession) any { return &badContextReturnService{} }); err != nil {
		t.Fatal(err)
	}
	_, _, err = r2.BuildHostModules(&testHostSession{id: "s"})
	if err == nil || !strings.Contains(err.Error(), "context.Context") || !strings.Contains(err.Error(), "return value") {
		t.Fatalf("context return error = %v", err)
	}
}
