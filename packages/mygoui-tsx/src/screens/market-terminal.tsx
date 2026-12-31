import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";
import { UIArcButton } from "../uiarc/button";
import { UIArcDataTable } from "../uiarc/data-table";
import { UIArcLineChart } from "../uiarc/line-chart";
import { UIArcNumberField } from "../uiarc/number-field";
import { Badge } from "../components/badge";
import {
  KeyValue,
  PropertyList,
  ScreenAvatar,
  ScreenShell,
  ScreenSurface,
  SegmentedControl,
  Separator,
  SidebarHeading,
  SidebarItem,
  SplitLayout,
  StatCard,
  formatMoneyComma,
  useScreenKit,
  useScreenToasts,
  type CompositionBaseProps,
} from "./shared";

export interface MarketTerminalScreenProps extends CompositionBaseProps {}

interface MarketQuote {
  symbol: string;
  name: string;
  price: number;
  change: string;
  changePct: string;
  up: boolean;
  held: number;
  open: string;
  high: string;
  low: string;
  volume: string;
  mktCap: string;
  series: number[][];
}

interface MarketOrder {
  id: string;
  side: string;
  kind: string;
  symbol: string;
  shares: number;
  price: number;
  status: string;
}

const QUOTES: MarketQuote[] = [
  {
    symbol: "NVDA", name: "NVIDIA Corp.", price: 212.04, change: "+3.73", changePct: "+1.79%", up: true, held: 120,
    open: "208.10", high: "214.60", low: "207.42", volume: "134M", mktCap: "5.18T",
    series: [
      [208.1, 208.8, 209.4, 208.9, 210.2, 211.4, 210.8, 212.9, 214.1, 212.04],
      [198.4, 201.2, 200.5, 203.8, 206.1, 205.4, 208.2, 210.6, 209.8, 212.04],
      [184.0, 189.5, 186.2, 194.8, 199.1, 195.4, 203.2, 207.8, 209.4, 212.04],
      [148.2, 156.0, 162.4, 158.9, 171.2, 184.5, 179.0, 196.4, 205.1, 212.04],
      [121.0, 134.5, 142.8, 138.0, 159.4, 168.2, 181.6, 194.0, 202.5, 212.04],
    ],
  },
  {
    symbol: "AAPL", name: "Apple Inc.", price: 268.14, change: "-1.92", changePct: "-0.71%", up: false, held: 45,
    open: "270.06", high: "271.20", low: "266.85", volume: "48M", mktCap: "4.04T",
    series: [
      [270.1, 269.8, 270.4, 269.2, 268.9, 267.6, 268.4, 267.9, 268.3, 268.14],
      [271.8, 270.9, 272.1, 269.8, 268.5, 269.4, 268.2, 267.5, 268.6, 268.14],
      [258.4, 261.0, 264.2, 263.8, 267.1, 270.4, 272.2, 269.8, 269.0, 268.14],
      [232.0, 238.5, 245.1, 249.8, 254.0, 258.2, 261.9, 266.4, 271.0, 268.14],
      [212.4, 219.8, 226.1, 234.5, 241.0, 248.6, 255.2, 261.0, 269.4, 268.14],
    ],
  },
  {
    symbol: "MSFT", name: "Microsoft Corp.", price: 538.49, change: "+6.80", changePct: "+1.28%", up: true, held: 22,
    open: "531.69", high: "540.12", low: "530.40", volume: "24M", mktCap: "3.99T",
    series: [
      [531.7, 532.8, 534.1, 533.5, 535.2, 536.9, 536.1, 537.8, 539.2, 538.49],
      [521.4, 524.0, 526.8, 525.9, 529.4, 532.1, 531.8, 534.9, 536.2, 538.49],
      [502.0, 508.5, 514.2, 511.8, 519.0, 524.6, 528.1, 531.9, 535.4, 538.49],
      [468.2, 476.0, 484.5, 491.0, 498.4, 506.2, 514.8, 522.1, 531.0, 538.49],
      [429.0, 441.5, 455.2, 468.0, 479.4, 492.8, 504.1, 518.6, 529.4, 538.49],
    ],
  },
  {
    symbol: "AMZN", name: "Amazon.com Inc.", price: 240.70, change: "+4.16", changePct: "+1.76%", up: true, held: 35,
    open: "236.54", high: "241.90", low: "235.90", volume: "41M", mktCap: "2.56T",
    series: [
      [236.5, 237.2, 238.1, 237.8, 238.9, 239.6, 239.1, 240.2, 241.1, 240.70],
      [231.0, 233.4, 232.8, 235.1, 236.4, 237.9, 238.5, 239.2, 239.8, 240.70],
      [219.4, 222.8, 225.1, 224.0, 228.6, 231.4, 234.9, 237.2, 239.0, 240.70],
      [196.0, 202.4, 208.1, 212.5, 218.9, 224.2, 229.6, 234.0, 237.8, 240.70],
      [178.5, 186.2, 194.0, 201.8, 209.4, 217.2, 224.8, 231.0, 236.5, 240.70],
    ],
  },
  {
    symbol: "GOOGL", name: "Alphabet Inc.", price: 287.37, change: "+4.27", changePct: "+1.51%", up: true, held: 30,
    open: "283.10", high: "288.90", low: "282.40", volume: "29M", mktCap: "3.48T",
    series: [
      [283.1, 283.8, 284.5, 284.0, 285.2, 286.1, 285.7, 286.8, 287.9, 287.37],
      [276.4, 278.9, 280.1, 279.6, 281.8, 283.4, 284.2, 285.6, 286.4, 287.37],
      [262.0, 266.4, 269.8, 271.2, 274.9, 278.1, 281.4, 283.8, 285.9, 287.37],
      [228.5, 236.0, 244.2, 251.8, 258.4, 265.1, 271.9, 278.4, 283.2, 287.37],
      [194.0, 206.5, 218.2, 229.4, 241.0, 252.8, 264.1, 273.5, 281.0, 287.37],
    ],
  },
  {
    symbol: "META", name: "Meta Platforms", price: 742.60, change: "-6.29", changePct: "-0.84%", up: false, held: 12,
    open: "748.89", high: "751.40", low: "739.10", volume: "16M", mktCap: "1.88T",
    series: [
      [748.9, 747.8, 746.4, 747.1, 745.2, 744.0, 743.5, 742.1, 743.0, 742.60],
      [752.4, 750.1, 749.2, 747.8, 746.5, 745.1, 744.2, 743.8, 743.1, 742.60],
      [718.0, 726.4, 734.2, 741.8, 749.5, 754.0, 751.2, 747.8, 744.9, 742.60],
      [648.0, 664.2, 681.5, 698.0, 712.4, 728.6, 739.1, 748.2, 745.8, 742.60],
      [582.0, 608.4, 629.1, 652.0, 676.8, 698.4, 719.2, 736.0, 748.1, 742.60],
    ],
  },
  {
    symbol: "NFLX", name: "Netflix Inc.", price: 118.45, change: "+1.25", changePct: "+1.07%", up: true, held: 60,
    open: "117.20", high: "119.10", low: "116.85", volume: "21M", mktCap: "506B",
    series: [
      [117.2, 117.5, 117.8, 117.4, 117.9, 118.2, 118.0, 118.3, 118.6, 118.45],
      [114.8, 115.4, 115.9, 116.2, 116.8, 117.1, 117.5, 117.9, 118.2, 118.45],
      [109.2, 110.8, 112.1, 111.6, 113.4, 114.9, 116.0, 116.8, 117.6, 118.45],
      [96.4, 99.8, 102.5, 105.1, 107.8, 110.4, 112.9, 115.1, 116.9, 118.45],
      [84.0, 88.2, 92.6, 96.4, 100.8, 104.5, 108.9, 112.4, 115.8, 118.45],
    ],
  },
];

