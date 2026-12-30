import { AuthOnboardingBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Three-step authentication and workspace setup wizard featuring inline validation and 6-digit OTPInput.",
    keywords: "auth onboarding steps otpinput verification wizard",
    whenToUse: [
      "Guide new users through credential verification, 6-digit OTP entry, and initial workspace provisioning in one cohesive surface.",
    ],
    code: `kit.Steps(steps, step, kit.StepsOptions{Label: "Onboarding progress"})
kit.OTPInput(otpCode, kit.OTPInputOptions{Length: 6, Groups: []int{3, 3}})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move between wizard steps, fields, OTP slots and actions." },
      { keys: "Enter / Space", description: "Continue, fill demo code, resend, verify, launch or restart the flow." },
      { keys: "Arrow keys", description: "Move between clickable onboarding step markers." },
    ],
    accessibility: "Steps form a named progress control, field errors are shown with role=alert, and the OTP field groups six labelled digit inputs.",
    related: ["Workspace settings", "Team & access", "OTP field"],
  },
  () => <AuthOnboardingBlock />
);
