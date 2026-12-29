package registry

import (
	"context"
	"fmt"
	"math"
	"reflect"
	"sort"
	"strings"
	"time"

	"mygotsx/runtime"
)

// ServiceFactory builds one per-Session service instance for
// Engine.RegisterService. The returned value must be a struct or pointer to a
// struct; its exported methods (except the lifecycle hooks Close()/Dispose() of
// the exact cleanup shapes) become JS exports of the virtual module bound to
// the registered specifier.
type ServiceFactory func(sess HostSession) any

const (
	// maxSafeInteger is the largest integer exactly representable in a
	// JavaScript number (2^53-1). Integer arguments outside this range are
	// rejected instead of being silently rounded.
	maxSafeInteger = 1<<53 - 1
	// maxServiceDepth bounds recursive argument/return traversal so malicious
	// or accidental deep data cannot exhaust the Go stack.
	maxServiceDepth = 64
)

var (
	errorType   = reflect.TypeOf((*error)(nil)).Elem()
	timeType    = reflect.TypeOf(time.Time{})
	contextType = reflect.TypeOf((*context.Context)(nil)).Elem()
)

type jsonFieldMeta struct {
	name      string
	index     int
	typ       reflect.Type
	omitempty bool
	required  bool
	nullable  bool
}

type structMeta struct {
	fields []jsonFieldMeta
	byName map[string]int
}

type serviceBuilder struct {
	specifier  string
	servicePkg string
	meta       map[reflect.Type]*structMeta
	visiting   map[reflect.Type]bool
}

func newServiceBuilder(specifier, servicePkg string) *serviceBuilder {
	return &serviceBuilder{
		specifier:  specifier,
		servicePkg: servicePkg,
		meta:       make(map[reflect.Type]*structMeta),
		visiting:   make(map[reflect.Type]bool),
	}
}

// isLifecycleMethod reports whether name/mt is one of the lifecycle hooks
// excluded from JS bindings and driven by the Session cleanup instead:
// Close()/Close() error/Dispose()/Dispose() error.
func isLifecycleMethod(name string, mt reflect.Type) bool {
	if name != "Close" && name != "Dispose" {
		return false
	}
	if mt.NumIn() != 0 {
		return false
	}
	switch mt.NumOut() {
	case 0:
		return true
	case 1:
		return mt.Out(0) == errorType
	default:
		return false
	}
}

// serviceCleanup returns the lifecycle cleanup for service, preferring Close
// over Dispose, or nil when the service implements neither.
func serviceCleanup(service any) func() {
	switch s := service.(type) {
	case interface{ Close() error }:
		return func() { _ = s.Close() }
	case interface{ Close() }:
		return func() { s.Close() }
	case interface{ Dispose() error }:
		return func() { _ = s.Dispose() }
	case interface{ Dispose() }:
		return func() { s.Dispose() }
	default:
		return nil
	}
}

func runServiceCleanup(service any) {
	fn := serviceCleanup(service)
	if fn == nil {
		return
	}
	defer func() { _ = recover() }()
	fn()
}

func hasServiceLifecycle(service any) bool {
	return serviceCleanup(service) != nil
}

// buildServiceExports reflects service and returns the per-Session host
// functions for specifier. sess is used only to register the service's
// Close/Dispose lifecycle cleanup; it may be nil in direct tests. Errors
// include the specifier, method and offending type/reason.
func buildServiceExports(specifier string, sess HostSession, service any) (map[string]runtime.HostFunc, map[string]runtime.AsyncHostFunc, error) {
	rv, err := validateServiceValue(service)
	if err != nil {
		return nil, nil, fmt.Errorf("service %q: %w", specifier, err)
	}
	if rv.Kind() == reflect.Struct {
		// Binding always models the pointer method set (matching the
		// generator); reject a value service that would silently lose
		// pointer-receiver methods or lifecycle hooks.
		if err := rejectValueWithPointerMethods(rv.Type()); err != nil {
			runServiceCleanup(service)
			return nil, nil, fmt.Errorf("service %q: %w", specifier, err)
		}
	}
	servicePkg := ""
	serviceType := rv.Type()
	if serviceType.Kind() == reflect.Ptr {
		serviceType = serviceType.Elem()
	}
	if serviceType.Name() != "" {
		servicePkg = serviceType.PkgPath()
	}
	b := newServiceBuilder(specifier, servicePkg)
	exports := make(map[string]runtime.HostFunc)
	asyncExports := make(map[string]runtime.AsyncHostFunc)
	typ := rv.Type()
	for i := 0; i < typ.NumMethod(); i++ {
		m := typ.Method(i)
		method := rv.Method(i)
		mt := method.Type() // bound method type: params and results exclude the receiver
		if isLifecycleMethod(m.Name, mt) {
			continue
		}
		fn, asyncFn, err := b.bindMethod(m.Name, method, mt)
		if err != nil {
			runServiceCleanup(service)
			return nil, nil, fmt.Errorf("service %q: %w", specifier, err)
		}
		if asyncFn != nil {
			asyncExports[m.Name] = asyncFn
		} else {
			exports[m.Name] = fn
		}
	}
	if len(exports)+len(asyncExports) == 0 {
		runServiceCleanup(service)
		return nil, nil, fmt.Errorf("service %q: no exported bindable methods", specifier)
	}
	if sess != nil && hasServiceLifecycle(service) {
		sess.OnCleanup(func() { runServiceCleanup(service) })
	}
	return exports, asyncExports, nil
}

