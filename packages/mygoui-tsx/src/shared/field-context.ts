// Field validation context: lets UIArc input shells mark themselves invalid
// when an enclosing UIArcField has a touched error, and lets the field learn
// about blur/touch from native editor focus changes.
import { createContext, useContext } from "@mygo-tsx/core";

export interface FieldContextValue {
  /** Whether the enclosing field currently shows a validation error. */
  invalid: () => boolean;
  /** Mark the enclosing field touched (call when a custom control blurs). */
  touch: () => void;
  /** Current visible error message, empty when valid or untouched (MyGo Field.Error). */
  error: () => string;
  /** Enclosing field label text, empty when unset (fallback control accessible name). */
  label: () => string;
  /** Enclosing field description/help text, empty when unset. */
  description: () => string;
}

const emptyFieldContext: FieldContextValue = {
  invalid: () => false,
  touch: () => {},
  error: () => "",
  label: () => "",
  description: () => "",
};

export const FieldContext = createContext<FieldContextValue>(emptyFieldContext);

export function useFieldContext(): FieldContextValue {
  return useContext(FieldContext);
}
