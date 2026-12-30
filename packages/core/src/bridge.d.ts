// Ambient declarations for the virtual "__mygo_bridge" host module injected by
// the Go runtime (see runtime/bridge.js). Used only for source type checking;
// the CLI/esbuild build resolves the virtual module at runtime. Keep these
// signatures aligned with runtime/bridge.js (JSON/string marshalling is done
// by the bridge wrapper) and the Go bridge host table in reconciler/bridge.go.

declare module "__mygo_bridge" {
  export function registerStyles(styles: Record<number, unknown>): void;
  export function createNode(type: string, props?: unknown): number;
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
  /** Returns JSON `{width, height, ready}` as a string (parsed by core window.ts). */
  export function windowSize(): string;
  export function subscribeWindowSize(cbId: number): void;
  export function storeSnapshot(): string;
  export function storeContext(): string;
  export function storeSet(key: string, entry: unknown): void;
  export function storeDelete(key: string): void;
  export function storeDiagnostic(key: string, reason: string): void;
  export function focusNode(id: number, options?: unknown): void;
  export function setChangedNode(id: number): void;
  /** Returns JSON `{x, y, width, height, valid}` as a string (parsed by core ref.ts). */
  export function nodeBounds(id: number): string;
  export function scrollIntoView(id: number, options?: unknown): void;
  export function scrollTo(id: number, options?: unknown): void;
  export function scrollBy(id: number, options?: unknown): void;
  /** Returns JSON ScrollMetrics `{offset, maxOffset, viewport, content, edges, scrolling, valid}`. */
  export function scrollMetrics(id: number): string;
  /** Returns HostCapabilities JSON as a string. */
  export function hostCapabilities(): string;
  /** Returns HostWindowState JSON as a string. */
  export function hostWindowState(): string;
  export function hostSubscribeWindowState(cbId: number): void;
  export function hostSubscribeFileDrop(cbId: number): void;
  export function hostUnsubscribeFileDrop(cbId: number): void;
  export function hostClipboardWriteText(text: string): Promise<void>;
  export function hostClipboardReadText(): Promise<string>;
  export function hostOpenURL(url: string): Promise<void>;
  /** Returns a JSON array string of picked paths. */
  export function hostPickFiles(optionsJson: string): Promise<string>;
  /** Returns HostWindowState JSON as a string. */
  export function hostWindowStateQuery(): Promise<string>;
  export function hostSetWindowZoom(zoom: number): Promise<number>;
}