func validateServiceValue(service any) (reflect.Value, error) {
	if service == nil {
		return reflect.Value{}, fmt.Errorf("factory returned nil; want a struct or pointer to a struct")
	}
	rv := reflect.ValueOf(service)
	if rv.Kind() == reflect.Ptr {
		if rv.IsNil() {
			return reflect.Value{}, fmt.Errorf("factory returned nil %s; want a non-nil pointer to a struct", rv.Type())
		}
		if rv.Elem().Kind() != reflect.Struct {
			return reflect.Value{}, fmt.Errorf("factory returned %s; want a struct or pointer to a struct", rv.Type())
		}
		return rv, nil
	}
	if rv.Kind() != reflect.Struct {
		return reflect.Value{}, fmt.Errorf("factory returned %s; want a struct or pointer to a struct", rv.Type())
	}
	return rv, nil
}

func rejectValueWithPointerMethods(structType reflect.Type) error {
	ptrType := reflect.PointerTo(structType)
	for i := 0; i < ptrType.NumMethod(); i++ {
		name := ptrType.Method(i).Name
		if _, ok := structType.MethodByName(name); ok {
			continue
		}
		return fmt.Errorf("factory returned value %s but *%s has pointer-receiver method %q; return *%s so all methods and lifecycle hooks are bound", structType, structType, name, structType)
	}
	return nil
}

func (b *serviceBuilder) bindMethod(name string, method reflect.Value, mt reflect.Type) (runtime.HostFunc, runtime.AsyncHostFunc, error) {
	if mt.IsVariadic() {
		return nil, nil, fmt.Errorf("method %q: variadic parameters are not supported", name)
	}
	async := mt.NumIn() > 0 && mt.In(0) == contextType
	start := 0
	if async {
		start = 1
	}
	params := make([]reflect.Type, mt.NumIn()-start)
	for i := range params {
		t := mt.In(start + i)
		if t == contextType {
			return nil, nil, fmt.Errorf("method %q: parameter %d: context.Context is only supported as the first parameter of a method", name, i+1)
		}
		if err := b.validateType(t, fmt.Sprintf("parameter %d", i+1)); err != nil {
			return nil, nil, fmt.Errorf("method %q: %w", name, err)
		}
		params[i] = t
	}
	hasValue := false
	hasError := false
	switch mt.NumOut() {
	case 0:
	case 1:
		if mt.Out(0) == errorType {
			hasError = true
		} else {
			hasValue = true
			if err := b.validateType(mt.Out(0), "return value"); err != nil {
				return nil, nil, fmt.Errorf("method %q: %w", name, err)
			}
		}
	case 2:
		if mt.Out(1) != errorType {
			return nil, nil, fmt.Errorf("method %q: unsupported return shape %s; want (T, error) with the trailing error", name, mt)
		}
		if mt.Out(0) == errorType {
			return nil, nil, fmt.Errorf("method %q: multiple error return values are not supported", name)
		}
		hasValue = true
		hasError = true
		if err := b.validateType(mt.Out(0), "return value"); err != nil {
			return nil, nil, fmt.Errorf("method %q: %w", name, err)
		}
	default:
		return nil, nil, fmt.Errorf("method %q: unsupported return shape %s; at most one value return plus an optional trailing error are supported", name, mt)
	}

	if async {
		return nil, func(ctx context.Context, args []any) (any, error) {
			in, derr := b.decodeArgs(name, params, args)
			if derr != nil {
				return nil, derr
			}
			callIn := make([]reflect.Value, len(in)+1)
			callIn[0] = reflect.ValueOf(ctx)
			copy(callIn[1:], in)
			return b.invokeMethod(name, method, callIn, hasValue, hasError)
		}, nil
	}
	return func(args []any) (any, error) {
		in, derr := b.decodeArgs(name, params, args)
		if derr != nil {
			return nil, derr
		}
		return b.invokeMethod(name, method, in, hasValue, hasError)
	}, nil, nil
}

