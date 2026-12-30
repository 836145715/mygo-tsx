package drift

import "mygotsx/internal/nativegen"

// CheckNativegen verifies the single-source native prop/event/ARIA schemas,
// their generated Go adapter tables, TypeScript declarations/tests and the
// minimal packages/core/index.d.ts wiring.
func CheckNativegen(rootDir string) (issues []string, summary string) {
	issues, summary, err := nativegen.Check(rootDir)
	if err != nil {
		return []string{err.Error()}, "failed"
	}
	if len(issues) > 0 {
		summary = "out of sync"
	}
	return issues, summary
}
