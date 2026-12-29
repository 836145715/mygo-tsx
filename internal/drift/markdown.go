package drift

import (
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// MarkdownLink is a link target found in a Markdown file.
type MarkdownLink struct {
	Line   int
	Target string
}

// BrokenMarkdownLink describes a relative link whose target does not exist.
type BrokenMarkdownLink struct {
	File     string
	Line     int
	Target   string
	Resolved string
	Reason   string
}

var (
	markdownFenceCloseRE = regexp.MustCompile("^\\s*(`{3,}|~{3,})\\s*$")
	markdownFenceOpenRE  = regexp.MustCompile("^\\s*(`{3,}|~{3,})")
	markdownRefDefRE     = regexp.MustCompile(`(?m)^[ \t]{0,3}\[[^\]]+\]:[ \t]*(?:<([^>\n]+)>|([^\s]+))`)
	markdownSchemeRE     = regexp.MustCompile(`^[a-z][a-z0-9+.-]*:`)
	markdownSchemeFoldRE = regexp.MustCompile(`(?i)^[a-z][a-z0-9+.-]*:`)
)

// MaskMarkdownCode replaces fenced code blocks and inline code spans with
// spaces while preserving newlines and byte offsets.
func MaskMarkdownCode(text string) string {
	lines := strings.Split(text, "\n")
	fenceChar := byte(0)
	fenceLen := 0
	out := make([]string, len(lines))
	for i, line := range lines {
		if fenceLen > 0 {
			if m := markdownFenceCloseRE.FindStringSubmatch(line); m != nil && m[1][0] == fenceChar && len(m[1]) >= fenceLen {
				fenceLen = 0
			}
			out[i] = strings.Repeat(" ", len(line))
			continue
		}
		if m := markdownFenceOpenRE.FindStringSubmatch(line); m != nil {
			fenceChar = m[1][0]
			fenceLen = len(m[1])
			out[i] = strings.Repeat(" ", len(line))
			continue
		}
		out[i] = maskInlineCode(line)
	}
	return strings.Join(out, "\n")
}

// maskInlineCode replaces `code` spans with spaces, matching the JS regex
// /(`+)([^`\n]*?)\1/g without needing backreferences.
func maskInlineCode(line string) string {
	bytes := []byte(line)
	out := []byte(line)
	i := 0
	for i < len(bytes) {
		if bytes[i] != '`' {
			i++
			continue
		}
		start := i
		n := 0
		for start+n < len(bytes) && bytes[start+n] == '`' {
			n++
		}
		j := start + n
		for j < len(bytes) && bytes[j] != '`' {
			j++
		}
		if j < len(bytes) {
			cnt := 0
			for j+cnt < len(bytes) && bytes[j+cnt] == '`' {
				cnt++
			}
			if cnt >= n {
				end := j + n
				for k := start; k < end; k++ {
					out[k] = ' '
				}
				i = end
				continue
			}
		}
		i = start + 1
	}
	return string(out)
}

// ScanMarkdownLinks returns every Markdown link (inline, image and reference
// definition) with its 1-based line number. Links inside code are ignored.
func ScanMarkdownLinks(text string) []MarkdownLink {
	masked := MaskMarkdownCode(text)
	var links []MarkdownLink
	line := 1
	i := 0
outer:
	for i < len(masked) {
		ch := masked[i]
		if ch == '\n' {
			line++
			i++
			continue
		}
		isImage := ch == '!' && i+1 < len(masked) && masked[i+1] == '['
		if ch == '[' || isImage {
			startLine := line
			j := i + 1
			if isImage {
				j = i + 2
			}
			depth := 1
			for j < len(masked) && depth > 0 {
				if masked[j] == '\\' {
					j += 2
					continue
				}
				if masked[j] == '[' {
					depth++
				} else if masked[j] == ']' {
					depth--
				}
				if depth == 0 {
					break
				}
				j++
			}
			if depth == 0 && j+1 < len(masked) && masked[j+1] == '(' {
				k := j + 2
				for k < len(masked) && isMarkdownSpace(masked[k]) {
					k++
				}
				if k < len(masked) && masked[k] == '<' {
					m := k + 1
					for m < len(masked) && masked[m] != '>' && masked[m] != '\n' {
						m++
					}
					if m < len(masked) && masked[m] == '>' {
						target := strings.TrimSpace(masked[k+1 : m])
						end := m + 1
						for end < len(masked) && isMarkdownSpace(masked[end]) {
							end++
						}
						if end < len(masked) && masked[end] == ')' {
							links = append(links, MarkdownLink{Line: startLine, Target: target})
							i = end + 1
							continue outer
						}
					}
				} else {
					parens := 1
					m := k
					for m < len(masked) {
						c := masked[m]
						if c == '\\' {
							m += 2
							continue
						}
						if c == '(' {
							parens++
						} else if c == ')' {
							parens--
							if parens == 0 {
								break
							}
						} else if isMarkdownSpace(c) {
							break
						}
						m++
					}
					sliceEnd := m
					if sliceEnd > len(masked) {
						sliceEnd = len(masked)
					}
					kClamped := k
					if kClamped > len(masked) {
						kClamped = len(masked)
					}
					target := masked[kClamped:sliceEnd]
					stop := -1
					if m < len(masked) && masked[m] == ')' {
						stop = m
					} else if m < len(masked) {
						if close := strings.IndexByte(masked[m:], ')'); close >= 0 {
							stop = m + close
						}
					}
					if stop >= 0 && stop < len(masked) && masked[stop] == ')' {
						newlines := strings.Count(masked[i:stop+1], "\n")
						links = append(links, MarkdownLink{Line: startLine, Target: strings.TrimSpace(target)})
						line += newlines
						i = stop + 1
						continue outer
					}
				}
			}
		}
		i++
	}

	lineAt := func(idx int) int {
		return strings.Count(masked[:idx], "\n") + 1
	}
	for _, match := range markdownRefDefRE.FindAllStringSubmatchIndex(masked, -1) {
		target := ""
		if match[2] >= 0 {
			target = masked[match[2]:match[3]]
		} else if match[4] >= 0 {
			target = masked[match[4]:match[5]]
		}
		target = strings.TrimSpace(target)
		if target == "" {
			continue
		}
		links = append(links, MarkdownLink{Line: lineAt(match[0]), Target: target})
	}
	sort.SliceStable(links, func(a, b int) bool { return links[a].Line < links[b].Line })
	return links
}

func isMarkdownSpace(b byte) bool {
	switch b {
	case ' ', '\t', '\n', '\r', '\f', '\v':
		return true
	}
	return false
}

// ResolvedMarkdownTarget is the filesystem location a relative Markdown link
// points to.
type ResolvedMarkdownTarget struct {
	Target string
	Abs    string
}

// ResolveMarkdownTarget resolves a relative Markdown link target against the
// containing file. Anchors, external schemes and root-absolute links return nil.
func ResolveMarkdownTarget(rootDir, fileRel, rawTarget string) *ResolvedMarkdownTarget {
	target := strings.TrimSpace(rawTarget)
	if target == "" {
		return nil
	}
	if strings.HasPrefix(target, "<") && strings.HasSuffix(target, ">") {
		target = strings.TrimSpace(target[1 : len(target)-1])
	}
	if target == "" {
		return nil
	}
	if strings.HasPrefix(target, "#") {
		return nil
	}
	if markdownSchemeRE.MatchString(target) || markdownSchemeFoldRE.MatchString(target) {
		return nil
	}
	if strings.HasPrefix(target, "//") || strings.HasPrefix(target, "/") {
		return nil
	}
	if hash := strings.IndexByte(target, '#'); hash >= 0 {
		target = target[:hash]
	}
	if query := strings.IndexByte(target, '?'); query >= 0 {
		target = target[:query]
	}
	if target == "" {
		return nil
	}
	decoded := target
	if unescaped, err := url.PathUnescape(target); err == nil {
		decoded = unescaped
	}
	abs := filepath.Clean(filepath.Join(rootDir, filepath.Dir(filepath.FromSlash(fileRel)), filepath.FromSlash(decoded)))
	return &ResolvedMarkdownTarget{Target: decoded, Abs: abs}
}

// PathExistsExact reports whether absPath exists, checking path segments for
// exact case matches so case-only drift is detected on case-insensitive
// filesystems as well.
func PathExistsExact(rootDir, absPath string) (ok bool, reason string) {
	if _, err := os.Stat(absPath); err != nil {
		if os.IsNotExist(err) {
			return false, "missing"
		}
		return false, "missing"
	}
	rel, err := filepath.Rel(rootDir, absPath)
	if err != nil {
		return true, ""
	}
	if rel == "" || rel == "." {
		return true, ""
	}
	if rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) || filepath.IsAbs(rel) {
		return true, ""
	}
	parts := strings.Split(rel, string(filepath.Separator))
	cur := rootDir
	for _, part := range parts {
		if part == "" || part == "." {
			continue
		}
		entries, err := os.ReadDir(cur)
		if err != nil {
			return false, "unreadable parent directory"
		}
		found := false
		var ci string
		for _, entry := range entries {
			name := entry.Name()
			if name == part {
				found = true
				break
			}
			if ci == "" && strings.EqualFold(name, part) {
				ci = name
			}
		}
		if !found {
			if ci != "" {
				return false, fmt.Sprintf("case mismatch (found %q, expected %q)", ci, part)
			}
			return false, "missing"
		}
		cur = filepath.Join(cur, part)
	}
	return true, ""
}

