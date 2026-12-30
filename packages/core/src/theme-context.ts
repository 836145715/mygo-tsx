// Theme scope context: nested ThemeProvider/ThemeScope values and custom
// theme token lookup for TSX components (see context.ts for generic Context).
import { createContext, useContext } from "./context";
import { isSignalLike } from "./text";

export interface ThemeScopeValue {
  /** "light" | "dark" or "inherit" when not overridden in this scope. */
  readonly theme: "light" | "dark" | "inherit";
  /** Accent override (semantic token or hex color) when set. */
  readonly accent?: string;
  /** Spacing override when set. */
  readonly spacing?: number;
  /** Native palette override map when set. */
  readonly palette?: Record<string, string | number>;
  /** Custom semantic tokens merged from this scope and its ancestors. */
  readonly tokens: Readonly<Record<string, unknown>>;
  /** Look up one custom token merged from this scope and its ancestors. */
  token<T = unknown>(name: string): T | undefined;
}

export const ThemeContext = createContext<ThemeScopeValue | null>(null);

const scopeParents = new WeakMap<ThemeScopeValue, ThemeScopeValue | null>();
const scopeTokenReaders = new WeakMap<ThemeScopeValue, () => Record<string, unknown> | undefined>();

function readReactive(value: any): any {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "function") return value();
  if (isSignalLike(value)) return value.get();
  if (typeof value === "object" && typeof value.get === "function") return value.get();
  return value;
}

function readMap(value: any): Record<string, any> | undefined {
  const resolved = readReactive(value);
  if (!resolved || typeof resolved !== "object" || Array.isArray(resolved)) return undefined;
  return resolved as Record<string, any>;
}

function resolveTokenValue(value: any): any {
  if (typeof value === "function") return value();
  if (value && typeof value === "object" && typeof value.get === "function" && typeof value.set === "function") {
    return value.get();
  }
  return value;
}

function createTokensProxy(scope: ThemeScopeValue): Readonly<Record<string, unknown>> {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        return scope.token(prop);
      },
      has(_target, prop) {
        if (typeof prop !== "string") return false;
        return scope.token(prop) !== undefined;
      },
      ownKeys() {
        const keys = new Set<string>();
        const seen = new Set<ThemeScopeValue>();
        for (let cur: ThemeScopeValue | null = scope; cur && !seen.has(cur); cur = scopeParents.get(cur) || null) {
          seen.add(cur);
          const reader = scopeTokenReaders.get(cur);
          const map = reader ? reader() : undefined;
          if (map) for (const key of Object.keys(map)) keys.add(key);
        }
        return Array.from(keys);
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (typeof prop !== "string") return undefined;
        const value = scope.token(prop);
        if (value === undefined) return undefined;
        return { configurable: true, enumerable: true, value, writable: false };
      },
    }
  ) as Readonly<Record<string, unknown>>;
}

export function createThemeScope(parent: ThemeScopeValue | null, props: any): ThemeScopeValue {
  const ownTokens = (): Record<string, unknown> | undefined => {
    const primary = readMap(props.tokens);
    const extended = readMap(props.extendPalette);
    if (!primary && !extended) return undefined;
    if (!primary) return extended;
    if (!extended) return primary;
    return { ...primary, ...extended };
  };
  const scope = {
    get theme(): "light" | "dark" | "inherit" {
      const mode = readReactive(props.theme);
      if (mode === "light" || mode === "dark") return mode;
      return parent ? parent.theme : "inherit";
    },
    get accent(): string | undefined {
      const value = readReactive(props.accent);
      if (typeof value === "string" && value !== "") return value;
      return parent ? parent.accent : undefined;
    },
    get spacing(): number | undefined {
      const value = readReactive(props.spacing);
      if (typeof value === "number" && Number.isFinite(value)) return value;
      return parent ? parent.spacing : undefined;
    },
    get palette(): Record<string, string | number> | undefined {
      const own = readMap(props.palette) as Record<string, string | number> | undefined;
      const inherited = parent ? parent.palette : undefined;
      if (!own) return inherited;
      if (!inherited) return own;
      return { ...inherited, ...own };
    },
    tokens: null as any,
    token<T = unknown>(name: string): T | undefined {
      const own = ownTokens();
      if (own && Object.prototype.hasOwnProperty.call(own, name)) {
        return resolveTokenValue(own[name]) as T;
      }
      return parent ? parent.token<T>(name) : undefined;
    },
  } as ThemeScopeValue;
  scopeParents.set(scope, parent);
  scopeTokenReaders.set(scope, ownTokens);
  (scope as any).tokens = createTokensProxy(scope);
  return scope;
}

const defaultScope: ThemeScopeValue = createThemeScope(null, {});

/** Current nearest theme scope (defaults outside a ThemeProvider). */
export function useTheme(): ThemeScopeValue {
  return useContext(ThemeContext) || defaultScope;
}

/** Flattened custom tokens from the nearest theme scope (reactive proxy). */
export function useTokens(): Readonly<Record<string, unknown>> {
  return useTheme().tokens;
}

/** Read one custom token from the nearest theme scope. */
export function useThemeToken<T = unknown>(name: string): T | undefined {
  return useTheme().token<T>(name);
}
