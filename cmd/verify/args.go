package main

import (
	"fmt"
	"strconv"
	"strings"
)

// options holds parsed command-line options for the verify runner.
type options struct {
	mode     string
	skip     []string
	only     []string
	jobs     int // 0 means auto: min(4, NumCPU)
	failFast bool
	verbose  bool
	list     bool
	help     bool
}

func parseVerifyArgs(argv []string) (options, error) {
	opts := options{mode: "fast"}
	for i := 0; i < len(argv); i++ {
		a := argv[i]
		switch {
		case a == "fast" || a == "full":
			opts.mode = a
		case a == "--help" || a == "-h":
			opts.help = true
		case a == "--list":
			opts.list = true
		case a == "--fail-fast":
			opts.failFast = true
		case a == "--verbose" || a == "-v":
			opts.verbose = true
		case a == "--jobs" || strings.HasPrefix(a, "--jobs="):
			val := ""
			if a == "--jobs" {
				if i+1 < len(argv) {
					i++
					val = argv[i]
				}
			} else {
				val = strings.TrimPrefix(a, "--jobs=")
			}
			if val == "" {
				return opts, fmt.Errorf("--jobs requires a positive integer")
			}
			n, err := strconv.Atoi(val)
			if err != nil || n < 1 {
				return opts, fmt.Errorf("--jobs requires a positive integer, got %q", val)
			}
			opts.jobs = n
		case a == "--skip" || strings.HasPrefix(a, "--skip="):
			val := ""
			if a == "--skip" {
				if i+1 < len(argv) {
					i++
					val = argv[i]
				}
			} else {
				val = strings.TrimPrefix(a, "--skip=")
			}
			if val == "" {
				return opts, fmt.Errorf("--skip requires a comma-separated step list")
			}
			for _, name := range strings.Split(val, ",") {
				name = strings.TrimSpace(name)
				if name != "" {
					opts.skip = append(opts.skip, name)
				}
			}
		case a == "--only" || strings.HasPrefix(a, "--only="):
			val := ""
			if a == "--only" {
				if i+1 < len(argv) {
					i++
					val = argv[i]
				}
			} else {
				val = strings.TrimPrefix(a, "--only=")
			}
			if val == "" {
				return opts, fmt.Errorf("--only requires a comma-separated step list")
			}
			for _, name := range strings.Split(val, ",") {
				name = strings.TrimSpace(name)
				if name != "" {
					opts.only = append(opts.only, name)
				}
			}
		default:
			return opts, fmt.Errorf("unknown argument: %s", a)
		}
	}
	return opts, nil
}

func selectSteps(mode string, opts options) ([]step, error) {
	all, ok := modes[mode]
	if !ok {
		return nil, fmt.Errorf("unknown mode %s", mode)
	}
	known := map[string]bool{}
	for _, s := range all {
		known[s.name] = true
	}
	knownNames := make([]string, 0, len(all))
	for _, s := range all {
		knownNames = append(knownNames, s.name)
	}
	validateNames := func(names []string, flag string) error {
		for _, name := range names {
			if !known[name] {
				return fmt.Errorf("%s: unknown step %q (known: %s)", flag, name, strings.Join(knownNames, ", "))
			}
		}
		return nil
	}
	if len(opts.only) > 0 {
		if err := validateNames(opts.only, "--only"); err != nil {
			return nil, err
		}
	}
	if err := validateNames(opts.skip, "--skip"); err != nil {
		return nil, err
	}
	selected := all
	if len(opts.only) > 0 {
		onlySet := map[string]bool{}
		for _, name := range opts.only {
			onlySet[name] = true
		}
		var filtered []step
		for _, s := range selected {
			if onlySet[s.name] {
				filtered = append(filtered, s)
			}
		}
		selected = filtered
	}
	if len(opts.skip) > 0 {
		skipSet := map[string]bool{}
		for _, name := range opts.skip {
			skipSet[name] = true
		}
		var filtered []step
		for _, s := range selected {
			if !skipSet[s.name] {
				filtered = append(filtered, s)
			}
		}
		selected = filtered
	}
	return selected, nil
}
