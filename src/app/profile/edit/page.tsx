import { AppBottomNav } from "@/components/AppBottomNav";
import { EditProfileForm } from "@/components/profile/EditProfileForm";

export default function ProfileEditPage() {
  return (
    <div className="min-h-[100dvh] bg-[#F3F5F7] pb-bottom-nav">
      <EditProfileForm />
      <AppBottomNav />
    </div>
  );
}