const TF_NAMES = ["1D", "5D", "1M", "6M", "1Y"];

/** Source market terminal: Individual brokerage desk (screens_dashboards.go). */
export function MarketTerminalScreen(props: MarketTerminalScreenProps = {}) {
  const { t } = useScreenKit();
  const toasts = useScreenToasts();
  const nav = signal("Trade");
  const activeSymbol = signal("NVDA");
  const collapsed = signal(false);
  const timeframe = signal(3);
  const side = signal(0);
  const orderType = signal(0);
  const shares = signal(10);
  const limitPrice = signal(212.04);
  const buyingPower = signal(24860.35);
  let orderSeq = 2;
  const orders = signal<MarketOrder[]>([
    { id: "ord-1", side: "Sell", kind: "Limit", symbol: "MSFT", shares: 4, price: 545.0, status: "Open" },
    { id: "ord-2", side: "Buy", kind: "Limit", symbol: "AAPL", shares: 15, price: 262.0, status: "Open" },
  ]);
  const holdings = signal<Record<string, number>>(
    QUOTES.reduce((acc, q) => {
      acc[q.symbol] = q.held;
      return acc;
    }, {} as Record<string, number>)
  );

  const findQuote = (sym: string): MarketQuote => QUOTES.find((q) => q.symbol === sym) || QUOTES[0];
  const selectTicker = (sym: string) => {
    const q = findQuote(sym);
    activeSymbol.set(q.symbol);
    limitPrice.set(q.price);
    nav.set("Trade");
  };
  const openOrders = (): MarketOrder[] => orders.get().filter((o) => o.status === "Open");
  const accountEquity = (): number => {
    let total = buyingPower.get();
    const h = holdings.get();
    for (const q of QUOTES) total += (h[q.symbol] || 0) * q.price;
    for (const o of orders.get()) {
      if (o.status !== "Open") continue;
      if (o.side === "Buy") total += o.shares * o.price;
      else total += o.shares * findQuote(o.symbol).price;
    }
    return total;
  };
  const calcExecPrice = (sym: string, ordType: number, lim: number): number => {
    const q = findQuote(sym);
    if (ordType === 1 && lim > 0) return lim;
    return q.price;
  };
  const execPrice = (): number => calcExecPrice(activeSymbol.get(), orderType.get(), limitPrice.get());
  const estTotal = (): number => shares.get() * execPrice();

  const cancelOrder = (ordId: string) => {
    const cur = orders.get().slice();
    const idx = cur.findIndex((x) => x.id === ordId && x.status === "Open");
    if (idx < 0) return;
    const canceled = { ...cur[idx], status: "Canceled" };
    cur[idx] = canceled;
    orders.set(cur);
    if (canceled.side === "Buy") {
      buyingPower.set(buyingPower.get() + canceled.shares * canceled.price);
    } else {
      holdings.set({ ...holdings.get(), [canceled.symbol]: (holdings.get()[canceled.symbol] || 0) + canceled.shares });
    }
    toasts.push("Canceled " + canceled.side + " " + canceled.symbol);
  };

  const fillLimitOrder = (ordId: string) => {
    const cur = orders.get().slice();
    const idx = cur.findIndex((x) => x.id === ordId && x.status === "Open");
    if (idx < 0) return;
    const ord = cur[idx];
    cur[idx] = { ...ord, status: "Filled" };
    orders.set(cur);
    if (ord.side === "Buy") {
      holdings.set({ ...holdings.get(), [ord.symbol]: (holdings.get()[ord.symbol] || 0) + ord.shares });
    } else {
      buyingPower.set(buyingPower.get() + ord.shares * ord.price);
    }
    toasts.push({
      title: `Filled ${ord.side} ${ord.shares} ${ord.symbol} @ $${ord.price.toFixed(2)}`,
      tone: "success",
    });
  };

  const placeOrder = () => {
    const verb = side.get() === 1 ? "Sell" : "Buy";
    const kind = orderType.get() === 1 ? "Limit" : "Market";
    const qty = Math.floor(shares.get());
    const sym = activeSymbol.get();
    const px = calcExecPrice(sym, orderType.get(), limitPrice.get());
    const total = qty * px;
    if (verb === "Buy") {
      if (total > buyingPower.get()) {
        toasts.push({
          title: `Insufficient buying power ($${formatMoneyComma(total)} needed)`,
          tone: "error",
        });
        return;
      }
      buyingPower.set(buyingPower.get() - total);
      if (kind === "Market") {
        holdings.set({ ...holdings.get(), [sym]: (holdings.get()[sym] || 0) + qty });
      }
    } else {
      const held = holdings.get()[sym] || 0;
      if (qty > held) {
        toasts.push({
          title: `Insufficient ${sym} shares (${held} held)`,
          tone: "error",
        });
        return;
      }
      holdings.set({ ...holdings.get(), [sym]: held - qty });
      if (kind === "Market") buyingPower.set(buyingPower.get() + total);
    }
    const status = kind === "Market" ? "Filled" : "Open";
    orderSeq += 1;
    orders.set([
      { id: `ord-${orderSeq}`, side: verb, kind, symbol: sym, shares: qty, price: px, status },
      ...orders.get(),
    ]);
    toasts.push({
      title: `${verb} ${qty} ${sym} (${kind} @ $${px.toFixed(2)} · ${status})`,
      tone: "success",
    });
  };

  const holdingCount = () => Object.values(holdings.get()).filter((v) => v > 0).length;

  return (
    <ScreenShell
      label={props.label}
      style={props.style}
      height={680}
      sidebarWidth={196}
      sidebarLimits={{ firstMin: 160, firstMax: 240, secondMin: 260 }}
      collapseSignal={collapsed}
      toggleLabel="Toggle market sidebar"
      brandIcon="Briefcase"
      brandName="Individual"
      scrollContent
      scrollLabel="Market workspace"
      contentPadding={0}
      contentGap={0}
      toasts={toasts}
      titleLeading={
        <Text style={() => ({ fg: t().foreground, fontSize: 13.5, fontWeight: 500, noWrap: true })}>
          {() => {
            const q = findQuote(activeSymbol.get());
            return `${q.symbol} · ${q.name}`;
          }}
        </Text>
      }
      trailing={
        <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, noWrap: true })}>
          NASDAQ · Market open
        </Text>
      }
      sidebar={
        <>
          <Column style={{ w: "fill", p: 10, px: 12, gap: 8 }}>
            <Column style={{ gap: 1 }}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, noWrap: true })}>Account value</Text>
              <Row style={{ w: "fill", direction: "horizontal", align: "baseline", justify: "spaceBetween" }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                  {() => "$" + formatMoneyComma(accountEquity())}
                </Text>
                <Text style={() => ({ fg: t().success, fontSize: 11, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                  +1.11%
                </Text>
              </Row>
            </Column>
            <Row style={{ direction: "horizontal", align: "center", gap: 8 }}>
              <ScreenAvatar name="Ava Mitchell" size="sm" status="online" />
              <Column style={{ minW: 0, grow: 1, gap: 1 }}>
                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                  Ava Mitchell
                </Text>
                <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, noWrap: true })}>
                  Margin enabled
                </Text>
              </Column>
            </Row>
          </Column>
          <SidebarItem
            label="Trade"
            icon="CandlestickChart"
            active={() => nav.get() === "Trade"}
            onClick={() => nav.set("Trade")}
          />
          <SidebarItem
            label="Positions"
            icon="PieChart"
            active={() => nav.get() === "Positions"}
            onClick={() => nav.set("Positions")}
            trailing={<SidebarCount label={() => String(holdingCount())} />}
          />
          <SidebarItem
            label="Orders"
            icon="ListChecks"
            active={() => nav.get() === "Orders"}
            onClick={() => nav.set("Orders")}
            trailing={<SidebarCount label={() => String(openOrders().length)} />}
          />
          <SidebarHeading text="Watchlist" />
          <For each={() => QUOTES} key={(q: MarketQuote) => q.symbol}>
            {(q: MarketQuote) => (
              <ButtonBase
                role="button"
                label={q.symbol}
                onClick={() => selectTicker(q.symbol)}
                style={() => ({
                  direction: "horizontal",
                  align: "center",
                  justify: "spaceBetween",
                  w: "fill",
                  minW: 0,
                  p: 6,
                  px: 10,
                  radius: 8,
                  borderWidth: 0,
                  cursor: "pointer",
                  bg: activeSymbol.get() === q.symbol ? t().surfaceMuted : "#00000000",
                  fg: activeSymbol.get() === q.symbol ? t().foreground : t().textSecondary,
                  hover: { bg: activeSymbol.get() === q.symbol ? t().surfaceMuted : t().surfaceHover },
                })}
              >
                <Text style={() => ({ fg: t().foreground, fontSize: 12.5, fontWeight: 500, noWrap: true })}>
                  {q.symbol}
                </Text>
                <Column style={{ align: "end", shrink: 0 }}>
                  <Text style={() => ({ fg: t().foreground, fontSize: 11.5, fontFeatures: "tnum", fontWeight: 500, noWrap: true })}>
                    {q.price.toFixed(2)}
                  </Text>
                  <Text style={() => ({ fg: q.up ? t().success : t().danger, fontSize: 10.5, fontFeatures: "tnum", noWrap: true })}>
                    {q.changePct}
                  </Text>
                </Column>
              </ButtonBase>
            )}
          </For>
        </>
      }
      content={
        <>
          <Show when={() => nav.get() === "Positions"}>
            <PositionsView
              holdings={holdings}
              buyingPower={buyingPower}
              equity={accountEquity}
              onTrade={selectTicker}
            />
          </Show>
          <Show when={() => nav.get() === "Orders"}>
            <OrdersView orders={orders} onFill={fillLimitOrder} onCancel={cancelOrder} />
          </Show>
          <Show when={() => nav.get() !== "Positions" && nav.get() !== "Orders"}>
            <SplitLayout
              padding={16}
              gap={14}
              mainBasis={390}
              inspectorBasis={236}
              main={
                <>
                  <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "end", justify: "spaceBetween", wrap: true, gap: 10 }}>
                    <Column style={{ gap: 2 }}>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>
                        {() => findQuote(activeSymbol.get()).name}
                      </Text>
                      <Row style={{ direction: "horizontal", align: "baseline", gap: 8 }}>
                        <Text style={() => ({ fg: t().foreground, fontSize: 26, fontWeight: 500, fontFeatures: "tnum", letterSpacing: -0.6, noWrap: true })}>
                          {() => "$" + findQuote(activeSymbol.get()).price.toFixed(2)}
                        </Text>
                        <Text
                          style={() => {
                            const q = findQuote(activeSymbol.get());
                            return {
                              fg: q.up ? t().success : t().danger,
                              fontSize: 12.5,
                              fontWeight: 500,
                              fontFeatures: "tnum",
                              noWrap: true,
                            };
                          }}
                        >
                          {() => {
                            const q = findQuote(activeSymbol.get());
                            return `${q.change} (${q.changePct})`;
                          }}
                        </Text>
                      </Row>
                    </Column>
                    <SegmentedControl label="Chart timeframe" items={TF_NAMES} value={timeframe} />
                  </Row>

                  <ScreenSurface muted padding={10} gap={0} radius={10}>
                    <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, justify: "spaceBetween", gap: 10 }}>
                      <For
                        each={() => ["Open", "High", "Low", "Volume", "Mkt cap"]}
                        key={(label: string) => label}
                      >
                        {(label: string) => (
                          <Column style={{ gap: 1, shrink: 0 }}>
                            <Text style={() => ({ fg: t().textMuted, fontSize: 10.5, noWrap: true })}>{label}</Text>
                            <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                              {() => {
                                const q = findQuote(activeSymbol.get());
                                if (label === "Open") return q.open;
                                if (label === "High") return q.high;
                                if (label === "Low") return q.low;
                                if (label === "Volume") return q.volume;
                                return q.mktCap;
                              }}
                            </Text>
                          </Column>
                        )}
                      </For>
                    </Row>
                  </ScreenSurface>

                  <PriceChart activeSymbol={() => activeSymbol.get()} timeframe={() => timeframe.get()} />
                </>
              }
              inspector={
                <>
                  <ScreenSurface padding={14} gap={12} radius={12}>
                    <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                      <Text style={() => ({ fg: t().foreground, fontSize: 14, fontWeight: 500, noWrap: true })}>
                        {() => "Trade " + activeSymbol.get()}
                      </Text>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
                        {() => `${holdings.get()[activeSymbol.get()] || 0} shares held`}
                      </Text>
                    </Row>
                    <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8, wrap: true }}>
                      <SegmentedControl label="Order side" items={["Buy", "Sell"]} value={side} />
                      <SegmentedControl label="Order type" items={["Market", "Limit"]} value={orderType} />
                    </Row>
                    <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                      <Text style={() => ({ fg: t().textSecondary, fontSize: 12.5, fontWeight: 500, noWrap: true })}>
                        Shares
                      </Text>
                      <Row style={{ direction: "horizontal", align: "center", gap: 10, shrink: 0 }}>
                        <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                          {() => String(Math.round(shares.get()))}
                        </Text>
                        <UIArcNumberField
                          label="Order shares"
                          value={shares}
                          min={1}
                          max={500}
                          step={1}
                          style={{ w: 122, maxW: 122, h: 34, minH: 34 }}
                        />
                      </Row>
                    </Row>
                    <Show when={() => orderType.get() === 1}>
                      <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                        <Text style={() => ({ fg: t().textSecondary, fontSize: 12.5, fontWeight: 500, noWrap: true })}>
                          Limit price
                        </Text>
                        <UIArcNumberField
                          label="Limit price"
                          value={limitPrice}
                          min={1}
                          max={5000}
                          step={0.5}
                          style={{ w: 132, maxW: 132, h: 34, minH: 34 }}
                        />
                      </Row>
                    </Show>
                    <PropertyList padding={10} gap={8} radius={10} style={{ px: 12 }}>
                      <KeyValue label="Market price" value={() => "$" + findQuote(activeSymbol.get()).price.toFixed(2)} />
                      <Separator />
                      <Show
                        when={() => side.get() === 1}
                        fallback={<KeyValue label="Estimated cost" value={() => "$" + formatMoneyComma(estTotal())} />}
                      >
                        <KeyValue label="Est. proceeds" value={() => "$" + formatMoneyComma(estTotal())} />
                      </Show>
                      <Separator />
                      <KeyValue label="Buying power" value={() => "$" + formatMoneyComma(buyingPower.get())} />
                    </PropertyList>
                    <UIArcButton
                      text={() => `${side.get() === 1 ? "Sell" : "Buy"} ${Math.round(shares.get())} ${activeSymbol.get()}`}
                      variant="primary"
                      onClick={placeOrder}
                      style={{ w: "fill" }}
                    />
                  </ScreenSurface>

                  <ScreenSurface padding={14} gap={10} radius={12}>
                    <Row style={{ w: "fill", direction: "horizontal", align: "center", justify: "spaceBetween" }}>
                      <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                        Open orders
                      </Text>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 11.5, fontFeatures: "tnum", noWrap: true })}>
                        {() => String(openOrders().length)}
                      </Text>
                    </Row>
                    <Show when={() => openOrders().length === 0}>
                      <Text style={() => ({ fg: t().textMuted, fontSize: 12, noWrap: true })}>No active orders</Text>
                    </Show>
                    <Show when={() => openOrders().length > 0}>
                      <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                        <For each={openOrders} key={(o: MarketOrder) => o.id}>
                          {(ord: MarketOrder) => (
                            <Row
                              style={() => ({
                                w: "fill",
                                minW: 0,
                                direction: "horizontal",
                                align: "center",
                                justify: "spaceBetween",
                                p: 8,
                                px: 10,
                                radius: 9,
                                borderWidth: 1,
                                borderColor: t().borderSubtle,
                                bg: t().surfaceMuted,
                                gap: 8,
                              })}
                            >
                              <Column style={{ gap: 1, minW: 0, grow: 1 }}>
                                <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, noWrap: true })}>
                                  {`${ord.side} ${ord.shares} ${ord.symbol}`}
                                </Text>
                                <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
                                  {`${ord.kind} @ $${ord.price.toFixed(2)}`}
                                </Text>
                              </Column>
                              <UIArcButton
                                text="Cancel"
                                label={"Cancel " + ord.id}
                                variant="ghost"
                                size="small"
                                onClick={() => cancelOrder(ord.id)}
                                style={{ minH: 24, h: 24, px: 8, radius: 7, fontSize: 11.5 }}
                              />
                            </Row>
                          )}
                        </For>
                      </Column>
                    </Show>
                  </ScreenSurface>
                </>
              }
            />
          </Show>
        </>
      }
    />
  );
}

