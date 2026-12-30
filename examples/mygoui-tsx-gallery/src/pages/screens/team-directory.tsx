import { TeamDirectoryScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Organization directory with office timezone and department filters, Cards/Table toggle, member profile Drawer, and Invite dialog.",
    code: `kit.AvatarWith(member.Name, kit.AvatarOptions{Size: kit.AvatarMD, Status: kit.AvatarOnline})
galleryIDTable(memberIDs, cols, cellFn, kit.TableOptions{Label: "Team directory"})`,
    api: [],
    keyboard: [],
    accessibility: "Directory app with office/timezone sidebar, search and department filters, Cards/Table layout toggle, member profile drawer with status buttons and invite dialog.",
    related: ["Team & access", "Account health", "UIArc Avatar"],
  },
  () => <TeamDirectoryScreen />
);
