package drift

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestScanMarkdownLinksIgnoresCode(t *testing.T) {
	md := strings.Join([]string{
		"# Title",
		"[good](./docs/a.md) and [anchor](#title) and [web](https://example.com/x)",
		"`[inline](./ignored.md)`",
		"",
		"```md",
		"[fenced](./also-ignored.md)",
		"```",
		"[image](./docs/a.md) ![pic](./docs/a.md)",
		`[ref]: ./docs/a.md "title"`,
	}, "\n")
	links := ScanMarkdownLinks(md)
	targets := make([]string, 0, len(links))
	for _, link := range links {
		targets = append(targets, link.Target)
	}
	want := []string{
		"./docs/a.md",
		"#title",
		"https://example.com/x",
		"./docs/a.md",
		"./docs/a.md",
		"./docs/a.md",
	}
	if !reflect.DeepEqual(targets, want) {
		t.Fatalf("targets = %#v, want %#v", targets, want)
	}
}

func TestFindBrokenMarkdownLinks(t *testing.T) {
	root := t.TempDir()
	if err := os.MkdirAll(filepath.Join(root, "docs"), 0o755); err != nil {
		t.Fatal(err)
	}
	write := func(rel, text string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(root, filepath.FromSlash(rel)), []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("README.md", "# Root\n\n[ok](./docs/a.md)\n[web](https://example.com)\n")
	write("docs/a.md", strings.Join([]string{
		"[missing](./nope.md)",
		"[case](./A.md)",
		"[valid](./a.md#section)",
		"`[inline](./nope-inline.md)`",
		"[ref]: ./nope-ref.md",
	}, "\n"))
	broken := FindBrokenMarkdownLinks(root, []string{"README.md", "docs/a.md"})
	if len(broken) != 3 {
		t.Fatalf("broken = %#v", broken)
	}
	got := make([]string, 0, len(broken))
	for _, b := range broken {
		got = append(got, b.File+":"+itoa(b.Line)+":"+b.Target)
	}
	want := []string{"docs/a.md:1:./nope.md", "docs/a.md:2:./A.md", "docs/a.md:5:./nope-ref.md"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("broken keys = %#v, want %#v", got, want)
	}
	if broken[1].Reason != `case mismatch (found "a.md", expected "A.md")` && broken[1].Reason != "missing" {
		t.Fatalf("case mismatch reason = %q", broken[1].Reason)
	}
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	var digits []byte
	for n > 0 {
		digits = append([]byte{byte('0' + n%10)}, digits...)
		n /= 10
	}
	return string(digits)
}

func TestResolveMarkdownTarget(t *testing.T) {
	if got := ResolveMarkdownTarget("/repo", "docs/x.md", "#anchor"); got != nil {
		t.Fatalf("anchor resolved to %+v", got)
	}
	if got := ResolveMarkdownTarget("/repo", "docs/x.md", "https://example.com"); got != nil {
		t.Fatalf("https resolved to %+v", got)
	}
	if got := ResolveMarkdownTarget("/repo", "docs/x.md", "mailto:a@b.c"); got != nil {
		t.Fatalf("mailto resolved to %+v", got)
	}
	res := ResolveMarkdownTarget("/repo", "docs/x.md", "../README.md?x=1#top")
	if res == nil {
		t.Fatal("relative link did not resolve")
	}
	if res.Target != "../README.md" {
		t.Fatalf("target = %q", res.Target)
	}
	if filepath.Base(res.Abs) != "README.md" {
		t.Fatalf("abs basename = %q", filepath.Base(res.Abs))
	}
}
