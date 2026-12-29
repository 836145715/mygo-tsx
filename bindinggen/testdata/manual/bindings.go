// Package manual has no service marker comments; mappings are supplied with
// --bind host:name=Type.
package manual

// Manual greets names.
type Manual struct{}

// Hello returns a greeting.
func (m *Manual) Hello(name string) string { return "hi " + name }