func (b *serviceBuilder) decodeArgs(name string, params []reflect.Type, args []any) (in []reflect.Value, err error) {
	defer func() {
		if rec := recover(); rec != nil {
			in = nil
			err = fmt.Errorf("service %q: method %q: panicked: %v", b.specifier, name, rec)
		}
	}()
	if len(args) != len(params) {
		return nil, fmt.Errorf("service %q: method %q: expected %d argument(s), got %d", b.specifier, name, len(params), len(args))
	}
	in = make([]reflect.Value, len(args))
	for i, paramType := range params {
		v, derr := b.decodeValue(args[i], paramType, fmt.Sprintf("argument %d", i+1), 0)
		if derr != nil {
			return nil, fmt.Errorf("service %q: method %q: %w", b.specifier, name, derr)
		}
		in[i] = v
	}
	return in, nil
}

func (b *serviceBuilder) invokeMethod(name string, method reflect.Value, in []reflect.Value, hasValue, hasError bool) (out any, err error) {
	defer func() {
		if rec := recover(); rec != nil {
			out = nil
			err = fmt.Errorf("service %q: method %q: panicked: %v", b.specifier, name, rec)
		}
	}()
	results := method.Call(in)
	if hasError {
		errResult := results[len(results)-1]
		if !errResult.IsNil() {
			goErr, _ := errResult.Interface().(error)
			if goErr == nil {
				goErr = fmt.Errorf("unknown error")
			}
			return nil, fmt.Errorf("service %q: method %q: %w", b.specifier, name, goErr)
		}
	}
	if hasValue {
		encoded, eerr := b.encodeValue(results[0], 0)
		if eerr != nil {
			return nil, fmt.Errorf("service %q: method %q: return value: %w", b.specifier, name, eerr)
		}
		return encoded, nil
	}
	return nil, nil
}

func (b *serviceBuilder) validateType(t reflect.Type, where string) error {
	if t == nil {
		return fmt.Errorf("%s: nil type", where)
	}
	if t == contextType {
		return fmt.Errorf("%s: interface type context.Context is not supported here (context.Context is only supported as the first parameter of a method)", where)
	}
	if t == timeType {
		return nil
	}
	if t.Name() != "" {
		if strings.Contains(t.Name(), "[") {
			return fmt.Errorf("%s: generic type %s is not supported", where, t)
		}
		if pkgPath := t.PkgPath(); pkgPath != "" && pkgPath != b.servicePkg {
			return fmt.Errorf("%s: unsupported external type %s.%s (only time.Time is supported across packages)", where, pkgPath, t.Name())
		}
	}
	if t.Kind() == reflect.Struct && t.Name() == "" {
		return fmt.Errorf("%s: anonymous struct type is not supported; declare a named struct type", where)
	}
	switch t.Kind() {
	case reflect.Bool, reflect.String,
		reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64,
		reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64, reflect.Uintptr,
		reflect.Float32, reflect.Float64:
		return nil
	case reflect.Ptr:
		if t.Elem().Kind() == reflect.Ptr {
			return fmt.Errorf("%s: pointer-to-pointer type %s is not supported", where, t)
		}
		return b.validateType(t.Elem(), where)
	case reflect.Slice:
		return b.validateType(t.Elem(), where+"[]")
	case reflect.Array:
		return fmt.Errorf("%s: array type %s is not supported (use a slice []T)", where, t)
	case reflect.Map:
		if t.Key().Kind() != reflect.String {
			return fmt.Errorf("%s: map key type %s is not supported (only string keys)", where, t.Key())
		}
		return b.validateType(t.Elem(), where+"[key]")
	case reflect.Struct:
		return b.validateStruct(t, where)
	case reflect.Interface:
		return fmt.Errorf("%s: interface type %s is not supported (only a trailing error return)", where, t)
	case reflect.Chan:
		return fmt.Errorf("%s: channel type %s is not supported", where, t)
	case reflect.Func:
		return fmt.Errorf("%s: function type %s is not supported", where, t)
	case reflect.Complex64, reflect.Complex128:
		return fmt.Errorf("%s: complex type %s is not supported", where, t)
	case reflect.UnsafePointer:
		return fmt.Errorf("%s: unsafe pointer type %s is not supported", where, t)
	default:
		return fmt.Errorf("%s: unsupported type %s", where, t)
	}
}

