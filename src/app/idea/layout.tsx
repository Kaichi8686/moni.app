import { OfficeBuildShell } from "@/components/office/OfficeBuildShell";
import "../office/office-build.css";

/**
 * Office is embedded in IdeaHub (`?spark=office`). Load the same build CSS +
 * fonts here so theme, buttons, and motion are not blank outside `/office`.
 */
export default function IdeaLayout({ children }: { children: React.ReactNode }) {
  return <OfficeBuildShell>{children}</OfficeBuildShell>;
}
