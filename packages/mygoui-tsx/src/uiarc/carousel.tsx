import { Box, ButtonBase, For, Row, ScrollView, Show, Text } from "@mygo-tsx/core";
import type { NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { HeadlessCarousel, type HeadlessCarouselState } from "../headless/display/index";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { Radii, TypeScale, type BadgeTone } from "../theme";
import { UIArcBadge } from "./badge";
import { UIArcButton } from "./button";
import { UIArcCard } from "./card";
import { UIArcIcon } from "./icons";
import { uiarcSpring, uiarcTheme } from "./styles";

interface CarouselSlide {
  id?: string;
  title?: string;
  description?: string;
  tag?: string;
  tone?: BadgeTone;
  note?: string;
  content?: unknown;
}

export interface UIArcCarouselProps {
  slides: Reactive<CarouselSlide[]>;
  index?: Reactive<number>;
  defaultIndex?: number;
  loop?: boolean;
  showDots?: boolean;
  showArrows?: boolean;
  label?: Reactive<string>;
  height?: number;
  slideWidth?: number;
  gap?: number;
  onIndexChange?: (index: number) => void;
  style?: StyleSpec | (() => StyleSpec);
  slideStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asSlides(raw: unknown): CarouselSlide[] {
  return Array.isArray(raw) ? (raw as CarouselSlide[]) : [];
}

/** Paged card carousel with horizontal snap scroll, capsules dots and keyboard navigation. */
export function UIArcCarousel(props: UIArcCarouselProps): unknown {
  const { t, reduce } = uiarcTheme();
  const slides = () => asSlides(readReactive<CarouselSlide[]>(props.slides, []));
  const slideWidth = props.slideWidth === undefined || props.slideWidth <= 0 ? 300 : props.slideWidth;
  const gap = props.gap === undefined || props.gap <= 0 ? 14 : props.gap;
  const label = () => {
    const raw = strOf(props.label);
    return raw === "" ? "Carousel" : raw;
  };
  const slideRefs: { current: NodeHandle | null }[] = [];
  const refFor = (index: number): ((node: NodeHandle | null) => void) => {
    return (node: NodeHandle | null) => {
      slideRefs[index] = { current: node };
    };
  };
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 12 }),
    props.style
  );
  const scrollToSlide = (index: number) => {
    const handle = slideRefs[index]?.current;
    if (!handle) return;
    const animation = reduce() ? undefined : { spring: uiarcSpring("smooth") };
    handle.scrollIntoView({ align: "start", nearestContainer: true, animation });
  };
  const goTo = (state: HeadlessCarouselState, raw: number) => {
    const n = state.count();
    if (n <= 0) return;
    let idx = Math.round(raw);
    if (props.loop) {
      idx = ((idx % n) + n) % n;
    } else {
      idx = Math.max(0, Math.min(n - 1, idx));
    }
    if (idx === state.index()) return;
    state.goTo(idx);
  };
  return (
    <HeadlessCarousel
      count={() => slides().length}
      index={props.index}
      defaultIndex={props.defaultIndex}
      loop={props.loop}
      label={label}
      focusable
      keyboard
      onIndexChange={props.onIndexChange}
      onNavigate={scrollToSlide}
      style={style}
      hidden={props.hidden}
      key={props.key}
      render={(state) => {
        const total = () => state.count();
        const canPrev = () => Boolean(props.loop) || !state.atStart();
        const canNext = () => Boolean(props.loop) || !state.atEnd();
        const dotMotion = (): StyleSpec["animate"] =>
          reduce()
            ? { duration: -1, width: true, colors: true }
            : { spring: uiarcSpring("snappy"), width: true, colors: true };
        return (
          <>
            <ScrollView
              scrollSnap="paged"
              scrollbars={false}
              fadeEdges={{ edges: "horizontal", size: 36 }}
              style={{ w: "fill", minW: 0, overflow: "scrollX" }}
            >
              <Row style={{ direction: "horizontal", align: "stretch", gap, pt: 4, pb: 4, pl: 2, pr: 2 }}>
                <For each={slides} key={(slide: CarouselSlide, i: number) => slide.id || slide.title || String(i)}>
                  {(slide: CarouselSlide, i: number) => (
                    <Box
                      ref={refFor(i)}
                      style={mergeStyle(
                        (): StyleSpec => ({
                          w: slideWidth,
                          shrink: 0,
                          snapAlign: "start",
                        }),
                        props.slideStyle
                      )}
                    >
                      {slide.content !== undefined ? (
                        slide.content
                      ) : (
                        <UIArcCard
                          title={slide.title || ""}
                          description={slide.description || ""}
                          header={
                            slide.tag ? (
                              <UIArcBadge text={slide.tag} tone={slide.tone || "neutral"} pill />
                            ) : undefined
                          }
                          style={{ w: "fill", p: 16 }}
                        >
                          <Show when={() => Boolean(slide.note)}>
                            <Text
                              style={(): StyleSpec => ({
                                fg: t().textMuted,
                                fontSize: TypeScale.xs,
                                lineHeight: 1.4,
                                noWrap: false,
                              })}
                            >
                              {slide.note || ""}
                            </Text>
                          </Show>
                        </UIArcCard>
                      )}
                    </Box>
                  )}
                </For>
              </Row>
            </ScrollView>
            <Show when={() => total() > 1}>
              <Row
                style={{
                  direction: "horizontal",
                  align: "center",
                  justify: "spaceBetween",
                  w: "fill",
                  minW: 0,
                  gap: 12,
                }}
              >
                <Show when={() => props.showDots !== false} fallback={<Box style={{ grow: 1 }} />}>
                  <Row role="tablist" label={() => label() + " slides"} style={{ direction: "horizontal", align: "center", gap: 6 }}>
                    <For each={slides} key={(_slide: CarouselSlide, i: number) => (_slide.id || _slide.title || String(i))}>
                      {(_slide: CarouselSlide, i: number) => (
                        <ButtonBase
                          label={"Slide " + (i + 1) + " of " + total()}
                          role="tab"
                          accessSelected={() => state.index() === i}
                          style={(): StyleSpec => {
                            const current = state.index() === i;
                            return {
                              h: 6,
                              minH: 6,
                              px: 0,
                              py: 0,
                              radius: Radii.pill,
                              borderWidth: 0,
                              w: current ? 22 : 6,
                              bg: current ? t().foreground : t().borderStrong,
                              hover: current ? undefined : { bg: t().textMuted },
                              cursor: "pointer",
                              animate: dotMotion(),
                            };
                          }}
                          onClick={() => goTo(state, i)}
                        />
                      )}
                    </For>
                  </Row>
                </Show>
                <Show when={() => props.showArrows !== false}>
                  <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
                    <UIArcButton
                      label="Previous slide"
                      variant="secondary"
                      size="small"
                      disabled={() => !canPrev()}
                      style={() => ({
                        w: 32,
                        h: 32,
                        minW: 32,
                        minH: 32,
                        p: 0,
                        radius: Radii.pill,
                      })}
                      onClick={() => goTo(state, state.index() - 1)}
                    >
                      <UIArcIcon name="ChevronLeft" size={16} accessHidden />
                    </UIArcButton>
                    <UIArcButton
                      label="Next slide"
                      variant="secondary"
                      size="small"
                      disabled={() => !canNext()}
                      style={() => ({
                        w: 32,
                        h: 32,
                        minW: 32,
                        minH: 32,
                        p: 0,
                        radius: Radii.pill,
                      })}
                      onClick={() => goTo(state, state.index() + 1)}
                    >
                      <UIArcIcon name="ChevronRight" size={16} accessHidden />
                    </UIArcButton>
                  </Row>
                </Show>
              </Row>
            </Show>
          </>
        );
      }}
    />
  );
}
