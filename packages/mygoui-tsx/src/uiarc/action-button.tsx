import { UIArcButton, type UIArcButtonProps } from "./button";
import { UIArcIcon, type UIArcIconName } from "./icons";

export interface UIArcActionButtonProps extends UIArcButtonProps {
  /** Leading inline SVG icon name. */
  icon?: UIArcIconName;
  /** Render only the icon with the label kept for accessibility. */
  iconOnly?: boolean;
}

/** UIArc action button: compact button with a built-in leading icon slot. */
export function UIArcActionButton(props: UIArcActionButtonProps = {}): unknown {
  const { icon, iconOnly, ...rest } = props;
  const leadingIcon = icon ? <UIArcIcon name={icon} size={16} tone="inherit" /> : rest.leading;
  if (iconOnly) {
    const label =
      props.label !== undefined
        ? props.label
        : () => {
          const v: any = props.text;
          if (v === undefined || v === null) return "";
          if (typeof v === "function") return String(v() ?? "");
          if (typeof v === "object" && typeof v.get === "function") return String(v.get() ?? "");
          return String(v);
        };
    return (
      <UIArcButton
        {...rest}
        text={undefined}
        children={null}
        leading={leadingIcon}
        label={label}
      />
    );
  }
  return <UIArcButton {...rest} leading={leadingIcon} />;
}
