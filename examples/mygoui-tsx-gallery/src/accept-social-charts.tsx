import { Box, Column, Row, Show, Text, signal } from "@mygo-tsx/core";
import {
  Palette,
  TypeScale,
  UIArcActivityHeatmap,
  UIArcAnimatedCounter,
  UIArcButton,
  UIArcCarousel,
  UIArcChatThread,
  UIArcCommentThread,
  UIArcDonutChart,
  UIArcExpandableCard,
  UIArcGauge,
  UIArcIcon,
  UIArcImageCompare,
  UIArcKeyValue,
  UIArcLineChart,
  UIArcNotificationCenter,
  UIArcPropertyList,
  UIArcSeparator,
  UIArcSlotText,
  UIArcSparkline,
  UIArcStatCard,
  UIArcSurface,
  UIArcSwitch,
  UIArcTextMorph,
  UIArcTextReveal,
  UIArcTextShimmer,
  UIArcBarChart,
  createAppearance,
  themedTokens,
} from "mygoui-tsx";

const CHAT_INITIAL = [
  { id: "sys", author: "System", text: "Session linked to workspace main", system: true, day: "Today" },
  {
    id: "m1",
    author: "Daniel",
    text: "Can we verify FollowEnd and streaming shimmer in the gallery?",
    time: "14:18",
    own: true,
  },
  {
    id: "m2",
    author: "Copilot",
    text: "Sure! ScrollView.FollowEnd keeps the newest reply pinned while streaming updates arrive.",
    time: "14:19",
  },
];

const COMMENT_INITIAL = [
  {
    id: "c1",
    author: "Olivia Chen",
    role: "Maintainer",
    time: "2h ago",
    text: "Aligned the surface tokens and 1px hairline guides with TreeTable so nested threads feel native.",
    reactions: [
      { emoji: "\uD83D\uDC4D", count: 4, mine: true },
      { emoji: "\uD83D\uDE80", count: 2 },
    ],
    replies: [
      {
        id: "c1-1",
        author: "Nathan Brooks",
        time: "1h ago",
        text: "Checked both light and dark Neutral palettes\u2014contrast on muted timestamps looks sharp.",
        reactions: [{ emoji: "\u2764\uFE0F", count: 1 }],
      },
    ],
  },
];

const NOTIFICATION_INITIAL = [
  {
    id: "n1",
    title: "Release v0.5.0 staged",
    description: "Visual QA verified across Light and Dark palettes.",
    time: "2m",
    tone: "success" as const,
    read: false,
  },
  {
    id: "n2",
    title: "Olivia mentioned you",
    description: "Requested review on charts.go Oklab palette.",
    time: "18m",
    tone: "info" as const,
    actor: { name: "Olivia Chen", presence: "online" as const },
    read: false,
  },
  {
    id: "n3",
    title: "WASM bundle ready",
    description: "gallery.wasm compiled cleanly (0 warnings).",
    time: "1h",
    tone: "info" as const,
    read: true,
  },
];

const CAROUSEL_SLIDES = [
  {
    id: "s1",
    title: "Oklab Tokens",
    description: "Perceptually uniform light & dark ramps.",
    tag: "Tokens",
    tone: "sky" as const,
    note: "Swipe, drag scrollbar, click dots, or press arrow keys.",
  },
  {
    id: "s2",
    title: "Native TitleBar",
    description: "Unified 52px chrome with traffic light inset.",
    tag: "Chrome",
    tone: "teal" as const,
    note: "Swipe, drag scrollbar, click dots, or press arrow keys.",
  },
  {
    id: "s3",
    title: "TreeTable & Grid",
    description: "10,000-row virtualized data tables.",
    tag: "Data",
    tone: "violet" as const,
    note: "Swipe, drag scrollbar, click dots, or press arrow keys.",
  },
  {
    id: "s4",
    title: "Charts & Motion",
    description: "Native ui/chart + GPU ColorEffect shimmer.",
    tag: "Charts",
    tone: "green" as const,
    note: "Swipe, drag scrollbar, click dots, or press arrow keys.",
  },
];

