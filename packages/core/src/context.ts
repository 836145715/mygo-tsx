// Lightweight generic Context/Provider/useContext scoped values.
//
// Providers are tree entries whose values live on the owner chain of the
// elements they mount. Components read the nearest provider through
// useContext() during render/setup; reactive reads inside getters/styles
// continue to go through signals held in the context value.
import { getCurrentOwner, type Owner } from "./reactive";
import { isSignalLike } from "./text";

export interface Context<T> {
  readonly defaultValue: T;
  Provider: (props?: any) => any;
}

const providerContexts = new WeakMap<Function, Context<any>>();
const ownerContexts = new WeakMap<Owner, Map<Context<any>, any>>();

export function createContext<T>(defaultValue: T): Context<T> {
  const ctx = {
    defaultValue,
    Provider: null as any,
  } as Context<T>;
  const provider = (props: any = {}) => ({
    kind: "context",
    context: ctx,
    value: props.value,
    children: props.children,
    key: props.key,
  });
  providerContexts.set(provider, ctx);
  ctx.Provider = provider;
  return ctx;
}

/** @internal Resolve the Context behind a Provider JSX type. */
export function contextForProvider(type: any): Context<any> | null {
  if (typeof type !== "function") return null;
  return providerContexts.get(type) || null;
}

/** @internal Attach/replace one context value on an owning entry. */
export function setOwnerContext(owner: Owner, ctx: Context<any>, value: any): void {
  let map = ownerContexts.get(owner);
  if (!map) {
    map = new Map();
    ownerContexts.set(owner, map);
  }
  map.set(ctx, value);
}

/** @internal Look up the nearest provided value for ctx in owner chain. */
export function lookupContext<T>(ctx: Context<T>): T {
  let owner: Owner | null = getCurrentOwner();
  while (owner) {
    const map = ownerContexts.get(owner);
    if (map && map.has(ctx)) return map.get(ctx) as T;
    owner = owner.parent;
  }
  return ctx.defaultValue;
}

/** Read the nearest provided value for ctx (default outside a Provider). */
export function useContext<T>(ctx: Context<T>): T {
  return lookupContext(ctx);
}

/** @internal Whether a Provider value is reactive (getter or Signal). */
export function isReactiveContextValue(value: any): boolean {
  return typeof value === "function" || isSignalLike(value);
}

/** @internal Resolve a Provider value at the current reactive evaluation. */
export function resolveContextValue(value: any): any {
  if (typeof value === "function") return value();
  if (isSignalLike(value)) return value.get();
  return value;
}
