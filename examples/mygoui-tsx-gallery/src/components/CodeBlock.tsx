import { Column } from "@mygo-tsx/core";
import { UIArcCodeBlock, type Appearance } from "mygoui-tsx";
import { useViewport } from "../responsive";

export interface CodeBlockProps {
  app: Appearance;
  code: string;
  filename?: string;
  language?: string;
  caption?: string;
  lineNumbers?: boolean;
  wrap?: boolean;
}

/** Gallery chrome code sample: uses the real UIArc CodeBlock highlighter. */
export function CodeBlock(props: CodeBlockProps) {
  const { code, filename, language, caption, lineNumbers, wrap } = props;
  const vp = useViewport();
  const phone = () => vp.isPhone();
  return (
    <Column label="code-block" style={{ w: "fill", minW: 0, gap: 8 }}>
      <Column label="code-scroll" style={{ w: "fill", minW: 0 }}>
        <UIArcCodeBlock
          code={code || ""}
          filename={filename || "example.tsx"}
          language={language || "tsx"}
          caption={caption || ""}
          lineNumbers={lineNumbers !== false}
          wrap={Boolean(wrap)}
          maxHeight={phone() ? 220 : 320}
          hideHeader={false}
          notifyToast
        />
      </Column>
    </Column>
  );
}
