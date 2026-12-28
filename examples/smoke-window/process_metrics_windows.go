//go:build windows

package main

import (
	"fmt"
	"syscall"
	"time"
	"unsafe"
)

type processMetrics struct {
	Available       bool
	WorkingSetBytes uint64
	PrivateBytes    uint64
	CPUTime         time.Duration
}

var (
	psapiDLL             = syscall.NewLazyDLL("psapi.dll")
	procGetProcessMemory = psapiDLL.NewProc("GetProcessMemoryInfo")
	kernel32DLL          = syscall.NewLazyDLL("kernel32.dll")
	procGetProcessTimes  = kernel32DLL.NewProc("GetProcessTimes")
)

type processMemoryCounters struct {
	CB                         uint32
	PageFaultCount             uint32
	PeakWorkingSetSize         uintptr
	WorkingSetSize             uintptr
	QuotaPeakPagedPoolUsage    uintptr
	QuotaPagedPoolUsage        uintptr
	QuotaPeakNonPagedPoolUsage uintptr
	QuotaNonPagedPoolUsage     uintptr
	PagefileUsage              uintptr
	PeakPagefileUsage          uintptr
}

type filetime struct {
	LowDateTime  uint32
	HighDateTime uint32
}

func filetimeDuration(ft filetime) time.Duration {
	ticks := uint64(ft.HighDateTime)<<32 | uint64(ft.LowDateTime)
	return time.Duration(ticks * 100) // 100ns ticks -> ns
}

func sampleProcessMetrics(pid int) (processMetrics, error) {
	const (
		processQueryInformation = 0x0400
		processVMRead           = 0x0010
	)
	h, err := syscall.OpenProcess(processQueryInformation|processVMRead, false, uint32(pid))
	if err != nil {
		return processMetrics{}, err
	}
	defer syscall.CloseHandle(h)

	var mc processMemoryCounters
	mc.CB = uint32(unsafe.Sizeof(mc))
	r1, _, e1 := procGetProcessMemory.Call(uintptr(h), uintptr(unsafe.Pointer(&mc)), uintptr(mc.CB))
	if r1 == 0 {
		return processMetrics{}, fmt.Errorf("GetProcessMemoryInfo: %v", e1)
	}
	var creation, exit, kernel, user filetime
	r2, _, e2 := procGetProcessTimes.Call(uintptr(h),
		uintptr(unsafe.Pointer(&creation)), uintptr(unsafe.Pointer(&exit)),
		uintptr(unsafe.Pointer(&kernel)), uintptr(unsafe.Pointer(&user)))
	if r2 == 0 {
		return processMetrics{}, fmt.Errorf("GetProcessTimes: %v", e2)
	}
	return processMetrics{
		Available:       true,
		WorkingSetBytes: uint64(mc.WorkingSetSize),
		PrivateBytes:    uint64(mc.PagefileUsage),
		CPUTime:         filetimeDuration(kernel) + filetimeDuration(user),
	}, nil
}