func (b *serviceBuilder) validateStruct(t reflect.Type, where string) error {
	if _, ok := b.meta[t]; ok {
		return nil
	}
	if b.visiting[t] {
		// Recursive reference (through pointer/slice/map) to a struct that is
		// already being validated; its fields are checked by the outer call.
		return nil
	}
	b.visiting[t] = true
	defer delete(b.visiting, t)

	meta := &structMeta{byName: make(map[string]int)}
	seenNames := make(map[string]bool)
	for i := 0; i < t.NumField(); i++ {
		f := t.Field(i)
		if f.Anonymous {
			return fmt.Errorf("%s: embedded field %q (%s) is not supported; use a named field", where, f.Name, f.Type)
		}
		if f.PkgPath != "" {
			continue // unexported
		}
		tag := f.Tag.Get("json")
		if tag == "-" {
			continue
		}
		name := f.Name
		var opts []string
		if tag != "" {
			parts := strings.Split(tag, ",")
			if parts[0] != "" {
				name = parts[0]
			}
			opts = parts[1:]
		}
		omitempty := false
		for _, opt := range opts {
			switch opt {
			case "", "omitempty":
				if opt == "omitempty" {
					omitempty = true
				}
			default:
				return fmt.Errorf("%s: field %q has unsupported json tag option %q", where, f.Name, opt)
			}
		}
		if name == "" {
			name = f.Name
		}
		if seenNames[name] {
			return fmt.Errorf("%s: duplicate json field name %q", where, name)
		}
		seenNames[name] = true
		fieldWhere := where + "." + name
		if err := b.validateType(f.Type, fieldWhere); err != nil {
			return err
		}
		meta.byName[name] = len(meta.fields)
		meta.fields = append(meta.fields, jsonFieldMeta{
			name:      name,
			index:     i,
			typ:       f.Type,
			omitempty: omitempty,
			required:  !omitempty,
			nullable:  f.Type.Kind() == reflect.Ptr || f.Type.Kind() == reflect.Slice || f.Type.Kind() == reflect.Map,
		})
	}
	b.meta[t] = meta
	return nil
}

