// Package bindings defines the example Go services bound with
// Engine.RegisterService and mirrored to TypeScript by mygotsx-bindings.
package bindings

import (
	"context"
	"errors"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"
)

// Options tunes an operation.
type Options struct {
	Precision int    `json:"precision,omitempty"`
	Label     string `json:"label,omitempty"`
}

// Operation describes a calculation request.
type Operation struct {
	Kind    string    `json:"kind"`
	Args    []float64 `json:"args"`
	Options *Options  `json:"options,omitempty"`
}

// Result is the outcome of Describe.
type Result struct {
	Value float64 `json:"value"`
	Text  string  `json:"text"`
}

// Calculator is a small stateless-style arithmetic service with per-session
// lifecycle tracking.
//
// mygotsx:service host:calculator
type Calculator struct {
	calls         int
	closed        bool
	onClose       func()
	onAsyncCancel func()
}

// NewCalculator creates a Calculator that invokes onClose from Close.
func NewCalculator(onClose func()) *Calculator {
	return NewCalculatorWithHooks(onClose, nil)
}

// NewCalculatorWithHooks creates a Calculator that also invokes onAsyncCancel
// when an in-flight context-aware method observes cancellation (for example
// from Instance.Reload or Instance.Close).
func NewCalculatorWithHooks(onClose, onAsyncCancel func()) *Calculator {
	if onClose == nil {
		onClose = func() {}
	}
	return &Calculator{onClose: onClose, onAsyncCancel: onAsyncCancel}
}

// Add returns a+b.
func (c *Calculator) Add(a, b float64) float64 {
	c.calls++
	return a + b
}

// Sum adds all numbers in values.
func (c *Calculator) Sum(values []float64) float64 {
	c.calls++
	total := 0.0
	for _, v := range values {
		total += v
	}
	return total
}

// Divide returns a/b or a division-by-zero error.
func (c *Calculator) Divide(a, b float64) (float64, error) {
	c.calls++
	if b == 0 {
		return 0, errors.New("division by zero")
	}
	return a / b, nil
}

// Format renders value with two decimals, a unit and optional upper-casing.
func (c *Calculator) Format(value float64, unit string, upper bool) string {
	c.calls++
	if upper {
		unit = strings.ToUpper(unit)
	}
	return strings.TrimSpace(fmt.Sprintf("%.2f %s", value, unit))
}

// Describe evaluates a struct/slice/options request and returns a result or
// an error for unsupported kinds.
func (c *Calculator) Describe(op Operation) (Result, error) {
	c.calls++
	if len(op.Args) == 0 {
		return Result{}, errors.New("describe: args must not be empty")
	}
	precision := 2
	if op.Options != nil && op.Options.Precision > 0 {
		precision = op.Options.Precision
	}
	switch op.Kind {
	case "sum":
		sum := 0.0
		for _, v := range op.Args {
			sum += v
		}
		rounded := roundTo(sum, precision)
		label := strings.TrimSpace(op.OptionsLabel())
		text := fmt.Sprintf("sum(%d args)", len(op.Args))
		if label != "" {
			text += " " + label
		}
		return Result{Value: rounded, Text: text}, nil
	case "max":
		max := math.Inf(-1)
		for _, v := range op.Args {
			if v > max {
				max = v
			}
		}
		return Result{Value: roundTo(max, precision), Text: fmt.Sprintf("max(%d args)", len(op.Args))}, nil
	default:
		return Result{}, fmt.Errorf("describe: unsupported kind %q", op.Kind)
	}
}

// OptionsLabel returns the optional label safely for nil options.
func (op Operation) OptionsLabel() string {
	if op.Options == nil {
		return ""
	}
	return op.Options.Label
}

// FetchGreeting waits briefly and returns a greeting, a Go error when name is
// "error", or the context error when canceled.
func (c *Calculator) FetchGreeting(ctx context.Context, name string) (string, error) {
	select {
	case <-time.After(30 * time.Millisecond):
		if name == "error" {
			return "", errors.New(`fetch greeting: name must not be "error"`)
		}
		return "Hello, " + name + "!", nil
	case <-ctx.Done():
		c.notifyAsyncCancel()
		return "", ctx.Err()
	}
}

