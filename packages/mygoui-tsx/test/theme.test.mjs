import {
  Palette,
  NeutralScale,
  Radii,
  ControlHeights,
  TypeScale,
  Spacing,
  IconSizes,
  FocusRing,
  oklch,
  alpha,
  mix,
  mixOklab,
  nativePalette,
  Accents,
} from "../src/theme.ts";
import {
  activateAppearance,
  createAppearance,
  markNativeTheme,
  themedTokens,
} from "../src/appearance.ts";

function parseHex(h) {
  const s = h.replace(/^#/, "");
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
    s.length === 8 ? parseInt(s.slice(6, 8), 16) : 255,
  ];
}

function near(actual, expected, tol = 1) {
  const a = parseHex(actual);
  const e = Array.isArray(expected) ? expected : parseHex(expected);
  for (let i = 0; i < e.length; i++) {
    if (Math.abs(a[i] - e[i]) > tol) {
      throw new Error(`color ${actual} (${a}) != ${e} (${e}) at channel ${i}`);
    }
  }
}

// Scales and typography mirror mygoui uiarc.
if (NeutralScale.length !== 12) throw new Error("neutral scale length");
if (Radii.control !== 18 || Radii.panel !== 26 || Radii.badge !== 6 || Radii.pill !== 9999) {
  throw new Error("radius tokens drifted");
}
if (ControlHeights.small !== 36 || ControlHeights.medium !== 44 || ControlHeights.large !== 50) {
  throw new Error("control heights drifted");
}
if (TypeScale.xs !== 12 || TypeScale.base !== 16 || TypeScale.xl5 !== 72) throw new Error("type scale drifted");
if (Spacing.md !== 8 || Spacing.xl !== 16 || Spacing.xl4 !== 32) throw new Error("spacing scale drifted");
if (IconSizes.sm !== 14 || IconSizes.md !== 16 || IconSizes.xl2 !== 24) throw new Error("icon sizes drifted");
if (FocusRing.width !== 2 || FocusRing.offset !== 2) throw new Error("focus ring tokens drifted");
if (Accents.length !== 8) throw new Error("accent list");

// Color math matches CSS / MyGo semantics.
near(oklch(1, 0, 0), "#ffffff", 0);
if (!/^#[0-9a-f]{6}$/.test(oklch(0.5, 0, 0))) throw new Error("oklch output");
near(mix("#000000", "#ffffff", 0.5), "#808080", 1);
// Same assertion as MyGo style TestMixOklab: red+blue in Oklab = 140,83,162.
near(mixOklab("#ff0000", "#0000ff", 0.5), [140, 83, 162], 1);
near(alpha("#7747ff", 0.13), [0x77, 0x47, 0xff, 33], 1);

// Light/dark palettes and accent tables.
const lightViolet = Palette(false, "Violet");
const darkBlue = Palette(true, "Blue");
if (lightViolet.accent !== "#7747ff") throw new Error("light Violet accent = " + lightViolet.accent);
if (darkBlue.accent !== "#6ba3ff") throw new Error("dark Blue accent = " + darkBlue.accent);
if (lightViolet.dark !== false || darkBlue.dark !== true) throw new Error("dark flags");
if (lightViolet.background.toLowerCase() !== "#ffffff") throw new Error("light background = " + lightViolet.background);
if (darkBlue.background === lightViolet.background) throw new Error("dark background equals light");
if (lightViolet.shadows.raised.length !== 2) throw new Error("light raised shadow layers");
if (lightViolet.success !== lightViolet.tones.green) throw new Error("success tone mapping");
if (lightViolet.danger !== lightViolet.tones.rose) throw new Error("danger tone mapping");
if (Palette(false, "Violet") !== lightViolet) throw new Error("palette cache identity");
if (lightViolet.spacing !== Spacing || lightViolet.icons !== IconSizes || lightViolet.focusRing !== FocusRing) {
  throw new Error("palette spacing/icon/focus ring tokens mismatch");
}

const pal = nativePalette(lightViolet);
if (pal.background !== lightViolet.background || pal.focusRingWidth !== 2 || pal.focusRingOffset !== 2) {
  throw new Error("native palette mapping: " + JSON.stringify(pal));
}
for (const key of ["background", "surface", "surfaceHover", "surfacePressed", "border", "borderStrong", "text", "textMuted", "accent", "accentText", "focus", "danger", "warning", "success"]) {
  if (typeof pal[key] !== "string" || !/^#[0-9a-f]{6,8}$/.test(pal[key])) {
    throw new Error("native palette key " + key + " = " + String(pal[key]));
  }
}

// Native theme tokens (inside ThemeProvider) follow the MyGo palette and
// resolve kernel colors without JS signal reads; standalone remains concrete.
{
  const app = createAppearance({ dark: false, accent: "Violet" });
  const before = themedTokens(app);
  if (before.foreground !== Palette(false, "Violet").foreground) {
    throw new Error("standalone themedTokens must return concrete palette colors");
  }
  activateAppearance(app);
  markNativeTheme(app);
  const t = themedTokens(app);
  if (t.foreground !== "text" || t.background !== "background" || t.accent !== "accent") {
    throw new Error("native token mapping drifted");
  }
  const concrete = Palette(false, "Violet");
  if (t.borderSubtle !== "ld:" + concrete.borderSubtle + ":" + Palette(true, "Violet").borderSubtle) {
    throw new Error("borderSubtle light/dark pair drifted: " + t.borderSubtle);
  }
  if (t.tones && typeof t.tones.violet !== "string") throw new Error("tone pair missing");
  if (!Array.isArray(t.shadows.raised) || t.shadows.raised.length !== 2) {
    throw new Error("shadows must resolve for current appearance");
  }
  // Color math accepts token names / ld pairs inside style getters and matches
  // the concrete palette result for the current light appearance.
  near(
    mix(t.foreground, t.background, 0.09),
    mix(concrete.foreground, concrete.background, 0.09),
    0
  );
  near(alpha(t.accent, 0.22), alpha(concrete.accent, 0.22), 0);
  // Keep the default active appearance for subsequent tests.
  activateAppearance(createAppearance());
}

console.log("mygoui-tsx theme tests passed");