func (b *serviceBuilder) decodeValue(v any, t reflect.Type, path string, depth int) (reflect.Value, error) {
	if depth > maxServiceDepth {
		return reflect.Value{}, fmt.Errorf("%s: value nesting exceeds %d levels", path, maxServiceDepth)
	}
	if t == timeType {
		switch x := v.(type) {
		case time.Time:
			return reflect.ValueOf(x), nil
		case string:
			parsed, err := time.Parse(time.RFC3339Nano, x)
			if err != nil {
				return reflect.Value{}, fmt.Errorf("%s: expected RFC3339 time string, got %q", path, x)
			}
			return reflect.ValueOf(parsed), nil
		default:
			return reflect.Value{}, fmt.Errorf("%s: expected RFC3339 time string, got %s", path, describeValue(v))
		}
	}
	switch t.Kind() {
	case reflect.Ptr:
		if v == nil {
			return reflect.Zero(t), nil
		}
		elem, err := b.decodeValue(v, t.Elem(), path, depth+1)
		if err != nil {
			return reflect.Value{}, err
		}
		out := reflect.New(t.Elem())
		out.Elem().Set(elem)
		return out.Convert(t), nil
	case reflect.Bool:
		x, ok := v.(bool)
		if !ok {
			return reflect.Value{}, fmt.Errorf("%s: expected boolean, got %s", path, describeValue(v))
		}
		out := reflect.New(t).Elem()
		out.SetBool(x)
		return out, nil
	case reflect.String:
		x, ok := v.(string)
		if !ok {
			return reflect.Value{}, fmt.Errorf("%s: expected string, got %s", path, describeValue(v))
		}
		out := reflect.New(t).Elem()
		out.SetString(x)
		return out, nil
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		n, err := parseSigned(v, t, path)
		if err != nil {
			return reflect.Value{}, err
		}
		out := reflect.New(t).Elem()
		out.SetInt(n)
		return out, nil
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64, reflect.Uintptr:
		n, err := parseUnsigned(v, t, path)
		if err != nil {
			return reflect.Value{}, err
		}
		out := reflect.New(t).Elem()
		out.SetUint(n)
		return out, nil
	case reflect.Float32, reflect.Float64:
		f, err := parseFloat(v, t, path)
		if err != nil {
			return reflect.Value{}, err
		}
		out := reflect.New(t).Elem()
		out.SetFloat(f)
		return out, nil
	case reflect.Slice:
		if v == nil {
			return reflect.Zero(t), nil
		}
		arr, ok := v.([]any)
		if !ok {
			return reflect.Value{}, fmt.Errorf("%s: expected array, got %s", path, describeValue(v))
		}
		out := reflect.MakeSlice(t, len(arr), len(arr))
		for i, item := range arr {
			elem, err := b.decodeValue(item, t.Elem(), fmt.Sprintf("%s[%d]", path, i), depth+1)
			if err != nil {
				return reflect.Value{}, err
			}
			out.Index(i).Set(elem)
		}
		return out, nil
	case reflect.Map:
		if v == nil {
			return reflect.Zero(t), nil
		}
		obj, ok := v.(map[string]any)
		if !ok {
			return reflect.Value{}, fmt.Errorf("%s: expected object, got %s", path, describeValue(v))
		}
		keys := sortedKeys(obj)
		out := reflect.MakeMapWithSize(t, len(obj))
		for _, k := range keys {
			key := reflect.New(t.Key()).Elem()
			key.SetString(k)
			elem, err := b.decodeValue(obj[k], t.Elem(), path+"."+k, depth+1)
			if err != nil {
				return reflect.Value{}, err
			}
			out.SetMapIndex(key, elem)
		}
		return out, nil
	case reflect.Struct:
		obj, ok := v.(map[string]any)
		if !ok {
			return reflect.Value{}, fmt.Errorf("%s: expected object, got %s", path, describeValue(v))
		}
		meta := b.meta[t]
		if meta == nil {
			return reflect.Value{}, fmt.Errorf("%s: internal error: struct metadata for %s is missing", path, t)
		}
		out := reflect.New(t).Elem()
		seen := make(map[string]bool, len(obj))
		for _, k := range sortedKeys(obj) {
			fieldIndex, ok := meta.byName[k]
			if !ok {
				return reflect.Value{}, fmt.Errorf("%s: unknown field %q", path, k)
			}
			field := &meta.fields[fieldIndex]
			seen[k] = true
			raw := obj[k]
			if raw == nil && !field.nullable {
				return reflect.Value{}, fmt.Errorf("%s.%s: null is not allowed for %s", path, k, field.typ)
			}
			fv, err := b.decodeValue(raw, field.typ, path+"."+k, depth+1)
			if err != nil {
				return reflect.Value{}, err
			}
			out.Field(field.index).Set(fv)
		}
		for i := range meta.fields {
			field := &meta.fields[i]
			if field.required && !seen[field.name] {
				return reflect.Value{}, fmt.Errorf("%s: missing required field %q", path, field.name)
			}
		}
		return out, nil
	default:
		return reflect.Value{}, fmt.Errorf("%s: unsupported target type %s", path, t)
	}
}

