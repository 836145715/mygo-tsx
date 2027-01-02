import { Box, Draw, Row, Text } from "@mygo-tsx/core";
import type { DrawLayer, StyleSpec } from "@mygo-tsx/core";
import { alpha, mixOklab } from "../theme";
import { unmodifiedDesc, unmodifiedLabel, type DiffGap } from "./diff-viewer-model";
import { uiarcTheme } from "./styles";

function chevronLayers(dir: -1 | 0 | 1, color: string): DrawLayer[] {
  const norm = (x: number, y: number): [number, number] => [x / 20, y / 20];
  const poly = (pts: Array<[number, number]>): DrawLayer => ({
    shape: "polyline",
    points: pts.map(([x, y]) => norm(x, y)),
    stroke: color,
    strokeWidth: 1.5,
  });
  if (dir === 1) {
    return [poly([[6.5, 8.25], [10, 11.75], [13.5, 8.25]])];
  }
  if (dir === -1) {
    return [poly([[6.5, 11.75], [10, 8.25], [13.5, 11.75]])];
  }
  return [
    poly([[6.5, 8], [10, 4.5], [13.5, 8]]),
    poly([[6.5, 12], [10, 15.5], [13.5, 12]]),
  ];
}

function SeparatorChevron(props: { dir: -1 | 0 | 1; label: string; onClick: () => void }): unknown {
  const { t } = uiarcTheme();
  return (
    <Box
      role="group"
      label={props.label}
      description={props.label}
      onClick={props.onClick}
      style={(): StyleSpec => {
        const tk = t();
        return {
          w: 20,
          h: 20,
          minW: 20,
          minH: 20,
          shrink: 0,
          radius: 4,
          cursor: "pointer",
          align: "center",
          justify: "center",
          hover: { bg: alpha(tk.foreground, 0.08) },
        };
      }}
    >
      <Draw
        accessHidden
        layers={(): DrawLayer[] => chevronLayers(props.dir, t().textMuted)}
        style={{ w: 20, h: 20 }}
      />
    </Box>
  );
}

export interface DiffSeparatorProps {
  gap: DiffGap;
  width: number;
  onExpand: (gap: DiffGap) => void;
}

/** Row over collapsed unchanged lines: bar, expand chevrons and count label. */
export function DiffSeparatorRow(props: DiffSeparatorProps): unknown {
  const { t } = uiarcTheme();
  const gap = props.gap;
  const label = unmodifiedLabel(gap.hidden);
  const expandLabel = "Expand " + label;
  const oldFrom = gap.hideA + 1;
  const newFrom = gap.hideB + 1;
  const desc = unmodifiedDesc(oldFrom, oldFrom + gap.hidden - 1, newFrom, newFrom + gap.hidden - 1);
  const step = 100;
  const dir: -1 | 0 | 1 = gap.before ? -1 : gap.after ? 1 : gap.hidden <= step ? 0 : 0;
  const chevronLabel = dir === -1 ? "Expand up" : dir === 1 ? "Expand down" : "Expand all";
  const click = () => props.onExpand(gap);
  return (
    <Row
      role="group"
      label={label}
      description={desc}
      style={(): StyleSpec => ({
        direction: "horizontal",
        align: "center",
        w: props.width,
        minW: 0,
        h: 32,
        minH: 32,
        p: 4,
        shrink: 0,
      })}
    >
      <Row
        style={(): StyleSpec => ({
          direction: "horizontal",
          align: "center",
          grow: 1,
          minW: 0,
          h: "fill",
          gap: 4,
          pl: 12,
          pr: 12,
          radius: 6,
          bg: mixOklab("#ffffff", "#0b0b0b", 0.06),
        })}
      >
        <SeparatorChevron dir={dir} label={chevronLabel} onClick={click} />
        <Box
          role="group"
          label={expandLabel}
          onClick={click}
          style={(): StyleSpec => ({
            direction: "horizontal",
            align: "center",
            py: 2,
            px: 4,
            radius: 4,
            cursor: "pointer",
            shrink: 0,
          })}
        >
          <Text
            style={(): StyleSpec => ({
              fg: t().textMuted,
              fontSize: 12,
              noWrap: true,
              shrink: 0,
            })}
          >
            {label}
          </Text>
        </Box>
      </Row>
    </Row>
  );
}
