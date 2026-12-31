package visualaccept

import "testing"

func TestComparableTextsDropsVersionOnlyEditorValues(t *testing.T) {
	m := Meta{
		Texts: []string{"Field", "secret", "••••••", "Visible note"},
		Access: []Access{
			{Role: "9", Name: "Field", Value: "secret"},
		},
	}
	got := comparableTexts(m)
	want := []string{"Field", "Visible note"}
	if len(got) != len(want) {
		t.Fatalf("comparableTexts = %q, want %q", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("comparableTexts = %q, want %q", got, want)
		}
	}
	if maskedPasswordText("•••• x") || maskedPasswordText("") {
		t.Fatalf("non-mask text detected as masked password")
	}
}
