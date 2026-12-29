// Error reporting to the host session (best-effort; never throws).
import { reportError as bridgeReportError } from "__mygo_bridge";

export function reportError(err: any): void {
  let message = "unknown error";
  let stack = "";
  try {
    if (err && typeof err === "object") {
      message = err.message !== undefined ? String(err.message) : String(err);
      stack = err.stack ? String(err.stack) : "";
    } else {
      message = String(err);
    }
  } catch (_) {}
  try {
    bridgeReportError(message, stack);
  } catch (_) {}
}
