import { Column, For, Row, Text, signal } from "@mygo-tsx/core";
import { Badge } from "../components/badge";
import { UIArcButton } from "../uiarc/button";
import { UIArcNumberField } from "../uiarc/number-field";
import { UIArcToggleGroup } from "../uiarc/toggle-group";
import {
  type CompositionBaseProps,
  DynamicBadge,
  Inset,
  LabelValue,
  SectionHeader,
  SelectableRow,
  SparkBars,
  useCompositionView,
} from "../blocks/shared";
import { ScreenFrame } from "./shared";

export interface MarketTerminalScreenProps extends CompositionBaseProps {}

interface SymbolDef {
  symbol: string;
  name: string;
  price: string;
  change: string;
  tone: "success" | "danger";
  bid: string;
  ask: string;
  series: { "1D": number[]; "1W": number[]; "1M": number[] };
}

const SYMBOLS: SymbolDef[] = [
  {
    symbol: "NVDA",
    name: "NVIDIA Corp",
    price: "$142.80",
    change: "+2.4%",
    tone: "success",
    bid: "$142.76",
    ask: "$142.84",
    series: {
      "1D": [132, 135, 134, 138, 140, 139, 142, 143],
      "1W": [124, 128, 131, 130, 134, 137, 140, 143],
      "1M": [112, 118, 121, 119, 126, 131, 136, 143],
    },
  },
  {
    symbol: "AAPL",
    name: "Apple Inc",
    price: "$208.15",
    change: "+0.8%",
    tone: "success",
    bid: "$208.10",
    ask: "$208.20",
    series: {
      "1D": [204, 205, 206, 205, 207, 206, 208, 209],
      "1W": [198, 201, 200, 203, 205, 204, 207, 208],
      "1M": [188, 192, 196, 194, 199, 203, 205, 208],
    },
  },
  {
    symbol: "MSFT",
    name: "Microsoft Corp",
    price: "$436.42",
    change: "-1.1%",
    tone: "danger",
    bid: "$436.20",
    ask: "$436.64",
    series: {
      "1D": [442, 441, 439, 440, 437, 438, 436, 435],
      "1W": [448, 445, 444, 446, 442, 440, 438, 436],
      "1M": [430, 434, 438, 436, 440, 438, 437, 436],
    },
  },
  {
    symbol: "BTC",
    name: "Bitcoin / USD",
    price: "$66,980",
    change: "+4.6%",
    tone: "success",
    bid: "$66,962",
    ask: "$67,004",
    series: {
      "1D": [63200, 64000, 63800, 64800, 65200, 65900, 66500, 66980],
      "1W": [58400, 60200, 59800, 62100, 63500, 64300, 65800, 66980],
      "1M": [52000, 54400, 56100, 54800, 59200, 61800, 64400, 66980],
    },
  },
];

export function MarketTerminalScreen(props: MarketTerminalScreenProps = {}) {
  const { t, compact } = useCompositionView();
  const selectedSymbol = signal("NVDA");
  const range = signal("1D");
  const qty = signal(25);
  const orderStatus = signal("Simulated order ticket ready");
  const asset = () => SYMBOLS.find((s) => s.symbol === selectedSymbol.get()) || SYMBOLS[0];
  const series = () => {
    const a = asset();
    return a.series[range.get() as "1D" | "1W" | "1M"] || a.series["1D"];
  };
  const buy = () => orderStatus.set(`Bought ${qty.get()} shares of ${asset().symbol} near ${asset().ask}`);

  return (
    <ScreenFrame
      label={props.label}
      style={props.style}
      title="Pulse Terminal"
      subtitle="Market terminal"
      badge="Simulated"
    >
      <Row
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 10,
          align: "start",
          direction: compact() ? "vertical" : "horizontal",
        })}
      >
        <Column style={() => ({ w: compact() ? "fill" : 230, minW: 0, gap: 6 })}>
          <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
            WATCHLIST
          </Text>
          <For each={() => SYMBOLS} key={(s: SymbolDef) => s.symbol}>
            {(item: SymbolDef) => (
              <SelectableRow
                label={`symbol-${item.symbol}`}
                active={() => selectedSymbol.get() === item.symbol}
                onClick={() => selectedSymbol.set(item.symbol)}
              >
                <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween" }}>
                  <Column style={{ minW: 0, gap: 1, grow: 1 }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 13, fontWeight: 600, noWrap: true })}>
                      {item.symbol}
                    </Text>
                    <Text style={() => ({ fg: t().textMuted, fontSize: 10, noWrap: true })}>
                      {item.name}
                    </Text>
                  </Column>
                  <Column style={{ gap: 1, align: "end" }}>
                    <Text style={() => ({ fg: t().foreground, fontSize: 12, fontWeight: 500, fontFeatures: "tnum", noWrap: true })}>
                      {item.price}
                    </Text>
                    <Badge tone={item.tone} size="small">{item.change}</Badge>
                  </Column>
                </Row>
              </SelectableRow>
            )}
          </For>
        </Column>
        <Column style={{ grow: 1, minW: 0, gap: 10 }}>
          <Inset style={() => ({ gap: 8 })}>
            <SectionHeader
              title={() => asset().symbol + " · " + asset().name}
              subtitle="Price history"
              trailing={
                <UIArcToggleGroup
                  label="Chart range"
                  items={[
                    { value: "1D", label: "1D" },
                    { value: "1W", label: "1W" },
                    { value: "1M", label: "1M" },
                  ]}
                  value={range}
                  style={{ w: "fit" }}
                />
              }
            />
            <Row style={{ w: "fill", minW: 0, gap: 8, align: "center", justify: "spaceBetween", wrap: true }}>
              <Text style={() => ({ fg: t().foreground, fontSize: 24, fontWeight: 600, fontFeatures: "tnum", letterSpacing: -0.5, noWrap: true })}>
                {() => asset().price}
              </Text>
              <DynamicBadge tone={() => asset().tone} size="medium">{() => asset().change + " today"}</DynamicBadge>
            </Row>
            <SparkBars values={series} height={80} tone="accent" />
            <Row style={{ w: "fill", minW: 0, gap: 10, wrap: true }}>
              <LabelValue label="Bid" value={() => asset().bid} mono />
              <LabelValue label="Ask" value={() => asset().ask} mono />
              <LabelValue label="Spread" value="$0.08" mono />
            </Row>
          </Inset>
          <Row
            style={() => ({
              w: "fill",
              minW: 0,
              gap: 8,
              align: "center",
              direction: compact() ? "vertical" : "horizontal",
            })}
          >
            <Column style={() => ({ w: compact() ? "fill" : 180, minW: 0, gap: 4 })}>
              <Text style={() => ({ fg: t().textMuted, fontSize: 11, fontWeight: 500, noWrap: true })}>
                QUANTITY
              </Text>
              <UIArcNumberField label="Order quantity" value={qty} min={1} max={500} step={5} style={{ maxW: "fill" }} />
            </Column>
            <UIArcButton
              label="Simulate buy order"
              text="Simulate buy"
              variant="primary"
              size="small"
              onClick={buy}
            />
            <Text style={() => ({ fg: t().textMuted, fontSize: 11, lineHeight: 1.4, noWrap: false, grow: 1, minW: 0 })}>
              {() => orderStatus.get()}
            </Text>
          </Row>
        </Column>
      </Row>
    </ScreenFrame>
  );
}
