// Field validation context: lets UIArc input shells mark themselves invalid
// when an enclosing UIArcField has a touched error, and lets the field learn
// about blur/touch from native editor focus changes.
import { createContext, useContext } from "@mygo-tsx/core";

export interface FieldContextValue {
  invalid: () => boolean;
  touch: () => void;
  /** Visible validation message of the enclosing field, when any. */
  error?: () => string;
}

export const FieldContext = createContext<FieldContextValue>({
  invalid: () => false,
  touch: () => {},
});

export function useFieldContext(): FieldContextValue {
  return useContext(FieldContext);
}
