// Package basic contains example services used by the binding generator tests.
package basic

import (
	"errors"
	"fmt"
	"time"
)

// Options tunes an operation.
type Options struct {
	// Precision is the number of decimal places.
	Precision int    `json:"precision,omitempty"`
	Label     string `json:"label,omitempty"`
}

// Operation is a request payload with nested structs, slices and maps.
type Operation struct {
	Kind    string            `json:"kind"`
	Args    []float64         `json:"args"`
	Options *Options          `json:"options,omitempty"`
	Note    string            `json:"note,omitempty"`
	Tags    map[string]string `json:"tags,omitempty"`
	Raw     string            `json:"-"`
	hidden  int
}

// Result is the result of an operation.
type Result struct {
	Value   float64            `json:"value"`
	Text    string             `json:"text"`
	Details map[string]float64 `json:"details,omitempty"`
}

// Node is a recursive linked structure.
type Node struct {
	Name string `json:"name"`
	Next *Node  `json:"next,omitempty"`
}

// Item is a stored item.
type Item struct {
	ID    string   `json:"id"`
	Title string   `json:"title"`
	Done  bool     `json:"done,omitempty"`
	Tags  []string `json:"tags"`
}

// Calculator performs arithmetic operations.
//
// mygotsx:service host:calc
type Calculator struct {
	calls int
}

// Add returns a+b.
func (c *Calculator) Add(a, b int) int {
	c.calls++
	return a + b
}

// Scale multiplies v by factor.
func (c *Calculator) Scale(v float64, factor float32) float64 {
	return v * float64(factor)
}

// Sum adds all numbers in nums.
func (c *Calculator) Sum(nums []float64) float64 {
	total := 0.0
	for _, n := range nums {
		total += n
	}
	return total
}

// Join concatenates parts with separator.
func (c *Calculator) Join(parts []string, separator string) string {
	out := ""
	for i, p := range parts {
		if i > 0 {
			out += separator
		}
		out += p
	}
	return out
}

// Tally sums integer values keyed by name.
func (c *Calculator) Tally(values map[string]int) int {
	total := 0
	for _, v := range values {
		total += v
	}
	return total
}

// Describe evaluates an operation and returns a result, or an error when the
// operation kind is unknown.
func (c *Calculator) Describe(op Operation) (Result, error) {
	if op.Kind == "" {
		return Result{}, errors.New("calculate: kind is required")
	}
	sum := 0.0
	for _, arg := range op.Args {
		sum += arg
	}
	res := Result{Value: sum, Text: fmt.Sprintf("%s(%d args)", op.Kind, len(op.Args))}
	if op.Tags != nil {
		res.Details = make(map[string]float64, len(op.Tags))
		for k, v := range op.Tags {
			res.Details[k] = float64(len(v))
		}
	}
	return res, nil
}

// Resolve probes a result for code at a point in time; a nil pointer means
// no result.
func (c *Calculator) Resolve(code string, when time.Time) (*Result, error) {
	if code == "" {
		return nil, nil
	}
	return &Result{Text: code + "@" + when.UTC().Format(time.RFC3339Nano)}, nil
}

// Check negates flag and echoes note when present.
func (c *Calculator) Check(flag bool, note *string) bool {
	if note != nil && *note == "invert" {
		return !flag
	}
	return flag
}

// Chain upper-cases the head node and keeps the tail.
func (c *Calculator) Chain(n *Node) *Node {
	if n == nil {
		return nil
	}
	return &Node{Name: n.Name, Next: n.Next}
}

// Reset clears internal state.
func (c *Calculator) Reset() { c.calls = 0 }

// Fail always returns a method error.
func (c *Calculator) Fail(msg string) error { return errors.New(msg) }

// Close is a lifecycle hook excluded from JS bindings.
func (c *Calculator) Close() error { return nil }

func (c *Calculator) hiddenMethod() string { return "hidden" }

// Store keeps per-session items.
//
// mygotsx:service host:store
type Store struct {
	items map[string]Item
}

// Put stores item under id and returns the stored copy.
func (s *Store) Put(id string, item Item) (Item, error) {
	if id == "" {
		return Item{}, errors.New("store: id is required")
	}
	if s.items == nil {
		s.items = make(map[string]Item)
	}
	item.ID = id
	s.items[id] = item
	return item, nil
}

// List returns all stored items.
func (s *Store) List() []Item {
	out := make([]Item, 0, len(s.items))
	for _, item := range s.items {
		out = append(out, item)
	}
	return out
}

// Counts returns counts by tag.
func (s *Store) Counts() map[string]int {
	out := make(map[string]int)
	for _, item := range s.items {
		for _, tag := range item.Tags {
			out[tag]++
		}
	}
	return out
}

// Clear removes all items.
func (s *Store) Clear() {
	s.items = nil
}