const LINE_POINTS = [
  { label: "Mon, May 5", axisLabel: "May 5", values: { requests: 1420, cached: 980 } },
  { label: "Tue, May 6", axisLabel: "May 6", values: { requests: 1860, cached: 1240 } },
  { label: "Wed, May 7", axisLabel: "May 7", values: { requests: 1690, cached: 1180 } },
  { label: "Thu, May 8", axisLabel: "May 8", values: { requests: 2340, cached: 1620 } },
  { label: "Fri, May 9", axisLabel: "May 9", values: { requests: 2780, cached: 2050 } },
  { label: "Sat, May 10", axisLabel: "May 10", values: { requests: 2190, cached: 1710 } },
  { label: "Sun, May 11", axisLabel: "May 11", values: { requests: 2950, cached: 2290 } },
];
const LINE_SERIES = [
  { key: "requests", label: "Total traffic" },
  { key: "cached", label: "Cache hits", dashed: true },
];

const FOCUS_MINUTES = [
  { label: "Mon", value: 42 },
  { label: "Tue", value: 68 },
  { label: "Wed", value: 54 },
  { label: "Thu", value: 86 },
  { label: "Fri", value: 74 },
  { label: "Sat", value: 38 },
  { label: "Sun", value: 61 },
];
const CLUSTER_SPEND = [
  { label: "Q1", values: { compute: 420, storage: 180 } },
  { label: "Q2", values: { compute: 510, storage: 210 } },
  { label: "Q3", values: { compute: 640, storage: 260 } },
  { label: "Q4", values: { compute: 720, storage: 295 } },
];
const SPEND_SERIES = [
  { key: "compute", label: "Compute" },
  { key: "storage", label: "Storage" },
];

const DONUT_CHANNELS = [
  { key: "direct", label: "Direct", value: 4820 },
  { key: "organic", label: "Organic search", value: 3190 },
  { key: "referral", label: "Referral", value: 1640 },
  { key: "social", label: "Social", value: 950 },
];

const REQUESTS_TREND = [18, 24, 21, 30, 28, 39, 44, 41, 52];
const ERROR_TREND = [0.42, 0.36, 0.31, 0.28, 0.22, 0.19, 0.16, 0.14];

const GAUGE_THRESHOLDS = [
  { from: 0, tone: "success", label: "Healthy" },
  { from: 70, tone: "warning", label: "Elevated" },
  { from: 88, tone: "danger", label: "Critical" },
];

function sampleActivityDays(): any[] {
  const start = Date.UTC(2025, 0, 5);
  const totalDays = 168;
  const days: any[] = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(start + i * 86400000);
    const wd = dt.getUTCDay();
    let cnt = ((i * 7 + wd * 3 + Math.floor(i / 11) * 5) % 14) - 3;
    if (wd === 0 || wd === 6) cnt -= 3;
    if (cnt < 0) cnt = 0;
    const year = dt.getUTCFullYear();
    const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const day = String(dt.getUTCDate()).padStart(2, "0");
    days.push({ date: year + "-" + month + "-" + day, value: cnt });
  }
  return days;
}
const ACTIVITY_DAYS = sampleActivityDays();

function toggleReactionList(list: any[], emoji: string): any[] {
  return list.map((reaction: any) => {
    if (reaction.emoji !== emoji) return reaction;
    const mine = !reaction.mine;
    return { ...reaction, mine, count: Math.max(0, reaction.count + (mine ? 1 : -1)) };
  });
}

export interface SocialChartsAcceptProps {
  component: string;
  dark: boolean;
  pick: string;
}

