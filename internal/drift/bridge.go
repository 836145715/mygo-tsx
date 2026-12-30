package drift

import "mygotsx/internal/bridgegen"

// CheckBridge verifies the single-source bridge schema, its generated
// TypeScript declaration/test stub/Go contract, runtime/bridge.js exports and
// the hand-written Go bridge handler tables.
func CheckBridge(rootDir string) (issues []string, summary string) {
	issues, summary, err := bridgegen.CheckAll(rootDir)
	if err != nil {
		return []string{err.Error()}, ""
	}
	if len(issues) > 0 {
		summary = "out of sync"
	}
	return issues, summary
}
