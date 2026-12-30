package drift

import (
	"fmt"
	"strings"
)

// Result is the outcome of one drift check.
type Result struct {
	Name    string
	OK      bool
	Summary string
	Issues  []string
}

// RunAll executes every read-only drift check and prints per-check PASS/FAIL
// lines and a summary through log.
func RunAll(rootDir string, log func(string)) []Result {
	var results []Result
	record := func(name string, issues []string, summary string) {
		results = append(results, Result{Name: name, OK: len(issues) == 0, Summary: summary, Issues: issues})
	}

	{
		coreIssues := CheckCoreVirtual(rootDir)
		summary := "runtime/*_virtual.js in sync"
		if len(coreIssues) > 0 {
			summary = "out of sync"
		}
		record("core-virtual", coreIssues, summary)
	}

	{
		issues, summary := CheckTypedBindings(rootDir)
		if summary == "" {
			summary = "checked"
		}
		record("typed-bindings", issues, summary)
	}

	{
		issues, summary := CheckComponentgen(rootDir)
		if summary == "" {
			summary = "checked"
		}
		record("componentgen", issues, summary)
	}

	{
		info := CollectVersionInfo(rootDir)
		issues := append(ValidateVersionSet(info.Engine, info.Protocol), info.Notes...)
		engineVal := ""
		if len(info.Engine) > 0 {
			engineVal = info.Engine[0].Value
		}
		protocolVal := ""
		if len(info.Protocol) > 0 {
			protocolVal = info.Protocol[0].Value
		}
		summary := fmt.Sprintf("%s (protocol %s)", engineVal, protocolVal)
		if len(issues) > 0 {
			summary = "inconsistent"
		}
		record("versions", issues, summary)
	}

	{
		issues, summary, _ := CheckGalleryCatalog(rootDir)
		if summary == "" {
			summary = "checked"
		}
		record("gallery-catalog", issues, summary)
	}

	{
		issues, summary := CheckBridge(rootDir)
		if summary == "" {
			summary = "out of sync"
		}
		record("bridge", issues, summary)
	}

	{
		issues, summary := CheckStylegen(rootDir)
		if summary == "" {
			summary = "checked"
		}
		record("stylegen", issues, summary)
	}

	{
		issues, summary := CheckNativegen(rootDir)
		if summary == "" {
			summary = "out of sync"
		}
		record("nativegen", issues, summary)
	}

	{
		issues, summary := CheckPackageExportParity(rootDir, PackageExportParityConfig)
		if len(issues) > 0 {
			summary = "source/.d.ts mismatch"
		} else if summary == "" {
			summary = "checked"
		}
		record("export-parity", issues, summary)
	}

	{
		issues, summary := CheckDecoupling(rootDir)
		if summary == "" {
			summary = "checked"
		}
		record("decoupling", issues, summary)
	}

	{
		files := CollectMarkdownFiles(rootDir)
		broken := FindBrokenMarkdownLinks(rootDir, files)
		details := make([]string, 0, len(broken))
		for _, b := range broken {
			details = append(details, fmt.Sprintf("%s:%d: %s -> %s (%s)", b.File, b.Line, b.Target, b.Resolved, b.Reason))
		}
		summary := fmt.Sprintf("%d markdown files, 0 broken", len(files))
		if len(details) > 0 {
			summary = fmt.Sprintf("%d broken", len(details))
		}
		record("markdown-links", details, summary)
	}

	if log != nil {
		for _, r := range results {
			status := "FAIL"
			if r.OK {
				status = "PASS"
			}
			log(fmt.Sprintf("%-16s %s  %s", r.Name, status, r.Summary))
			for _, issue := range r.Issues {
				for _, line := range strings.Split(issue, "\n") {
					log("  - " + line)
				}
			}
		}
		failed := 0
		for _, r := range results {
			if !r.OK {
				failed++
			}
		}
		summary := fmt.Sprintf("\ndrift check: %d/%d passed", len(results)-failed, len(results))
		if failed > 0 {
			summary += fmt.Sprintf(", %d failed", failed)
		}
		log(summary)
	}
	return results
}
