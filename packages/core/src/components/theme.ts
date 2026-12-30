// Theme provider host descriptor with nested JS theme scope context.
import { host } from "../jsx";
import { useContext } from "../context";
import { ThemeContext, createThemeScope } from "../theme-context";

export function ThemeProvider(props: any = {}): any {
  const parent = useContext(ThemeContext);
  const scope = createThemeScope(parent, props);
  const { children, key: _key, ...rest } = props;
  const node = host("ThemeProvider", { ...rest, children });
  return {
    kind: "context",
    context: ThemeContext,
    value: scope,
    children: node,
    key: props.key,
  };
}

/** Alias of ThemeProvider for subtree-scoped theme/token overrides. */
export function ThemeScope(props: any = {}): any {
  return ThemeProvider(props);
}
