package compiler

import (
	"crypto/sha256"
	"encoding/hex"
	"sort"
	"strings"
)

// componentSegment is one top-level exported component declaration discovered
// in a TS/TSX module source. Component metadata in the HMR artifact is derived
// from these stable lexical segments (not from runtime Function.prototype
// toString): the component hash is the segment hash and initHash hashes the
// module source outside all component segments.
type componentSegment struct {
	name  string
	start int
	end   int
}

func shortContentHash(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])[:16]
}

func isIdentStart(b byte) bool {
	return (b >= 'a' && b <= 'z') || (b >= 'A' && b <= 'Z') || b == '_' || b == '$'
}

func isIdentPart(b byte) bool {
	return isIdentStart(b) || (b >= '0' && b <= '9')
}

func isComponentName(name string) bool {
	if name == "default" {
		return true
	}
	if name == "" || !isIdentStart(name[0]) {
		return false
	}
	if strings.HasPrefix(name, "__hmr_") || strings.HasPrefix(name, "__mygo") {
		return false
	}
	c := name[0]
	return c >= 'A' && c <= 'Z'
}

func skipLineComment(src string, i int) int {
	for i < len(src) && src[i] != '\n' {
		i++
	}
	return i
}

func skipBlockComment(src string, i int) int {
	i += 2
	for i+1 < len(src) {
		if src[i] == '*' && src[i+1] == '/' {
			return i + 2
		}
		i++
	}
	return len(src)
}

func skipQuoted(src string, i int, quote byte) int {
	i++
	for i < len(src) {
		if src[i] == '\\' {
			i += 2
			continue
		}
		if src[i] == quote {
			return i + 1
		}
		if src[i] == '\n' && quote != '`' {
			return i + 1
		}
		i++
	}
	return len(src)
}

func skipTemplateExpr(src string, i int) int {
	depth := 1
	for i < len(src) {
		c := src[i]
		switch {
		case c == '/' && i+1 < len(src) && src[i+1] == '/':
			i = skipLineComment(src, i+2)
		case c == '/' && i+1 < len(src) && src[i+1] == '*':
			i = skipBlockComment(src, i)
		case c == '\'' || c == '"':
			i = skipQuoted(src, i, c)
		case c == '`':
			i = skipTemplate(src, i)
		case c == '{':
			depth++
			i++
		case c == '}':
			depth--
			i++
			if depth == 0 {
				return i
			}
		default:
			i++
		}
	}
	return len(src)
}

func skipTemplate(src string, i int) int {
	i++ // opening backtick
	for i < len(src) {
		c := src[i]
		if c == '\\' {
			i += 2
			continue
		}
		if c == '`' {
			return i + 1
		}
		if c == '$' && i+1 < len(src) && src[i+1] == '{' {
			i = skipTemplateExpr(src, i+2)
			continue
		}
		i++
	}
	return len(src)
}

func skipTrivia(src string, i int) int {
	for i < len(src) {
		c := src[i]
		if c == ' ' || c == '\t' || c == '\r' || c == '\n' {
			i++
			continue
		}
		if c == '/' && i+1 < len(src) && src[i+1] == '/' {
			i = skipLineComment(src, i+2)
			continue
		}
		if c == '/' && i+1 < len(src) && src[i+1] == '*' {
			i = skipBlockComment(src, i)
			continue
		}
		break
	}
	return i
}

func readIdentifier(src string, i int) (string, int) {
	if i >= len(src) || !isIdentStart(src[i]) {
		return "", i
	}
	start := i
	i++
	for i < len(src) && isIdentPart(src[i]) {
		i++
	}
	return src[start:i], i
}

func hasWordAt(src string, i int, word string) bool {
	if i+len(word) > len(src) || src[i:i+len(word)] != word {
		return false
	}
	if i > 0 && isIdentPart(src[i-1]) {
		return false
	}
	if i+len(word) < len(src) && isIdentPart(src[i+len(word)]) {
		return false
	}
	return true
}

