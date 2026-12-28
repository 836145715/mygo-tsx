// Package reconciler implements the Session layer between the JS bridge and
// the native UI applier: handle tables, operation validation and buffering,
// batch commit dispatch, event delivery and the full close lifecycle.
//
// It deliberately does not import MyGo; the UI side is an Applier interface
// implemented by adapter/mygo (or by a fake in unit tests).
package reconciler
