import { WorkspaceSettingsBlock } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Form-validated SettingsSection cards with TagInput domains, switches, and dirty-state ConfirmMorph save bar.",
    keywords: "workspace settings form field taginput switch confirmmorph dirty",
    whenToUse: [
      "Provide structured workspace configuration with explicit unsaved-change tracking and one-click discard or save.",
    ],
    code: `kit.SettingsSection("General", kit.CardOptions{}, fieldsFn)
kit.TagInput(domains, suggestions, kit.InputOptions{Label: "Allowed domains"})
kit.ConfirmMorph("Save changes", saveFn, kit.ConfirmMorphOptions{DoneLabel: "Saved"})`,
    api: [
      { name: "style", type: "StyleSpec | (() => StyleSpec)", defaultValue: "—", description: "Overrides the outer surface style." },
      { name: "label", type: "Reactive<string>", defaultValue: "—", description: "Sets the outer surface accessibility label." },
    ],
    keyboard: [
      { keys: "Tab / Shift+Tab", description: "Move across workspace name, region, domain tags, switches and save controls." },
      { keys: "Enter", description: "Add a domain tag or confirm Save." },
      { keys: "Arrow keys", description: "Change the primary region select option." },
    ],
    accessibility: "Fields expose labels with description and inline errors, the tag input announces removable domain tags, switches expose role=switch, and the dirty bar state is text.",
    related: ["Notification matrix", "Team & access", "Tag input"],
  },
  () => <WorkspaceSettingsBlock />
);
