import { HeadlessMenu, type HeadlessMenuProps } from "../headless/overlays/index";
import { mergeStyle } from "../headless/utils";
import { uiarcAnchorFace, uiarcTheme } from "./styles";

export interface UIArcMenuProps extends HeadlessMenuProps {}

/** UIArc menu: styled trigger button over MyGo's native popup menu layer. */
export function UIArcMenu(props: UIArcMenuProps): unknown {
  const { t, reduce } = uiarcTheme();
  const triggerStyle = mergeStyle(() => uiarcAnchorFace(t(), reduce()), props.style);
  return <HeadlessMenu {...props} style={triggerStyle} />;
}
