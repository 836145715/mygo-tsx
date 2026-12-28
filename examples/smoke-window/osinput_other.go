//go:build !windows

package main

import "errors"

func osInputAvailable() bool { return false }

func findWindowByTitle(title string) (uintptr, error) {
	return 0, errors.New("OS input helpers are only wired on Windows")
}

func focusWindow(hwnd uintptr) bool { return false }

func sendUnicodeText(text string) (int, error) {
	return 0, errors.New("OS input helpers are only wired on Windows")
}

func imeInfo(hwnd uintptr) (layout uint32, isIME, open bool) {
	return 0, false, false
}

func sendVirtualKey(vk uint16) error {
	return errors.New("OS input helpers are only wired on Windows")
}

func sendKeyChord(mods []uint16, vk uint16) error {
	return errors.New("OS input helpers are only wired on Windows")
}
