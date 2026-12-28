import { Column, Text } from "@mygo-tsx/core";
import { Palette, ThemeProvider, createAppearance } from "mygoui-tsx";
import { CONTROL_PAGES } from "./pages/controls";
import { createGallerySignals } from "./signals";

// Component lab entry used by the headless Go tests: builds the real gallery
// component pages with @mygo-tsx/cli and mounts one page per MountOptions.Props
// ("page" id) so every component gets its own interaction/cleanup regression.
export default function Lab(props: any = {}) {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const signals = createGallerySignals();
  const pageId = String(props.page || "input");
  const page = CONTROL_PAGES[pageId];
  const t = () => Palette(app.dark.get(), app.accent.get());
  return (
    <ThemeProvider appearance={app}>
      <Column
        label="lab-root"
        style={() => ({
          w: "fill",
          h: "fill",
          minW: 0,
          minH: 0,
          p: 16,
          gap: 8,
          bg: t().background,
        })}
      >
        {page ? page.Preview({ signals, app }) : <Text>unknown page</Text>}
      </Column>
    </ThemeProvider>
  );
}
