//go:build windows

package main

import (
	"fmt"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

const (
	swRestore        = 9
	inputKeyboard    = 1
	keyEventfKeyUp   = 0x0002
	keyEventfUnicode = 0x0004
)

var (
	user32DLL                 = syscall.NewLazyDLL("user32.dll")
	procFindWindowW           = user32DLL.NewProc("FindWindowW")
	procShowWindow            = user32DLL.NewProc("ShowWindow")
	procSetForegroundWindow   = user32DLL.NewProc("SetForegroundWindow")
	procGetForegroundWindow   = user32DLL.NewProc("GetForegroundWindow")
	procBringWindowToTop      = user32DLL.NewProc("BringWindowToTop")
	procSwitchToThisWindow    = user32DLL.NewProc("SwitchToThisWindow")
	procGetWindowThreadProcID = user32DLL.NewProc("GetWindowThreadProcessId")
	procAttachThreadInput     = user32DLL.NewProc("AttachThreadInput")
	procSendInput             = user32DLL.NewProc("SendInput")
	procGetKeyboardLayout     = user32DLL.NewProc("GetKeyboardLayout")
	procMapVirtualKeyW        = user32DLL.NewProc("MapVirtualKeyW")
	kernel32DLL2              = syscall.NewLazyDLL("kernel32.dll")
	procGetCurrentThreadID    = kernel32DLL2.NewProc("GetCurrentThreadId")
	imm32DLL                  = syscall.NewLazyDLL("imm32.dll")
	procImmGetContext         = imm32DLL.NewProc("ImmGetContext")
	procImmReleaseContext     = imm32DLL.NewProc("ImmReleaseContext")
	procImmGetOpenStatus      = imm32DLL.NewProc("ImmGetOpenStatus")
	procImmIsIME              = imm32DLL.NewProc("ImmIsIME")
)

func osInputAvailable() bool { return true }

// findWindowByTitle returns the top-level window with exactly title.
func findWindowByTitle(title string) (uintptr, error) {
	p, err := syscall.UTF16PtrFromString(title)
	if err != nil {
		return 0, err
	}
	hwnd, _, _ := procFindWindowW.Call(0, uintptr(unsafe.Pointer(p)))
	if hwnd == 0 {
		return 0, fmt.Errorf("window %q not found", title)
	}
	return hwnd, nil
}

// focusWindow tries to bring hwnd to the foreground so real OS keyboard input
// reaches it. It reports whether hwnd is the foreground window afterwards.
func focusWindow(hwnd uintptr) bool {
	showWindow := func() {
		procShowWindow.Call(hwnd, swRestore)
		procBringWindowToTop.Call(hwnd)
		procSetForegroundWindow.Call(hwnd)
	}
	showWindow()
	if fg, _, _ := procGetForegroundWindow.Call(); fg == hwnd {
		return true
	}
	// Attach to the current foreground window's input queue, a common
	// workaround for SetForegroundWindow's foreground lock.
	cur, _, _ := procGetCurrentThreadID.Call()
	fgNow, _, _ := procGetForegroundWindow.Call()
	var pid uint32
	target, _, _ := procGetWindowThreadProcID.Call(hwnd, uintptr(unsafe.Pointer(&pid)))
	var fgPID uint32
	fgThread, _, _ := procGetWindowThreadProcID.Call(fgNow, uintptr(unsafe.Pointer(&fgPID)))
	if fgThread != 0 && fgThread != cur {
		procAttachThreadInput.Call(cur, fgThread, 1)
	}
	if target != 0 && target != cur {
		procAttachThreadInput.Call(cur, target, 1)
	}
	showWindow()
	if target != 0 && target != cur {
		procAttachThreadInput.Call(cur, target, 0)
	}
	if fgThread != 0 && fgThread != cur {
		procAttachThreadInput.Call(cur, fgThread, 0)
	}
	if fg, _, _ := procGetForegroundWindow.Call(); fg == hwnd {
		return true
	}
	// SwitchToThisWindow forces activation in many background-launch cases.
	procSwitchToThisWindow.Call(hwnd, 1)
	if fg, _, _ := procGetForegroundWindow.Call(); fg == hwnd {
		return true
	}
	return false
}

// sendUnicodeText sends text as real OS keyboard input (scancode-less
// KEYEVENTF_UNICODE). It returns how many INPUT structs the system accepted.
func sendUnicodeText(text string) (int, error) {
	units := utf16.Encode([]rune(text))
	sent := 0
	for _, u := range units {
		down := makeKeyInput(u, keyEventfUnicode)
		up := makeKeyInput(u, keyEventfUnicode|keyEventfKeyUp)
		data := append(down, up...)
		r, _, e := procSendInput.Call(uintptr(2), uintptr(unsafe.Pointer(&data[0])), uintptr(len(down)))
		if int(r) != 2 {
			return sent, fmt.Errorf("SendInput accepted %d of 2 inputs: %v", r, e)
		}
		sent += 2
	}
	return sent, nil
}

// makeKeyInput lays out one Win32 INPUT struct containing a KEYBDINPUT.
// Layouts: sizeof(INPUT)=40/KEYBDINPUT extra info at +16 on 64-bit,
// sizeof(INPUT)=28/extra info at +12 on 32-bit.
func makeKeyInput(scan uint16, flags uint32) []byte {
	return makeKbdInput(0, scan, flags)
}

func makeKbdInput(vk, scan uint16, flags uint32) []byte {
	var inputSize, unionOff, extraOff uintptr
	if unsafe.Sizeof(uintptr(0)) == 8 {
		inputSize, unionOff, extraOff = 40, 8, 16
	} else {
		inputSize, unionOff, extraOff = 28, 4, 12
	}
	b := make([]byte, inputSize)
	*(*uint32)(unsafe.Pointer(&b[0])) = inputKeyboard
	base := unionOff
	*(*uint16)(unsafe.Pointer(&b[base+0])) = vk    // wVk
	*(*uint16)(unsafe.Pointer(&b[base+2])) = scan  // wScan
	*(*uint32)(unsafe.Pointer(&b[base+4])) = flags // dwFlags
	*(*uint32)(unsafe.Pointer(&b[base+8])) = 0     // time
	*(*uintptr)(unsafe.Pointer(&b[base+extraOff])) = 0
	return b
}

// imeInfo reports the input language, whether it is an IME and whether the
// IME is open for the window's input context.
func imeInfo(hwnd uintptr) (layout uint32, isIME, open bool) {
	var pid uint32
	tid, _, _ := procGetWindowThreadProcID.Call(hwnd, uintptr(unsafe.Pointer(&pid)))
	hkl, _, _ := procGetKeyboardLayout.Call(tid)
	layout = uint32(hkl)
	if hkl != 0 {
		r, _, _ := procImmIsIME.Call(hkl)
		isIME = r != 0
	}
	himc, _, _ := procImmGetContext.Call(hwnd)
	if himc != 0 {
		r, _, _ := procImmGetOpenStatus.Call(himc)
		open = r != 0
		procImmReleaseContext.Call(hwnd, himc)
	}
	return
}

// sendVirtualKey sends one real key press/release with its scan code so the
// active keyboard layout/IME sees it (SendInput virtual-key path).
func sendVirtualKey(vk uint16) error {
	scan, _, _ := procMapVirtualKeyW.Call(uintptr(vk), 0)
	down := makeKbdInput(vk, uint16(scan), 0)
	up := makeKbdInput(vk, uint16(scan), keyEventfKeyUp)
	data := append(down, up...)
	r, _, e := procSendInput.Call(2, uintptr(unsafe.Pointer(&data[0])), uintptr(len(down)))
	if int(r) != 2 {
		return fmt.Errorf("SendInput key %#x accepted %d of 2: %v", vk, r, e)
	}
	return nil
}

// sendKeyChord presses mods, then vk, then releases them in reverse.
func sendKeyChord(mods []uint16, vk uint16) error {
	for _, m := range mods {
		scan, _, _ := procMapVirtualKeyW.Call(uintptr(m), 0)
		b := makeKbdInput(m, uint16(scan), 0)
		if r, _, e := procSendInput.Call(1, uintptr(unsafe.Pointer(&b[0])), uintptr(len(b))); r != 1 {
			return fmt.Errorf("SendInput mod %#x: %d: %v", m, r, e)
		}
	}
	scan, _, _ := procMapVirtualKeyW.Call(uintptr(vk), 0)
	down := makeKbdInput(vk, uint16(scan), 0)
	up := makeKbdInput(vk, uint16(scan), keyEventfKeyUp)
	data := append(down, up...)
	r, _, e := procSendInput.Call(2, uintptr(unsafe.Pointer(&data[0])), uintptr(len(down)))
	for i := len(mods) - 1; i >= 0; i-- {
		m := mods[i]
		ms, _, _ := procMapVirtualKeyW.Call(uintptr(m), 0)
		b := makeKbdInput(m, uint16(ms), keyEventfKeyUp)
		procSendInput.Call(1, uintptr(unsafe.Pointer(&b[0])), uintptr(len(b)))
	}
	if int(r) != 2 {
		return fmt.Errorf("SendInput chord key %#x accepted %d of 2: %v", vk, r, e)
	}
	return nil
}
