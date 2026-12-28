declare module "host:launcher" {
  export interface LauncherItem {
    key: string;
    text: string;
    detail: string;
    path: string;
    kind: string;
  }

  export interface OpenResult {
    ok: boolean;
    message: string;
    seq: number;
    plugin: string;
  }

  /** Returns the launcher entries bound to this Session's plugin id. */
  export function listItems(): LauncherItem[];

  /** Simulated "open path" host capability; records the open and returns a result. */
  export function openPath(key: string, path: string): OpenResult;
}
