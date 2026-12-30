package protocol

import "errors"

var (
	// ErrHostActionsDisabled is returned when a host action is called on a
	// host that did not enable generic host actions.
	ErrHostActionsDisabled = errors.New("host action unavailable: host actions are disabled")
	// ErrHostWindowNotReady is returned when a host action needs the UI
	// window context before the adapter has bound it.
	ErrHostWindowNotReady = errors.New("host action unavailable: window is not ready")
)

// Host action bridge data shapes. These JSON-compatible types cross the
// reconciler -> adapter host action boundary and are mirrored by the
// @mygo-tsx/core host API types (packages/core/index.d.ts).

// HostFileFilter limits the files shown by the native file picker. Extensions
// may include the leading dot; MIMETypes follow the system picker's type
// matching rules.
type HostFileFilter struct {
	Name       string   `json:"name,omitempty"`
	Extensions []string `json:"extensions,omitempty"`
	MIMETypes  []string `json:"mimeTypes,omitempty"`
}

// HostFilePickOptions mirrors the generic options of host.pickFiles().
type HostFilePickOptions struct {
	Title                      string           `json:"title,omitempty"`
	DefaultPath                string           `json:"defaultPath,omitempty"`
	ButtonLabel                string           `json:"buttonLabel,omitempty"`
	Message                    string           `json:"message,omitempty"`
	Filters                    []HostFileFilter `json:"filters,omitempty"`
	Directory                  bool             `json:"directory,omitempty"`
	Multiple                   bool             `json:"multiple,omitempty"`
	ShowHiddenFiles            bool             `json:"showHiddenFiles,omitempty"`
	CreateDirectories          bool             `json:"createDirectories,omitempty"`
	TreatPackagesAsDirectories bool             `json:"treatPackagesAsDirectories,omitempty"`
}

// HostWindowPreferences is the desktop preference snapshot exposed through
// host.window. Accent is a #rrggbb / #rrggbbaa color or "" when the desktop
// exposes no accent color.
type HostWindowPreferences struct {
	ReduceMotion         bool    `json:"reduceMotion"`
	ReduceTransparency   bool    `json:"reduceTransparency"`
	HighContrast         bool    `json:"highContrast"`
	AlwaysShowScrollbars bool    `json:"alwaysShowScrollbars"`
	Accent               string  `json:"accent"`
	TextScale            float64 `json:"textScale"`
	Pointer              string  `json:"pointer"`
	AnyPointer           string  `json:"anyPointer"`
	NoHover              bool    `json:"noHover"`
	NoAnyHover           bool    `json:"noAnyHover"`
}

// HostWindowState is the reactive window snapshot pushed to JS. Ready is false
// until the native UI context has been bound.
type HostWindowState struct {
	Ready       bool                  `json:"ready"`
	Preferences HostWindowPreferences `json:"preferences"`
	Active      bool                  `json:"active"`
	Zoom        float64               `json:"zoom"`
	Vibrancy    bool                  `json:"vibrancy"`
	Hidden      bool                  `json:"hidden"`
}

// HostCapabilities reports which generic host actions are available. All
// fields are false when the host did not enable host actions (the default).
type HostCapabilities struct {
	Available bool `json:"available"`
	Clipboard bool `json:"clipboard"`
	OpenURL   bool `json:"openURL"`
	PickFiles bool `json:"pickFiles"`
	FileDrop  bool `json:"fileDrop"`
	Window    bool `json:"window"`
}
