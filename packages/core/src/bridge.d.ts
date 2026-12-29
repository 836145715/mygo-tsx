// Ambient declarations for the virtual "__mygo_bridge" host module injected by
// the Go runtime (see runtime/bridge.js). Used only for source type checking;
// the CLI/esbuild build resolves the virtual module at runtime.

declare module "__mygo_bridge" {
  export function registerStyles(styles: Record<number, unknown>): void;
  export function createNode(type: string, props?: string): number;
  export function createText(initial: string): number;
  export function setProp(id: number, key: string, value: unknown, rev?: number): void;
  export function insertChild(parent: number, child: number, anchor?: number): void;
  export function removeChild(parent: number, child: number): void;
  export function addEvent(id: number, event: string, cbId: number): void;
  export function removeEvent(id: number, event: string, cbId: number): void;
  export function batchCommit(ops?: unknown): void;
  export function reportError(message: string, stack?: string): void;
  export function hmrRegisterSourceMap(
    moduleId: string,
    sourceName: string,
    lineOffset: number,
    mapJSON: string
  ): void;
  export function hmrValidateStyle(specJson: string): void;
  export function windowSize(): { width: number; height: number };
  export function subscribeWindowSize(cbId: number): void;
  export function storeSnapshot(): string;
  export function storeContext(): string;
  export function storeSet(key: string, entry: unknown): void;
  export function storeDelete(key: string): void;
  export function storeDiagnostic(key: string, reason: string): void;
}
