# examples/custom-theme

Minimal third-party theme and motion example built **only** on `@mygo-tsx/core`
(no `mygoui-tsx` imports):

- `src/theme.tsx` — its own `createContext` token context, `ThemeProvider`/`ThemeScope`, custom token palettes, and reusable custom `animate` spring/duration tokens; maps tokens to core's native `ThemeProvider` palette and `tokens`.
- `src/session.tsx` — an additional generic `createContext`/`useContext` value.
- `src/components.tsx` — custom styled components (`Panel`, `AccentButton`, `TokenSwatch`, `ThemeSummary`, `ClickMeter`, `MotionShowcase`).
- `src/ui.tsx` — interactive app combining theme/accent switching, nested `ThemeScope`, Context clicks, and custom spring/duration animations.
- `customtheme_test.go` — asserts the example sources import only `@mygo-tsx/core`/relative modules, then drives the example headlessly via `ui.NewTester` (token pixels, scope overrides, Context updates, animation settle).

## Run / verify

```sh
CGO_ENABLED=0 go run ./examples/custom-theme
CGO_ENABLED=0 go test ./examples/custom-theme -count=1 -v
CGO_ENABLED=0 go build ./examples/custom-theme
```

The example uses the same embedded-TSX `quickstart` host and Go-only toolchain
as `examples/counter`; see [`examples/counter/README.md`](../counter/README.md)
for build and `MYGO_TSX_UI` details.