function SidebarCount(props: { label: () => string }) {
  const { t } = useScreenKit();
  return (
    <Box
      style={() => ({
        px: 7,
        py: 1,
        radius: 999,
        borderWidth: 1,
        borderColor: t().borderSubtle,
        bg: t().surfaceMuted,
        shrink: 0,
      })}
    >
      <Text style={() => ({ fg: t().textSecondary, fontSize: 11, fontFeatures: "tnum", noWrap: true })}>
        {() => props.label()}
      </Text>
    </Box>
  );
}

function PriceChart(props: { activeSymbol: () => string; timeframe: () => number }) {
  const { t } = useScreenKit();
  const quote = () => QUOTES.find((q) => q.symbol === props.activeSymbol()) || QUOTES[0];
  const tf = () => Math.max(0, Math.min(4, props.timeframe()));
  return (
    <UIArcLineChart
      title={() => `${quote().symbol} · ${TF_NAMES[tf()]}`}
      subtitle="Price vs 20-period moving average"
      labels={() => quote().series[tf()].map((_v, i) => `T${i + 1}`)}
      series={() => {
        const raw = quote().series[tf()];
        let sum = 0;
        const ma = raw.map((v, i) => {
          sum += v;
          return sum / (i + 1);
        });
        return [
          { id: "price", name: quote().symbol + " Price", values: raw, area: false },
          { id: "ma20", name: "MA 20", values: ma, dashed: true, color: t().textMuted, area: false },
        ];
      }}
      height={235}
      formatValue={(v: number) => `$${v.toFixed(2)}`}
      style={() => ({ radius: 26, p: 18, px: 20, gap: 14, borderWidth: 1, borderColor: t().border, bg: t().surface })}
    />
  );
}

