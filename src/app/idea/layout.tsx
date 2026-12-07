import { OfficeBuildShell } from "@/components/office/OfficeBuildShell";
import "@/app/office/office-build.css";

export default function IdeaLayout({ children }: { children: React.ReactNode }) {
  return <OfficeBuildShell>{children}</OfficeBuildShell>;
}
