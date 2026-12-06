import { AppFrame } from "@/components/AppFrame";
import { MotionPreferences } from "@/components/MotionPreferences";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <MotionPreferences><AppFrame>{children}</AppFrame></MotionPreferences>;
}