// SlowGreeting waits delayMs milliseconds before returning a greeting, unless
// the Session context is canceled first by Reload or Close.
func (c *Calculator) SlowGreeting(ctx context.Context, name string, delayMs int) (string, error) {
	if delayMs < 0 {
		delayMs = 0
	}
	timer := time.NewTimer(time.Duration(delayMs) * time.Millisecond)
	defer timer.Stop()
	select {
	case <-timer.C:
		return "Slow hello, " + name + "!", nil
	case <-ctx.Done():
		c.notifyAsyncCancel()
		return "", ctx.Err()
	}
}

func (c *Calculator) notifyAsyncCancel() {
	if c.onAsyncCancel != nil {
		c.onAsyncCancel()
	}
}

// Close is a lifecycle hook invoked by the Engine when the Session reloads or
// closes; it is not exported to JavaScript.
func (c *Calculator) Close() error {
	if c.closed {
		return nil
	}
	c.closed = true
	c.onClose()
	return nil
}

func roundTo(v float64, precision int) float64 {
	scale := 1.0
	for i := 0; i < precision; i++ {
		scale *= 10
	}
	return math.Round(v*scale) / scale
}

// Item is a stored note item.
type Item struct {
	ID    string   `json:"id"`
	Title string   `json:"title"`
	Done  bool     `json:"done,omitempty"`
	Tags  []string `json:"tags"`
}

// Store keeps per-session items in memory.
//
// mygotsx:service host:store
type Store struct {
	sessionID string
	items     map[string]Item
	order     []string
}

// NewStore creates an empty Store tagged with sessionID.
func NewStore(sessionID string) *Store {
	return &Store{sessionID: sessionID, items: make(map[string]Item)}
}

// Put stores item under id and returns the stored copy.
func (s *Store) Put(id string, item Item) (Item, error) {
	if strings.TrimSpace(id) == "" {
		return Item{}, errors.New("store: id is required")
	}
	if item.Title == "" {
		return Item{}, errors.New("store: title is required")
	}
	item.ID = id
	if _, exists := s.items[id]; !exists {
		s.order = append(s.order, id)
	}
	s.items[id] = item
	return item, nil
}

// Get fetches an item by id or returns an error when it is missing.
func (s *Store) Get(id string) (Item, error) {
	item, ok := s.items[id]
	if !ok {
		return Item{}, fmt.Errorf("store: item %q not found", id)
	}
	return item, nil
}

// List returns items in insertion order.
func (s *Store) List() []Item {
	out := make([]Item, 0, len(s.order))
	for _, id := range s.order {
		if item, ok := s.items[id]; ok {
			out = append(out, item)
		}
	}
	return out
}

// Counts returns tag occurrence counts.
func (s *Store) Counts() map[string]int {
	counts := make(map[string]int)
	for _, item := range s.items {
		for _, tag := range item.Tags {
			counts[tag]++
		}
	}
	return counts
}

// Remove deletes an item and reports whether it existed.
func (s *Store) Remove(id string) bool {
	if _, ok := s.items[id]; !ok {
		return false
	}
	delete(s.items, id)
	for i, existing := range s.order {
		if existing == id {
			s.order = append(s.order[:i], s.order[i+1:]...)
			break
		}
	}
	return true
}

// Clear removes every item.
func (s *Store) Clear() {
	s.items = make(map[string]Item)
	s.order = nil
}

// SessionID returns the Session identifier this Store belongs to.
func (s *Store) SessionID() string {
	return s.sessionID
}

// Tags returns the sorted tag list for an item, or nil when missing.
func (s *Store) Tags(id string) []string {
	item, ok := s.items[id]
	if !ok {
		return nil
	}
	tags := append([]string(nil), item.Tags...)
	sort.Strings(tags)
	return tags
}