// findBalancedFrom finds the matching closing delimiter for src[open] where
// open/close are a delimiter pair, skipping strings, templates and comments.
func findBalancedFrom(src string, open int, openCh, closeCh byte) int {
	depth := 0
	for i := open; i < len(src); i++ {
		c := src[i]
		switch {
		case c == '/' && i+1 < len(src) && src[i+1] == '/':
			i = skipLineComment(src, i+2) - 1
		case c == '/' && i+1 < len(src) && src[i+1] == '*':
			i = skipBlockComment(src, i) - 1
		case c == '\'' || c == '"':
			i = skipQuoted(src, i, c) - 1
		case c == '`':
			i = skipTemplate(src, i) - 1
		case c == openCh:
			depth++
		case c == closeCh:
			depth--
			if depth == 0 {
				return i
			}
		}
	}
	return -1
}

// findFunctionBodyEnd parses a function declaration starting at the 'function'
// keyword position and returns the index just past its closing body brace.
func findFunctionBodyEnd(src string, fnPos int) int {
	i := fnPos + len("function")
	i = skipTrivia(src, i)
	if i < len(src) && src[i] == '*' {
		i = skipTrivia(src, i+1)
	}
	if i < len(src) && isIdentStart(src[i]) {
		_, i = readIdentifier(src, i)
	}
	i = skipTrivia(src, i)
	// Optional TypeScript generics before parameters.
	if i < len(src) && src[i] == '<' {
		if end := findBalancedFrom(src, i, '<', '>'); end >= 0 {
			i = skipTrivia(src, end+1)
		}
	}
	if i >= len(src) || src[i] != '(' {
		return -1
	}
	// Parameters can contain object type braces/types; find matching paren.
	paramEnd := findBalancedFrom(src, i, '(', ')')
	if paramEnd < 0 {
		return -1
	}
	i = skipTrivia(src, paramEnd+1)
	// Skip an optional return type annotation until the body '{'. Object
	// literal return types are rare for components; stop at the first '{'.
	// A '=>' before '{' does not occur in function declarations.
	for i < len(src) && src[i] != '{' {
		if src[i] == '\'' || src[i] == '"' {
			i = skipQuoted(src, i, src[i])
			continue
		}
		if src[i] == '`' {
			i = skipTemplate(src, i)
			continue
		}
		i++
	}
	if i >= len(src) || src[i] != '{' {
		return -1
	}
	bodyEnd := findBalancedFrom(src, i, '{', '}')
	if bodyEnd < 0 {
		return -1
	}
	return bodyEnd + 1
}

// findArrowConstEnd finds the end of an exported const/let/var declaration
// (through a top-level semicolon or before the next top-level export).
func findArrowConstEnd(src string, eqPos int) int {
	paren, brace, bracket := 0, 0, 0
	for i := eqPos + 1; i < len(src); i++ {
		c := src[i]
		switch {
		case c == '/' && i+1 < len(src) && src[i+1] == '/':
			i = skipLineComment(src, i+2) - 1
		case c == '/' && i+1 < len(src) && src[i+1] == '*':
			i = skipBlockComment(src, i) - 1
		case c == '\'' || c == '"':
			i = skipQuoted(src, i, c) - 1
		case c == '`':
			i = skipTemplate(src, i) - 1
		case c == '(':
			paren++
		case c == ')':
			if paren > 0 {
				paren--
			}
		case c == '{':
			brace++
		case c == '}':
			if brace > 0 {
				brace--
			}
		case c == '[':
			bracket++
		case c == ']':
			if bracket > 0 {
				bracket--
			}
		case c == ';' && paren == 0 && brace == 0 && bracket == 0:
			return i + 1
		}
		if paren == 0 && brace == 0 && bracket == 0 && c == '\n' {
			j := skipTrivia(src, i+1)
			if hasWordAt(src, j, "export") {
				return i
			}
		}
	}
	return len(src)
}

