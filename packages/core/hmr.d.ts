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

export const hot: HotContext;