func (b *serviceBuilder) encodeValue(v reflect.Value, depth int) (any, error) {
	if depth > maxServiceDepth {
		return nil, fmt.Errorf("value nesting exceeds %d levels", maxServiceDepth)
	}
	if !v.IsValid() {
		return nil, nil
	}
	t := v.Type()
	if t == timeType {
		return v.Interface().(time.Time).Format(time.RFC3339Nano), nil
	}
	switch t.Kind() {
	case reflect.Ptr:
		if v.IsNil() {
			return nil, nil
		}
		return b.encodeValue(v.Elem(), depth+1)
	case reflect.Bool:
		return v.Bool(), nil
	case reflect.String:
		return v.String(), nil
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return v.Int(), nil
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64, reflect.Uintptr:
		return v.Uint(), nil
	case reflect.Float32, reflect.Float64:
		return v.Float(), nil
	case reflect.Slice:
		n := v.Len()
		out := make([]any, n)
		for i := 0; i < n; i++ {
			item, err := b.encodeValue(v.Index(i), depth+1)
			if err != nil {
				return nil, err
			}
			out[i] = item
		}
		return out, nil
	case reflect.Map:
		out := make(map[string]any, v.Len())
		iter := v.MapRange()
		for iter.Next() {
			item, err := b.encodeValue(iter.Value(), depth+1)
			if err != nil {
				return nil, err
			}
			out[iter.Key().String()] = item
		}
		return out, nil
	case reflect.Struct:
		meta := b.meta[t]
		if meta == nil {
			return nil, fmt.Errorf("internal error: struct metadata for %s is missing", t)
		}
		out := make(map[string]any, len(meta.fields))
		for i := range meta.fields {
			field := &meta.fields[i]
			fv := v.Field(field.index)
			if field.omitempty && isEmptyValue(fv) {
				continue
			}
			encoded, err := b.encodeValue(fv, depth+1)
			if err != nil {
				return nil, fmt.Errorf("field %q: %w", field.name, err)
			}
			out[field.name] = encoded
		}
		return out, nil
	default:
		return nil, fmt.Errorf("unsupported return value type %s", t)
	}
}

func isEmptyValue(v reflect.Value) bool {
	switch v.Kind() {
	case reflect.Array, reflect.Map, reflect.Slice, reflect.String:
		return v.Len() == 0
	case reflect.Bool:
		return !v.Bool()
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return v.Int() == 0
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64, reflect.Uintptr:
		return v.Uint() == 0
	case reflect.Float32, reflect.Float64:
		return v.Float() == 0
	case reflect.Interface, reflect.Ptr:
		return v.IsNil()
	}
	return false
}

func sortedKeys(m map[string]any) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

func describeValue(v any) string {
	switch v.(type) {
	case nil:
		return "null/undefined"
	case string:
		return "string"
	case bool:
		return "boolean"
	case int, int8, int16, int32, int64, uint, uint8, uint16, uint32, uint64, float32, float64:
		return "number"
	case []any:
		return "array"
	case map[string]any:
		return "object"
	case time.Time:
		return "date/time"
	case []byte:
		return "binary"
	default:
		return fmt.Sprintf("%T", v)
	}
}

func parseSigned(v any, t reflect.Type, path string) (int64, error) {
	var n int64
	switch x := v.(type) {
	case int:
		n = int64(x)
	case int8:
		n = int64(x)
	case int16:
		n = int64(x)
	case int32:
		n = int64(x)
	case int64:
		n = x
	case uint:
		if uint64(x) > math.MaxInt64 {
			return 0, fmt.Errorf("%s: integer %d is out of range for %s", path, x, t)
		}
		n = int64(x)
	case uint8:
		n = int64(x)
	case uint16:
		n = int64(x)
	case uint32:
		n = int64(x)
	case uint64:
		if x > math.MaxInt64 {
			return 0, fmt.Errorf("%s: integer %d is out of range for %s", path, x, t)
		}
		n = int64(x)
	case float32:
		return parseSignedFloat(float64(x), t, path)
	case float64:
		return parseSignedFloat(x, t, path)
	default:
		return 0, fmt.Errorf("%s: expected integer, got %s", path, describeValue(v))
	}
	if n > maxSafeInteger || n < -maxSafeInteger {
		return 0, fmt.Errorf("%s: integer %d exceeds the JavaScript safe integer range ±%d", path, n, int64(maxSafeInteger))
	}
	if err := checkSignedRange(n, t, path); err != nil {
		return 0, err
	}
	return n, nil
}

func parseSignedFloat(f float64, t reflect.Type, path string) (int64, error) {
	if math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("%s: non-finite number is not supported", path)
	}
	if math.Trunc(f) != f {
		return 0, fmt.Errorf("%s: expected integer, got non-integer number %v", path, f)
	}
	if math.Abs(f) > maxSafeInteger {
		return 0, fmt.Errorf("%s: integer %v exceeds the JavaScript safe integer range ±%d", path, f, int64(maxSafeInteger))
	}
	n := int64(f)
	if err := checkSignedRange(n, t, path); err != nil {
		return 0, err
	}
	return n, nil
}