// parseExportComponent checks whether src[pos:] starts with a top-level
// exported component declaration (default/uppercase function or arrow const)
// and returns its name and source segment.
func parseExportComponent(src string, pos int) (componentSegment, bool) {
	i := pos + len("export")
	i = skipTrivia(src, i)
	isDefault := false
	if hasWordAt(src, i, "default") {
		isDefault = true
		i = skipTrivia(src, i+len("default"))
	}
	if hasWordAt(src, i, "declare") {
		i = skipTrivia(src, i+len("declare"))
	}
	if hasWordAt(src, i, "async") {
		i = skipTrivia(src, i+len("async"))
	}
	if hasWordAt(src, i, "function") {
		fnPos := i
		j := skipTrivia(src, i+len("function"))
		if j < len(src) && src[j] == '*' {
			j = skipTrivia(src, j+1)
		}
		name := ""
		if j < len(src) && isIdentStart(src[j]) {
			name, j = readIdentifier(src, j)
		}
		if isDefault {
			name = "default"
		}
		if !isComponentName(name) {
			return componentSegment{}, false
		}
		end := findFunctionBodyEnd(src, fnPos)
		if end < 0 {
			return componentSegment{}, false
		}
		return componentSegment{name: name, start: pos, end: end}, true
	}
	if isDefault {
		return componentSegment{}, false
	}
	if hasWordAt(src, i, "const") || hasWordAt(src, i, "let") || hasWordAt(src, i, "var") {
		kwLen := 5
		if src[i] == 'v' {
			kwLen = 3
		} else if src[i] == 'l' {
			kwLen = 3
		}
		j := skipTrivia(src, i+kwLen)
		name, next := readIdentifier(src, j)
		if !isComponentName(name) {
			return componentSegment{}, false
		}
		next = skipTrivia(src, next)
		if next >= len(src) || src[next] != '=' {
			return componentSegment{}, false
		}
		end := findArrowConstEnd(src, next)
		if end <= pos {
			return componentSegment{}, false
		}
		return componentSegment{name: name, start: pos, end: end}, true
	}
	return componentSegment{}, false
}

func scanComponentSegments(src string) []componentSegment {
	var out []componentSegment
	paren, brace, bracket := 0, 0, 0
	for i := 0; i < len(src); {
		c := src[i]
		switch {
		case c == '/' && i+1 < len(src) && src[i+1] == '/':
			i = skipLineComment(src, i+2)
		case c == '/' && i+1 < len(src) && src[i+1] == '*':
			i = skipBlockComment(src, i)
		case c == '\'' || c == '"':
			i = skipQuoted(src, i, c)
		case c == '`':
			i = skipTemplate(src, i)
		case c == '(':
			paren++
			i++
		case c == ')':
			if paren > 0 {
				paren--
			}
			i++
		case c == '[':
			bracket++
			i++
		case c == ']':
			if bracket > 0 {
				bracket--
			}
			i++
		case c == '{':
			brace++
			i++
		case c == '}':
			if brace > 0 {
				brace--
			}
			i++
		case brace == 0 && paren == 0 && bracket == 0 && isIdentStart(c):
			word, end := readIdentifier(src, i)
			if word == "export" {
				if seg, ok := parseExportComponent(src, i); ok {
					out = append(out, seg)
					i = seg.end
					continue
				}
			}
			i = end
		default:
			i++
		}
	}
	// Deduplicate by name keeping the last declaration occurrence.
	seen := map[string]int{}
	var unique []componentSegment
	for _, seg := range out {
		if idx, ok := seen[seg.name]; ok {
			unique[idx] = seg
		} else {
			seen[seg.name] = len(unique)
			unique = append(unique, seg)
		}
	}
	sort.Slice(unique, func(i, j int) bool { return unique[i].start < unique[j].start })
	return unique
}

// scanModuleComponents returns component export metadata (name -> hash of the
// declaration segment) and initHash (hash of all module source outside those
// component segments). Changing a component body changes only its component
// hash; changing imports/top-level code changes initHash and therefore every
// component signature in the module.
func scanModuleComponents(src string) (map[string]string, string) {
	segments := scanComponentSegments(src)
	components := make(map[string]string, len(segments))
	var outside strings.Builder
	last := 0
	for _, seg := range segments {
		if seg.start < last {
			continue
		}
		outside.WriteString(src[last:seg.start])
		components[seg.name] = shortContentHash(src[seg.start:seg.end])
		last = seg.end
	}
	outside.WriteString(src[last:])
	return components, shortContentHash(outside.String())
}
