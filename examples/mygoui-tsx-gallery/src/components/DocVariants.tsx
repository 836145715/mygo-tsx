import { For } from "@mygo-tsx/core";
import type { Appearance } from "mygoui-tsx";
import type { ControlDocRenderer, ControlPreviewProps } from "../pages/controls/types";

export interface DocVariantsProps {
  app: Appearance;
  signals: ControlPreviewProps["signals"];
  moduleId: () => string;
  variants: () => ControlDocRenderer | undefined;
}

/** Reference Variants & States section; page supplies the state showcase. */
export function DocVariants(props: DocVariantsProps) {
  const { app, signals, moduleId, variants } = props;
  const render = () => {
    const fn = variants();
    return typeof fn === "function" ? fn : null;
  };
  return (
    <For each={() => [moduleId() + "|variants"]} key={(raw: string) => raw}>
      {(_raw: string) => {
        const fn = render();
        return fn ? fn({ signals, app }) : null;
      }}
    </For>
  );
}