function PositionsView(props: {
  holdings: { get: () => Record<string, number> };
  buyingPower: { get: () => number };
  equity: () => number;
  onTrade: (sym: string) => void;
}) {
  const { t } = useScreenKit();
  const posQuotes = () =>
    QUOTES.filter((q) => (props.holdings.get()[q.symbol] || 0) > 0);
  const columns = [
    { id: "symbol", header: "Symbol", accessor: (q: MarketQuote) => q.symbol, sortable: false },
    { id: "shares", header: "Shares", accessor: (q: MarketQuote) => String(props.holdings.get()[q.symbol] || 0), width: 76, align: "end" as const, sortable: false },
    { id: "price", header: "Last price", accessor: (q: MarketQuote) => q.price, width: 92, align: "end" as const, sortable: false },
    { id: "value", header: "Market value", accessor: (q: MarketQuote) => q.price, width: 112, align: "end" as const, sortable: false },
    { id: "day", header: "Day", accessor: (q: MarketQuote) => q.changePct, width: 76, align: "end" as const, sortable: false },
    { id: "action", header: "Action", width: 92, align: "end" as const, sortable: false },
  ];
  return (
    <Column style={{ w: "fill", minW: 0, p: 16, gap: 12 }}>
      <Row style={{ w: "fill", minW: 0, direction: "horizontal", wrap: true, gap: 12 }}>
        <StatCard label="Total equity" value={() => "$" + formatMoneyComma(props.equity())} basis={160} />
        <StatCard label="Buying power" value={() => "$" + formatMoneyComma(props.buyingPower.get())} basis={160} />
      </Row>
      <UIArcDataTable
        label="Portfolio positions"
        columns={columns}
        rows={posQuotes}
        rowKey={(q: MarketQuote) => q.symbol}
        style={() => ({ w: "fill", maxW: "fill", h: 360, radius: 12, borderColor: t().border, bg: t().surface })}
        headerStyle={() => ({ h: 40, minH: 40, bg: t().surface, borderWidth: 0 })}
        rowStyle={() => ({ h: 44, minH: 44, borderWidth: 0 })}
        headerCellStyle={() => ({ h: 40, minH: 40, px: 10, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
        cellStyle={() => ({ h: 44, minH: 44, px: 10, fontSize: 12 })}
        renderCell={(col, q: MarketQuote) => {
          if (col.id === "symbol") {
            return (
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                {`${q.symbol} · ${q.name}`}
              </Text>
            );
          }
          if (col.id === "shares") {
            return (
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontFeatures: "tnum", noWrap: true })}>
                {String(props.holdings.get()[q.symbol] || 0)}
              </Text>
            );
          }
          if (col.id === "price") {
            return (
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontFeatures: "tnum", noWrap: true })}>
                {`$${q.price.toFixed(2)}`}
              </Text>
            );
          }
          if (col.id === "value") {
            return (
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                {"$" + formatMoneyComma((props.holdings.get()[q.symbol] || 0) * q.price)}
              </Text>
            );
          }
          if (col.id === "day") {
            return <Badge tone="success" size="small" pill>{q.changePct}</Badge>;
          }
          return (
            <UIArcButton
              text="Trade"
              label={"Trade " + q.symbol}
              variant="ghost"
              size="small"
              onClick={() => props.onTrade(q.symbol)}
              style={{ minH: 26, h: 26, px: 8, radius: 8, fontSize: 12 }}
            />
          );
        }}
      />
    </Column>
  );
}

