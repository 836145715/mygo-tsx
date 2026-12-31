import { TeamDirectoryScreen } from "mygoui-tsx";
import { defineGalleryPage } from "../gallery-page";

export default defineGalleryPage(
  {
    summary: "Organization directory with office timezone and department filters, Cards/Table toggle, member profile Drawer, and Invite dialog.",
    keywords: "team directory people org office timezone avatar table drawer invite",
    whenToUse: [
      "Browse distributed team members by office timezone and department with quick profile inspection and onboarding invites.",
    ],
    code: `kit.AvatarWith(member.Name, kit.AvatarOptions{Size: kit.AvatarMD, Status: kit.AvatarOnline})
galleryIDTable(memberIDs, cols, cellFn, kit.TableOptions{Label: "Team directory"})`,
    api: [],
    keyboard: [],
    accessibility: "Directory app with office/timezone sidebar, search and department filters, Cards/Table layout toggle, member profile drawer with status buttons and invite dialog.",
    related: ["Team & access", "Account health", "UIArc Avatar"],
  },
  () => <TeamDirectoryScreen />
);
