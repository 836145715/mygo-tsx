import { MarketTerminalScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Brokerage trading desk where the watchlist switches tickers, updating the dual-series chart and live order ticket.",
    keywords: "market terminal trading brokerage stocks watchlist order ticket linechart stepper",
    whenToUse: [
      "Build high-density financial terminals pairing a live watchlist sidebar, multi-timeframe price chart, and validated order execution ticket.",
    ],
    code: `kit.Scaffold(kit.ScaffoldOptions{
\tEmbedded:     true,
\tSidebarWidth: ui.NewSignal[float32](196),
\tSidebar:      func() { kit.SidebarWith(nav, "Watchlist", kit.SidebarOptions{Borderless: true}, watchlistFn) },
\tTitleBar:     kit.TitleBarOptions{Embedded: true, Leading: symbolHeaderFn, Trailing: timeframeFn},
\tContent:      func() { kit.LineChart(points, series, kit.LineChartOptions{Height: 220}); kit.Stepper(shares, kit.NumberOptions{Min: 1, Max: 500}) },
})`,
    api: [],
    keyboard: [],
    accessibility: "Individual brokerage terminal with watchlist ticker buttons, portfolio positions and orders tables, timeframe segmented control and labelled order ticket fields.",
    related: ["Metrics dashboard", "Plan & billing", "UIArc LineChart"],
  },
  () => <MarketTerminalScreen />
);
