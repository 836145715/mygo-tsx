import { Box, ButtonBase, Column, For, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { HeadlessCarousel } from "../headless/display/index";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale, type BadgeTone } from "../theme";
import { UIArcBadge } from "./badge";
import { UIArcIcon } from "./icons";
import { uiarcMotion, uiarcTheme } from "./styles";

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

/** Paged card carousel with circular prev/next buttons, capsule dots and keyboard navigation. */
export function UIArcCarousel(props: UIArcCarouselProps): unknown {
  const { t, reduce } = uiarcTheme();
  const slides = () => asSlides(readReactive<CarouselSlide[]>(props.slides, []));
  const slideWidth = props.slideWidth === undefined ? 260 : props.slideWidth;
  const gap = props.gap === undefined ? 14 : props.gap;
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 10 }),
    props.style
  );
  return (
    <HeadlessCarousel
      count={() => slides().length}
      index={props.index}
      defaultIndex={props.defaultIndex}
      loop={props.loop}
      label={props.label || (() => "Carousel")}
      onIndexChange={props.onIndexChange}
      style={style}
      hidden={props.hidden}
      key={props.key}
      render={(state) => {
        const labelAt = (index: number, count: number) => {
          const base = strOf(props.label);
          const suffix = count > 0 ? " " + (index + 1) + " of " + count : "";
          return base ? base + suffix : "Slide" + suffix;
        };
        const total = () => state.count();
        const canPrev = () => Boolean(props.loop) || !state.atStart();
        const canNext = () => Boolean(props.loop) || !state.atEnd();
        const trackStyle = (): StyleSpec => ({
          direction: "horizontal",
          align: "stretch",
          gap,
          w: "fit",
          x: -state.index() * (slideWidth + gap),
          animate: uiarcMotion(reduce()),
        });
        return (
          <Column
            role="group"
            label={() => labelAt(state.index(), total())}
            style={{ w: "fill", minW: 0, gap: 10 }}
          >
            <Box style={{ w: "fill", minW: 0, overflow: "clip" }}>
              <Row style={trackStyle}>
                <For each={slides} key={(slide: CarouselSlide) => slide.id || slide.title || "slide"}>
                  {(slide: CarouselSlide) => (
                    <Box
                      style={mergeStyle(
                        (): StyleSpec => ({
                          w: slideWidth,
                          minW: slideWidth,
                          h: props.height || 156,
                          p: 16,
                          radius: 16,
                          borderWidth: 1,
                          borderColor: t().border,
                          bg: t().surface,
                          overflow: "clip",
                          shrink: 0,
                        }),
                        props.slideStyle
                      )}
                    >
                      {slide.content !== undefined ? (
                        slide.content
                      ) : (
                        <Column style={{ w: "fill", minW: 0, gap: 8 }}>
                          <Row style={{ direction: "horizontal", align: "center", justify: "spaceBetween", gap: 8 }}>
                            <Text style={(): StyleSpec => ({ fg: t().foreground, fontSize: TypeScale.base, fontWeight: 600, noWrap: true })}>
                              {slide.title || "Slide"}
                            </Text>
                            {slide.tag ? (
                              <UIArcBadge text={slide.tag} tone={slide.tone || "neutral"} pill size="small" />
                            ) : null}
                          </Row>
                          <Text style={(): StyleSpec => ({ fg: t().textSecondary, fontSize: TypeScale.sm, lineHeight: 1.45, noWrap: false })}>
                            {slide.description || ""}
                          </Text>
                          {slide.note ? (
                            <Text style={(): StyleSpec => ({ fg: t().textMuted, fontSize: 12, lineHeight: 1.4, noWrap: false })}>
                              {slide.note}
                            </Text>
                          ) : null}
                        </Column>
                      )}
                    </Box>
                  )}
                </For>
              </Row>
            </Box>
            <Row
              style={(): StyleSpec => ({
                w: "fill",
                minW: 0,
                direction: "horizontal",
                align: "center",
                justify: "end",
                gap: 8,
              })}
            >
              <Row style={{ direction: "horizontal", align: "center", gap: 6, grow: 1, minW: 0, justify: "start" }}>
                {props.showDots === false ? null : (
                  <For each={slides} key={(slide: CarouselSlide) => slide.id || slide.title || "slide"}>
                    {(slide: CarouselSlide) => {
                      const i = slides().indexOf(slide);
                      return (
                        <ButtonBase
                          label={"Go to slide " + (i + 1)}
                          accessSelected={() => state.index() === i}
                          style={(): StyleSpec => ({
                            w: state.index() === i ? 18 : 8,
                            h: 8,
                            minW: state.index() === i ? 18 : 8,
                            minH: 8,
                            px: 0,
                            py: 0,
                            radius: 9999,
                            borderWidth: 0,
                            bg: state.index() === i ? t().accent : t().borderStrong,
                            cursor: "pointer",
                            animate: { duration: reduce() ? -1 : 180, easing: "easeOut", pose: true, colors: true },
                          })}
                          onClick={() => state.goTo(i)}
                        />
                      );
                    }}
                  </For>
                )}
              </Row>
              <ButtonBase
                label="Previous slide"
                disabled={() => !canPrev()}
                style={(): StyleSpec => ({
                  w: 30,
                  h: 30,
                  minW: 30,
                  minH: 30,
                  px: 0,
                  py: 0,
                  radius: 9999,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surface,
                  fg: t().foreground,
                  cursor: canPrev() ? "pointer" : "default",
                  opacity: canPrev() ? 1 : 0.45,
                  hover: canPrev() ? { bg: t().surfaceMuted } : undefined,
                  animate: uiarcMotion(reduce()),
                })}
                onClick={state.prev}
              >
                <UIArcIcon name="ChevronLeft" size={15} tone="inherit" />
              </ButtonBase>
              <ButtonBase
                label="Next slide"
                disabled={() => !canNext()}
                style={(): StyleSpec => ({
                  w: 30,
                  h: 30,
                  minW: 30,
                  minH: 30,
                  px: 0,
                  py: 0,
                  radius: 9999,
                  borderWidth: 1,
                  borderColor: t().border,
                  bg: t().surface,
                  fg: t().foreground,
                  cursor: canNext() ? "pointer" : "default",
                  opacity: canNext() ? 1 : 0.45,
                  hover: canNext() ? { bg: t().surfaceMuted } : undefined,
                  animate: uiarcMotion(reduce()),
                })}
                onClick={state.next}
              >
                <UIArcIcon name="ChevronRight" size={15} tone="inherit" />
              </ButtonBase>
            </Row>
          </Column>
        );
      }}
    />
  );
}
