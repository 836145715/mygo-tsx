import { TeamAccessBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Manage workspace members, roles and invitations with an inline role editor and dialog.",
    code: "import { TeamAccessBlock } from \"mygoui-tsx\";\n\n<TeamAccessBlock />",
    api: [
    { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
    { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    { name: "Invite member dialog", type: "UIArcDialog + Field", defaultValue: "closed", description: "Collect an email and role, then append a pending member." },
    ],
    keyboard: [
    { keys: "Enter / Space", description: "Select a member row or activate actions." },
    { keys: "Esc", description: "Dismiss the invite dialog." },
    ],
    accessibility: "Member rows are named buttons; the invite form uses labelled fields and a named radio group inside a modal dialog.",
    related: ["Workspace settings", "Notification matrix", "UIArc Field"],
  },
  () => <TeamAccessBlock />
);