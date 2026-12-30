// Reference FieldState/FormState ports (form.go). A FieldState validates a
// Signal value and gates its error message on touch/blur; FormState composes
// field dirty/pending/valid/validate/reset semantics.
import { signal } from "@mygo-tsx/core";
import type { Signal } from "@mygo-tsx/core";

export class UIArcFieldState<T> {
  private readonly touchedSig: Signal<boolean>;
  private readonly validateFn: (value: T) => string;
  private readonly initial: T;
  private readonly pendingFn: (() => boolean) | undefined;
  private readonly valueSig: Signal<T>;

  constructor(
    value: Signal<T>,
    validate: (value: T) => string,
    pending?: () => boolean
  ) {
    this.valueSig = value;
    this.initial = value.peek();
    this.touchedSig = signal(false);
    this.pendingFn = pending;
    this.validateFn = validate;
  }

  private message(): string {
    try {
      return this.validateFn(this.valueSig.get()) || "";
    } catch (_) {
      return "";
    }
  }

  touched(): boolean {
    return this.touchedSig.get();
  }

  touch(): void {
    this.touchedSig.set(true);
  }

  dirty(): boolean {
    return this.valueSig.get() !== this.initial;
  }

  pending(): boolean {
    return this.pendingFn !== undefined && Boolean(this.pendingFn());
  }

  valid(): boolean {
    return !this.pending() && this.message() === "";
  }

  error(): string {
    if (!this.touched()) return "";
    return this.message();
  }

  reset(): void {
    this.touchedSig.set(false);
    this.valueSig.set(this.initial);
  }
}

export function NewField<T>(
  value: Signal<T>,
  validate: (value: T) => string,
  pending?: () => boolean
): UIArcFieldState<T> {
  return new UIArcFieldState(value, validate, pending);
}

export class UIArcFormState {
  private readonly fields: Array<UIArcFieldState<any>>;

  constructor(...fields: Array<UIArcFieldState<any>>) {
    this.fields = fields.slice();
  }

  dirty(): boolean {
    return this.fields.some((field) => field.dirty());
  }

  pending(): boolean {
    return this.fields.some((field) => field.pending());
  }

  valid(): boolean {
    return this.fields.every((field) => field.valid());
  }

  validate(): boolean {
    for (const field of this.fields) field.touch();
    return this.valid();
  }

  reset(): void {
    for (const field of this.fields) field.reset();
  }
}

export function NewForm(...fields: Array<UIArcFieldState<any>>): UIArcFormState {
  return new UIArcFormState(...fields);
}
