import { OfficeBuildShell } from "@/components/office/OfficeBuildShell";
import "./office-build.css";

export default function OfficeLayout({ children }: { children: React.ReactNode }) {
  return <OfficeBuildShell>{children}</OfficeBuildShell>;
}
