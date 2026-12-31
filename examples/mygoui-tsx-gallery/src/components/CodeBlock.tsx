import { Column } from "@mygo-tsx/core";
import { UIArcCodeBlock, type Appearance } from "mygoui-tsx";
import { useViewport } from "../responsive";

type ReactiveText = string | (() => string);

export interface CodeBlockProps {
  app: Appearance;
  code: ReactiveText;
  filename?: ReactiveText;
  language?: ReactiveText;
  caption?: ReactiveText;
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
          code={code}
          filename={filename === undefined ? "example.tsx" : filename}
          language={language === undefined ? "tsx" : language}
          caption={caption === undefined ? "" : caption}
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
