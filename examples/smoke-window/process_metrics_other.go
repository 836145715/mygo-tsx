//go:build !windows

package main

import (
	"errors"
	"time"
)

type processMetrics struct {
	Available       bool
	WorkingSetBytes uint64
	PrivateBytes    uint64
	CPUTime         time.Duration
}

func sampleProcessMetrics(pid int) (processMetrics, error) {
	return processMetrics{}, errors.New("process metrics are only wired on Windows")
}
