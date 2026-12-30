import {
  HeadlessCopyButton,
  type HeadlessCopyButtonProps,
  type HeadlessCopyButtonState,
} from "../headless/controls/index";
import { UIArcButton } from "./button";
import { UIArcIcon, UIARC_ICONS } from "./icons";

export interface UIArcCopyButtonProps extends HeadlessCopyButtonProps {}

/** UIArc copy button: secondary action that morphs into a copied check state. */
export function UIArcCopyButton(props: UIArcCopyButtonProps): unknown {
  const render = (state: HeadlessCopyButtonState) => (
    <UIArcButton
      label={state.label}
      text={state.label}
      variant="secondary"
      disabled={props.disabled}
      leading={
        <UIArcIcon
          svg={() => (state.copied() ? UIARC_ICONS.Check : UIARC_ICONS.Copy)}
          size={15}
          tone="inherit"
        />
      }
      onClick={state.copy}
    />
  );
  return (
    <HeadlessCopyButton
      {...props}
      render={props.render || render}
    />
  );
}