/** Deterministic deep acceptance stages for Wave 12 Social & Media + Charts. */
export function SocialChartsAccept(props: SocialChartsAcceptProps): unknown {
  const { component, dark, pick } = props;
  const app = createAppearance({ dark, accent: "Neutral" });
  const t = () => themedTokens(app);

  const chatMessages = signal<any[]>((pick === "empty" ? [] : CHAT_INITIAL).map((m) => ({ ...m })));
  const chatTyping = signal(false);

  const commentItems = signal<any[]>(COMMENT_INITIAL.map((c) => ({
    ...c,
    reactions: (c.reactions || []).map((r: any) => ({ ...r })),
    replies: (c.replies || []).map((r: any) => ({ ...r, reactions: (r.reactions || []).map((x: any) => ({ ...x })) })),
  })));
  const toggleCommentReaction = (commentID: string, emoji: string) => {
    commentItems.set(
      commentItems.get().map((comment: any) => {
        if (comment.id === commentID) {
          return { ...comment, reactions: toggleReactionList(comment.reactions || [], emoji) };
        }
        if ((comment.replies || []).some((reply: any) => reply.id === commentID)) {
          return {
            ...comment,
            replies: (comment.replies || []).map((reply: any) =>
              reply.id === commentID
                ? { ...reply, reactions: toggleReactionList(reply.reactions || [], emoji) }
                : reply
            ),
          };
        }
        return comment;
      })
    );
  };

  const notificationItems = signal<any[]>(
    (pick === "empty-notifications" ? [] : NOTIFICATION_INITIAL).map((n) => ({
      ...n,
      actor: n.actor ? { ...n.actor } : undefined,
    }))
  );

  const carouselIndex = signal(0);

  const compareValue = signal(
    pick === "home"
      ? 0
      : pick === "end"
      ? 100
      : pick === "dragged"
      ? 75
      : pick === "reset"
      ? 50
      : pick === "keyboard-left"
      ? 53
      : pick === "keyboard-right"
      ? 55
      : 54
  );
  const dayTokens = Palette(false, "Neutral");
  const nightTokens = Palette(true, "Neutral");

  const expandOpen = signal(pick !== "collapsed");
  const gaugeValue = signal(64);

  const counterRevenue = signal(pick === "zero" ? 0 : 48920);
  const counterLatency = signal(pick === "zero" ? 0 : 18.4);

  const shimmerActive = signal(true);
  const revealReplay = signal(0);
  const MORPH_STATES = ["Save draft", "Deploying...", "Saved", "Ready to ship"];
  const morphIdx = signal(0);
  const morphWrap = () => MORPH_STATES[((morphIdx.get() % MORPH_STATES.length) + MORPH_STATES.length) % MORPH_STATES.length];

  const slotCount = signal(128);
  const slotStatus = signal(0);
  const SLOT_STATUSES = ["Queued", "Building", "Healthy"];

  const barStacked = signal(pick === "stacked");

  const heatSelected = signal(pick === "selected-cell" ? "2025-06-14" : "2025-04-16");

  // Reference chart fixtures use stage gap 14 for line/donut/sparkline/gauge/heatmap
  // and gap 12 for bar-chart (chart + switch row); preserve the social fixtures' 12.
  const chartStageGap =
    component === "line-chart" ||
    component === "donut-chart" ||
    component === "sparkline" ||
    component === "gauge" ||
    component === "activity-heatmap";

  return (
    <Column style={{ w: "fill", minW: 0, gap: chartStageGap ? 14 : 12, align: "start" }}>
      {component === "chat-thread" ? (
        <>
          <UIArcChatThread
            messages={chatMessages}
            height={310}
            typing={chatTyping}
            typingLabel="Copilot is thinking..."
            onSend={(text: string) => {
              const current = chatMessages.get();
              const n = current.length + 1;
              chatMessages.set(
                current.concat([
                  { id: "u-" + String(n), author: "Daniel", text, time: "Just now", own: true },
                ])
              );
            }}
          />
          <UIArcSwitch
            label="Simulate typing shimmer"
            checked={chatTyping}
            onChange={(next: boolean) => chatTyping.set(Boolean(next))}
          />
        </>
      ) : component === "comment-thread" ? (
        <UIArcCommentThread
          comments={commentItems}
          title="Component Review"
          onReact={toggleCommentReaction}
          onReply={(_parentID: string, text: string) => {
            const current = commentItems.get();
            const n = current.length + 1;
            commentItems.set(current.concat([{ id: "c" + String(n), author: "You", time: "now", text }]));
          }}
        />
      ) : component === "notification-center" ? (
        <Column style={{ w: "fill", minW: 0, gap: 10, align: "start" }}>
          <UIArcNotificationCenter notifications={notificationItems} title="Notifications" />
          <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
            <UIArcButton
              label="Add alert"
              text="Add alert"
              variant="secondary"
              size="small"
              onClick={() => {
                const current = notificationItems.get();
                const id = "n-" + String(current.length + 1);
                notificationItems.set(
                  [
                    {
                      id,
                      title: "New deploy queued",
                      description: "Edge worker rollout starting in us-east-1.",
                      time: "now",
                      tone: "warning" as const,
                      read: false,
                    },
                  ].concat(current)
                );
              }}
            />
          </Row>
        </Column>
      ) : component === "carousel" ? (
        <UIArcCarousel
          slides={CAROUSEL_SLIDES}
          index={carouselIndex}
          label="Feature highlights"
          slideWidth={260}
        />
      ) : component === "image-compare" ? (
        <>
          <UIArcImageCompare
            before=""
            after=""
            value={compareValue}
            height={210}
            beforeLabel="Light"
            afterLabel="Dark"
            beforeContent={
              <Column
                style={{
                  w: "fill",
                  h: "fill",
                  p: 24,
                  justify: "center",
                  gap: 8,
                  bg: dayTokens.background,
                }}
              >
                <Text style={{ fg: dayTokens.foreground, fontSize: 20, fontWeight: TypeScale.headingWeight, noWrap: true }}>
                  Daylight Surface
                </Text>
                <Text style={{ fg: dayTokens.textSecondary, fontSize: 13, noWrap: false }}>
                  High-clarity neutrals with resting 1px shadows.
                </Text>
              </Column>
            }
            afterContent={
              <Column
                style={{
                  w: "fill",
                  h: "fill",
                  p: 24,
                  justify: "center",
                  gap: 8,
                  bg: nightTokens.background,
                }}
              >
                <Text style={{ fg: nightTokens.foreground, fontSize: 20, fontWeight: TypeScale.headingWeight, noWrap: true }}>
                  Midnight Surface
                </Text>
                <Text style={{ fg: nightTokens.textSecondary, fontSize: 13, noWrap: false }}>
                  Calibrated Oklab contrast with crisp 1px borders.
                </Text>
              </Column>
            }
          />
          <Row style={{ direction: "horizontal", gap: 10, align: "center", wrap: true, minW: 0 }}>
            <Text style={() => ({ fg: t().textMuted, fontSize: TypeScale.xs, lineHeight: 1.45, noWrap: true })}>Split:</Text>
            <Text
              style={() => ({
                fg: t().foreground,
                fontSize: TypeScale.xs,
                fontWeight: TypeScale.labelWeight,
                fontFeatures: "tnum",
                noWrap: true,
              })}
            >
              {() => Math.round(compareValue.get()) + "%"}
            </Text>
          </Row>
        </>
      ) : component === "expandable-card" ? (
        <UIArcExpandableCard
          title="Edge Cluster Diagnostics"
          description="us-east-1 \u00B7 18 ms median latency"
          open={expandOpen}
          onOpenChange={(next: boolean) => expandOpen.set(Boolean(next))}
        >
          <UIArcPropertyList style={{ p: 12 }}>
            <UIArcKeyValue label="Active replicas" value="12 / 12" />
            <UIArcSeparator />
            <UIArcKeyValue label="Memory pressure" value="41.8%" />
          </UIArcPropertyList>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", justify: "end", gap: 8 }}>
            <UIArcButton
              label="Close details"
              text="Close details"
              variant="secondary"
              size="small"
              onClick={() => expandOpen.set(false)}
            />
          </Row>
        </UIArcExpandableCard>
      ) : component === "animated-counter" ? (
        <>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "stretch", gap: 12, wrap: true }}>
            <Box style={{ grow: 1, basis: 200, minW: 0 }}>
              <UIArcAnimatedCounter
                value={counterRevenue}
                min={0}
                max={100000}
                caption="Monthly recurring"
                prefix="$"
              />
            </Box>
            <Box style={{ grow: 1, basis: 200, minW: 0 }}>
              <UIArcAnimatedCounter
                value={counterLatency}
                min={0}
                max={30}
                caption="Edge latency p50"
                suffix=" ms"
                decimals={1}
              />
            </Box>
          </Row>
          <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
            <UIArcButton
              label="+2,500"
              text="+2,500"
              variant="secondary"
              size="small"
              onClick={() => {
                counterRevenue.set(counterRevenue.get() + 2500);
                counterLatency.set(Math.max(6.2, counterLatency.get() - 1.7));
              }}
            />
            <UIArcButton
              label="Reset numbers"
              text="Reset numbers"
              variant="ghost"
              size="small"
              onClick={() => {
                counterRevenue.set(48920);
                counterLatency.set(18.4);
              }}
            />
          </Row>
        </>
      ) : component === "text-shimmer" ? (
        <>
          <UIArcSurface variant="surface" padding={18} style={{ w: "fill" }}>
            <Column style={{ w: "fill", minW: 0, gap: 10 }}>
              <UIArcTextShimmer text="Synthesizing execution plan..." size={14} />
              <UIArcTextShimmer text="Indexing 110 documentation pages..." size={12} />
            </Column>
          </UIArcSurface>
          <UIArcSwitch
            label="Shimmer active"
            checked={shimmerActive}
            onChange={(next: boolean) => shimmerActive.set(Boolean(next))}
          />
        </>
      ) : component === "text-reveal" ? (
        <>
          <UIArcSurface variant="surface" padding={20} style={{ w: "fill" }}>
            <Column style={{ w: "fill", minW: 0, gap: 12 }}>
              <UIArcTextReveal mode="word" replay={revealReplay} size={18} weight={500}>
                Crafted native motion with Oklab clarity
              </UIArcTextReveal>
              <UIArcTextReveal mode="line" replay={revealReplay} size={14} weight={400}>
                {"Staggered word and line entrances\nSettle immediately under ReduceMotion"}
              </UIArcTextReveal>
            </Column>
          </UIArcSurface>
          <Row style={{ direction: "horizontal", gap: 8, align: "center" }}>
            <UIArcButton
              label="Replay reveal"
              text="Replay reveal"
              variant="secondary"
              size="small"
              onClick={() => revealReplay.set(revealReplay.get() + 1)}
            />
          </Row>
        </>
      ) : component === "text-morph" ? (
        <>
          <UIArcSurface variant="surface" padding={20} style={{ w: "fill" }}>
            <Row style={{ direction: "horizontal", align: "center", gap: 10 }}>
              <UIArcIcon name="Sparkles" size={16} accessHidden />
              <UIArcTextMorph value={morphWrap} size={18} weight={500} />
            </Row>
          </UIArcSurface>
          <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
            <UIArcButton
              label="Cycle label"
              text="Cycle label"
              variant="secondary"
              size="small"
              onClick={() => morphIdx.set(morphIdx.get() + 1)}
            />
          </Row>
        </>
      ) : component === "slot-text" ? (
        <>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "stretch", gap: 12, wrap: true }}>
            <UIArcSurface variant="surface" padding={16} style={{ grow: 1, basis: 200 }}>
              <Row style={{ direction: "horizontal", align: "center", gap: 10 }}>
                <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>Workers</Text>
                <UIArcSlotText
                  text={() => String(slotCount.get())}
                  textStyle={{ fontSize: 22, fontWeight: 500, grow: 0 }}
                  style={{ w: "fit", gap: 0 }}
                />
              </Row>
            </UIArcSurface>
            <UIArcSurface variant="surface" padding={16} style={{ grow: 1, basis: 200 }}>
              <Row style={{ direction: "horizontal", align: "center", gap: 10 }}>
                <Text style={() => ({ fg: t().textMuted, fontSize: 12, fontWeight: 500, noWrap: true })}>State</Text>
                <UIArcSlotText
                  text={() => SLOT_STATUSES[slotStatus.get() % SLOT_STATUSES.length]}
                  textStyle={{ fontSize: 16, fontWeight: 500, grow: 0 }}
                  style={{ w: "fit", gap: 0 }}
                />
              </Row>
            </UIArcSurface>
          </Row>
          <Row style={{ direction: "horizontal", gap: 8, align: "center", wrap: true }}>
            <UIArcButton
              label="+1 worker"
              text="+1 worker"
              variant="secondary"
              size="small"
              onClick={() => slotCount.set(slotCount.get() + 1)}
            />
            <UIArcButton
              label="-1 worker"
              text="-1 worker"
              variant="ghost"
              size="small"
              onClick={() => slotCount.set(Math.max(0, slotCount.get() - 1))}
            />
            <UIArcButton
              label="Next status"
              text="Next status"
              variant="secondary"
              size="small"
              onClick={() => slotStatus.set((slotStatus.get() + 1) % SLOT_STATUSES.length)}
            />
          </Row>
        </>
      ) : component === "line-chart" ? (
        <UIArcLineChart
          label="Gateway Throughput"
          title="Gateway Throughput"
          subtitle="Last 7 days across global edge PoPs"
          data={pick === "empty" ? [] : LINE_POINTS}
          series={LINE_SERIES}
          unit="req/s"
          height={220}
        />
      ) : component === "bar-chart" ? (
        <>
          <Show
            when={() => !barStacked.get()}
            fallback={
              <UIArcBarChart
                label="Cluster Spend"
                title="Cluster Spend"
                subtitle="Stacked compute and storage cost"
                data={pick === "empty" ? [] : CLUSTER_SPEND}
                series={SPEND_SERIES}
                stacked
                unit="USD"
                height={200}
              />
            }
          >
            <UIArcBarChart
              label="Focus Minutes"
              title="Focus Minutes"
              subtitle="Weekly distribution with mean reference line"
              data={pick === "empty" ? [] : FOCUS_MINUTES}
              showAverage
              unit="min"
              height={200}
            />
          </Show>
          <Row style={{ w: "fill", direction: "horizontal", align: "center", gap: 8 }}>
            <UIArcSwitch
              label="Stacked multi-series mode"
              checked={barStacked}
              // Frame-sync the controlled barStacked signal so the chart swap
              // matches the reference fixture at stacked-0ms (change stays async).
              syncOnClick
              onChange={(next: boolean) => barStacked.set(Boolean(next))}
            />
          </Row>
        </>
      ) : component === "donut-chart" ? (
        <UIArcDonutChart
          label="Acquisition Channels"
          title="Acquisition Channels"
          subtitle="Hover a slice or click legend rows to toggle"
          data={pick === "empty" ? [] : DONUT_CHANNELS}
          totalLabel="Sessions"
        />
      ) : component === "sparkline" ? (
        <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "stretch", gap: 12, wrap: true }}>
          <UIArcStatCard
            title="Requests / min"
            value="12,480"
            delta="+14.2%"
            style={{ grow: 1, basis: 220 }}
            footer={
              <UIArcSparkline
                label="Requests trend"
                values={REQUESTS_TREND}
                tone="info"
                area
                interactive
                width={190}
                height={46}
              />
            }
          />
          <UIArcStatCard
            title="Error rate"
            value="0.14%"
            delta="-0.08%"
            trend="success"
            style={{ grow: 1, basis: 220 }}
            footer={
              <UIArcSparkline
                label="Error rate trend"
                values={ERROR_TREND}
                tone="success"
                area
                interactive
                width={190}
                height={46}
              />
            }
          />
        </Row>
      ) : component === "gauge" ? (
        <>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 20, wrap: true }}>
            <UIArcGauge
              value={gaugeValue}
              label="Cluster Load"
              detail="16 cores allocated"
              thresholds={GAUGE_THRESHOLDS}
              min={0}
              max={100}
            />
            <UIArcGauge
              value={84}
              label="Memory Quota"
              detail="Semicircle mode"
              semicircle
              thresholds={GAUGE_THRESHOLDS}
              min={0}
              max={100}
            />
          </Row>
          <Row style={{ w: "fill", minW: 0, direction: "horizontal", align: "center", gap: 8, wrap: true }}>
            {[38, 76, 94].map((target) => (
              <UIArcButton
                key={target}
                label={String(target) + "%"}
                text={String(target) + "%"}
                variant="secondary"
                size="small"
                onClick={() => gaugeValue.set(target)}
              />
            ))}
          </Row>
        </>
      ) : component === "activity-heatmap" ? (
        <UIArcActivityHeatmap
          label="Workspace Activity"
          title="Workspace Activity"
          data={pick === "empty" ? [] : ACTIVITY_DAYS}
          period="the last 24 weeks"
          unit="commit"
          selected={heatSelected}
        />
      ) : (
        <Text>Unknown social/charts fixture: {component}</Text>
      )}
    </Column>
  );
}
