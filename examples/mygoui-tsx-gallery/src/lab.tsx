import { Column, Text } from "@mygo-tsx/core";
import { themedTokens, ThemeProvider, createAppearance } from "mygoui-tsx";
import { CONTROL_PAGES } from "./pages/controls";
import { UIARC_PAGES } from "./pages/uiarc";
import { createGallerySignals } from "./signals";

// Component lab entry used by the headless Go tests: builds the real gallery
// component pages with the Go CLI (`cmd/mygotsx`) and mounts one page per MountOptions.Props
// ("page" id) so every component gets its own interaction/cleanup regression.
export default function Lab(props: any = {}) {
  const app = createAppearance({ dark: false, accent: "Violet" });
  const signals = createGallerySignals();
  const rawPage = String(props.page || "input");
  const uiarcPage =
    rawPage.startsWith("uiarc/") || rawPage.startsWith("uiarc:")
      ? rawPage.slice(6)
      : null;
  const pageId = uiarcPage ?? rawPage;
  const page =
    uiarcPage !== null
      ? UIARC_PAGES[uiarcPage]
      : CONTROL_PAGES[pageId] || UIARC_PAGES[pageId];
  const t = () => themedTokens(app);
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
        {page ? page.Preview({ signals, app, section: uiarcPage !== null ? "uiarc" : "headless" }) : <Text>unknown page</Text>}
      </Column>
    </ThemeProvider>
  );
}