func checkSignedRange(n int64, t reflect.Type, path string) error {
	bits := t.Bits()
	if bits >= 64 {
		return nil
	}
	min := -(int64(1) << (bits - 1))
	max := int64(1)<<(bits-1) - 1
	if n < min || n > max {
		return fmt.Errorf("%s: integer %d is out of range for %s", path, n, t)
	}
	return nil
}

func parseUnsigned(v any, t reflect.Type, path string) (uint64, error) {
	var n uint64
	switch x := v.(type) {
	case int:
		if x < 0 {
			return 0, fmt.Errorf("%s: expected unsigned integer, got %d", path, x)
		}
		n = uint64(x)
	case int8:
		if x < 0 {
			return 0, fmt.Errorf("%s: expected unsigned integer, got %d", path, x)
		}
		n = uint64(x)
	case int16:
		if x < 0 {
			return 0, fmt.Errorf("%s: expected unsigned integer, got %d", path, x)
		}
		n = uint64(x)
	case int32:
		if x < 0 {
			return 0, fmt.Errorf("%s: expected unsigned integer, got %d", path, x)
		}
		n = uint64(x)
	case int64:
		if x < 0 {
			return 0, fmt.Errorf("%s: expected unsigned integer, got %d", path, x)
		}
		n = uint64(x)
	case uint:
		n = uint64(x)
	case uint8:
		n = uint64(x)
	case uint16:
		n = uint64(x)
	case uint32:
		n = uint64(x)
	case uint64:
		n = x
	case float32:
		return parseUnsignedFloat(float64(x), t, path)
	case float64:
		return parseUnsignedFloat(x, t, path)
	default:
		return 0, fmt.Errorf("%s: expected unsigned integer, got %s", path, describeValue(v))
	}
	if n > maxSafeInteger {
		return 0, fmt.Errorf("%s: integer %d exceeds the JavaScript safe integer range ±%d", path, n, int64(maxSafeInteger))
	}
	if err := checkUnsignedRange(n, t, path); err != nil {
		return 0, err
	}
	return n, nil
}

func parseUnsignedFloat(f float64, t reflect.Type, path string) (uint64, error) {
	if math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("%s: non-finite number is not supported", path)
	}
	if math.Trunc(f) != f {
		return 0, fmt.Errorf("%s: expected integer, got non-integer number %v", path, f)
	}
	if f < 0 {
		return 0, fmt.Errorf("%s: expected unsigned integer, got %v", path, f)
	}
	if f > maxSafeInteger {
		return 0, fmt.Errorf("%s: integer %v exceeds the JavaScript safe integer range ±%d", path, f, int64(maxSafeInteger))
	}
	n := uint64(f)
	if err := checkUnsignedRange(n, t, path); err != nil {
		return 0, err
	}
	return n, nil
}

func checkUnsignedRange(n uint64, t reflect.Type, path string) error {
	bits := t.Bits()
	if bits < 64 {
		max := uint64(1)<<bits - 1
		if n > max {
			return fmt.Errorf("%s: integer %d is out of range for %s", path, n, t)
		}
	}
	return nil
}

func parseFloat(v any, t reflect.Type, path string) (float64, error) {
	var f float64
	switch x := v.(type) {
	case int:
		f = float64(x)
	case int8:
		f = float64(x)
	case int16:
		f = float64(x)
	case int32:
		f = float64(x)
	case int64:
		f = float64(x)
	case uint:
		f = float64(x)
	case uint8:
		f = float64(x)
	case uint16:
		f = float64(x)
	case uint32:
		f = float64(x)
	case uint64:
		f = float64(x)
	case float32:
		f = float64(x)
	case float64:
		f = x
	default:
		return 0, fmt.Errorf("%s: expected number, got %s", path, describeValue(v))
	}
	if math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, fmt.Errorf("%s: non-finite number is not supported", path)
	}
	if t.Kind() == reflect.Float32 && math.Abs(f) > math.MaxFloat32 {
		return 0, fmt.Errorf("%s: number %v is out of range for float32", path, f)
	}
	return f, nil
}