function OrdersView(props: {
  orders: Signal<MarketOrder[]>;
  onFill: (id: string) => void;
  onCancel: (id: string) => void;
}) {
  const { t } = useScreenKit();
  const columns = [
    { id: "order", header: "Order", accessor: (o: MarketOrder) => o.id, sortable: false },
    { id: "type", header: "Type", accessor: (o: MarketOrder) => o.kind, width: 80, sortable: false },
    { id: "price", header: "Price", accessor: (o: MarketOrder) => o.price, width: 92, align: "end" as const, sortable: false },
    { id: "status", header: "Status", accessor: (o: MarketOrder) => o.status, width: 90, sortable: false },
    { id: "actions", header: "Actions", width: 160, align: "end" as const, sortable: false },
  ];
  return (
    <Column style={{ w: "fill", minW: 0, p: 16, gap: 12 }}>
      <Text style={() => ({ fg: t().foreground, fontSize: 15, fontWeight: 500, noWrap: true })}>
        Orders &amp; executions
      </Text>
      <UIArcDataTable
        label="Orders ledger"
        columns={columns}
        rows={props.orders}
        rowKey={(o: MarketOrder) => o.id}
        style={() => ({ w: "fill", maxW: "fill", h: 380, radius: 12, borderColor: t().border, bg: t().surface })}
        headerStyle={() => ({ h: 40, minH: 40, bg: t().surface, borderWidth: 0 })}
        rowStyle={() => ({ h: 44, minH: 44, borderWidth: 0 })}
        headerCellStyle={() => ({ h: 40, minH: 40, px: 10, fg: t().textSecondary, fontSize: 12, fontWeight: 500 })}
        cellStyle={() => ({ h: 44, minH: 44, px: 10, fontSize: 12 })}
        renderCell={(col, ord: MarketOrder) => {
          if (col.id === "order") {
            return (
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 500, noWrap: true })}>
                {`${ord.side} ${ord.shares} ${ord.symbol}`}
              </Text>
            );
          }
          if (col.id === "type") {
            return <Text style={() => ({ fg: t().textSecondary, fontSize: 12, noWrap: true })}>{ord.kind}</Text>;
          }
          if (col.id === "price") {
            return (
              <Text style={() => ({ fg: t().foreground, fontSize: 13, fontFeatures: "tnum", noWrap: true })}>
                {`$${ord.price.toFixed(2)}`}
              </Text>
            );
          }
          if (col.id === "status") {
            const tone = ord.status === "Filled" ? "success" : ord.status === "Canceled" ? "neutral" : "warning";
            return <Badge tone={tone} size="small" pill>{ord.status}</Badge>;
          }
          return ord.status === "Open" ? (
            <Row style={{ direction: "horizontal", gap: 4 }}>
              <UIArcButton
                text="Fill"
                label={"Fill " + ord.id}
                variant="secondary"
                size="small"
                onClick={() => props.onFill(ord.id)}
                style={{ minH: 26, h: 26, px: 8, radius: 8, fontSize: 11.5 }}
              />
              <UIArcButton
                text="Cancel"
                label={"Cancel " + ord.id}
                variant="ghost"
                size="small"
                onClick={() => props.onCancel(ord.id)}
                style={{ minH: 26, h: 26, px: 8, radius: 8, fontSize: 11.5 }}
              />
            </Row>
          ) : null;
        }}
      />
    </Column>
  );
}
