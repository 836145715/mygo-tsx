// Hot module API entry (@mygo-tsx/core/hmr). In HMR artifacts the module
// kernel intercepts this specifier and returns a per-module `hot` object with
// working accept/dispose/data handlers. In legacy (non-HMR) artifacts this
// module is bundled instead and exposes inert no-ops so the same source builds
// and runs without HMR support.

export interface HotContext {
  accept(deps?: string[] | string, callback?: (ctx: HotAcceptContext) => void): HotContext;
  accept(callback: (ctx: HotAcceptContext) => void): HotContext;
  dispose(callback: (data: any) => void): HotContext;
  decline(): HotContext;
  data: any;
}

export interface HotAcceptContext {
  moduleId: string;
  dependency: string | null;
  self: boolean;
  generation: number;
  updatedModules: string[];
  addedModules: string[];
  removedModules: string[];
  data: any;
}

const inertData = {};

export const hot: HotContext = {
  accept() {
    return hot;
  },
  dispose() {
    return hot;
  },
  decline() {
    return hot;
  },
  data: inertData,
};
