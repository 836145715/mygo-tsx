import { TeamAccessBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Searchable member directory with inline role Select, Popconfirm removal, and Invite member Dialog.",
    keywords: "team access rbac members invite dialog popconfirm filtertoolbar",
    whenToUse: [
      "Manage workspace member invitations, live role updates, and guarded access revocation in one view.",
    ],
    code: `kit.FilterToolbar(filters, kit.FilterToolbarOptions{Query: query, Fields: fields})
kit.DataTable(filtered, keyFn, cols, cellFn, kit.TableOptions{Label: "Team members"})
kit.Dialog(inviteOpen, kit.ModalOptions{Title: "Invite team member"}, formFn)`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move through filters, member table cells, inline role selects and actions." },
      { keys: "Arrow keys", description: "Navigate table cells and select options." },
      { keys: "Enter / Space", description: "Toggle row selection, open a popconfirm, or activate actions." },
      { keys: "Esc", description: "Close the invite dialog or popconfirm." },
    ],
    accessibility: "The member table is a named grid with checkbox selection, inline role selectors are labelled per member, and the invite dialog is named with inline validation errors.",
    related: ["Workspace settings", "Account health", "UIArc Filter toolbar"],
  },
  () => <TeamAccessBlock />
);