// CollectMarkdownFiles returns README.md (if present) and all docs/**/*.md
// files as slash-separated paths relative to rootDir, sorted by name.
func CollectMarkdownFiles(rootDir string) []string {
	var files []string
	if st, err := os.Stat(filepath.Join(rootDir, "README.md")); err == nil && !st.IsDir() {
		files = append(files, "README.md")
	}
	docsDir := filepath.Join(rootDir, "docs")
	var walk func(absDir string)
	walk = func(absDir string) {
		entries, err := os.ReadDir(absDir)
		if err != nil {
			return
		}
		sort.Slice(entries, func(i, j int) bool { return entries[i].Name() < entries[j].Name() })
		for _, entry := range entries {
			name := entry.Name()
			if name == "node_modules" || name == ".git" {
				continue
			}
			abs := filepath.Join(absDir, name)
			if entry.IsDir() {
				walk(abs)
				continue
			}
			if strings.HasSuffix(name, ".md") {
				rel, err := filepath.Rel(rootDir, abs)
				if err != nil {
					continue
				}
				files = append(files, filepath.ToSlash(rel))
			}
		}
	}
	walk(docsDir)
	return files
}

// FindBrokenMarkdownLinks checks relative links in the given files.
func FindBrokenMarkdownLinks(rootDir string, files []string) []BrokenMarkdownLink {
	if files == nil {
		files = CollectMarkdownFiles(rootDir)
	}
	var broken []BrokenMarkdownLink
	for _, fileRel := range files {
		abs := filepath.Join(rootDir, filepath.FromSlash(fileRel))
		data, err := os.ReadFile(abs)
		if err != nil {
			continue
		}
		for _, link := range ScanMarkdownLinks(string(data)) {
			resolved := ResolveMarkdownTarget(rootDir, fileRel, link.Target)
			if resolved == nil {
				continue
			}
			if ok, reason := PathExistsExact(rootDir, resolved.Abs); !ok {
				rel, err := filepath.Rel(rootDir, resolved.Abs)
				if err != nil {
					rel = resolved.Abs
				}
				broken = append(broken, BrokenMarkdownLink{
					File:     fileRel,
					Line:     link.Line,
					Target:   link.Target,
					Resolved: filepath.ToSlash(rel),
					Reason:   reason,
				})
			}
		}
	}
	return broken
}
