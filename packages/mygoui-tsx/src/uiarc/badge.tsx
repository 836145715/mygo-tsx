import { Badge, type BadgeProps } from "../components/index";

export interface UIArcBadgeProps extends BadgeProps {}

/** UIArc badge: soft Oklab-tinted status/count label with optional dot. */
export function UIArcBadge(props: UIArcBadgeProps = {}): unknown {
  return Badge(props);
}
