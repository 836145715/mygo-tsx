package drift

import (
	"fmt"

	"mygotsx/internal/stylegen"
)

// CheckStylegen runs the native style schema generator check (the same
// verification as cmd/stylegen -check): generated Go dispatch/tests and TS
// declarations must be stale-free and keep TS keys, adapter encoders and
// schema keys in sync.
func CheckStylegen(rootDir string) (issues []string, summary string) {
	issues, summary, err := stylegen.CheckAll(rootDir)
	if err != nil {
		return []string{fmt.Sprintf("stylegen check failed: %v", err)}, "failed"
	}
	if len(issues) == 0 {
		return nil, summary
	}
	return issues, fmt.Sprintf("%d stale or invalid style schema entries", len(issues))
}
