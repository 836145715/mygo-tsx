// Text and signal-like value adapters shared by components and host mounting.

export function normalizeText(v: any): string {
  return v === undefined || v === null ? "" : String(v);
}

export function isSignalLike(v: any): boolean {
  return (
    !!v &&
    typeof v === "object" &&
    typeof v.get === "function" &&
    typeof v.set === "function"
  );
}

export function toTextProp(value: any): any {
  if (isSignalLike(value)) return value;
  if (typeof value === "function") return value;
  if (Array.isArray(value)) {
    const parts = value.map(toTextProp);
    if (parts.every((p) => typeof p === "string")) return parts.join("");
    return () => parts.map((p) => (typeof p === "function" ? p() : p)).join("");
  }
  if (value === null || value === undefined || typeof value === "boolean") return "";
  if (typeof value === "object") return "";
  return String(value);
}
