import { Menu } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { NotificationBell } from "./NotificationBell";

type TeacherTopbarProps = { onOpenSidebar: () => void };

export function TeacherTopbar({ onOpenSidebar }: TeacherTopbarProps) {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const section = pathname.startsWith("/teacher/videos")
    ? "Video tương tác"
    : pathname.startsWith("/teacher/infographics")
      ? "Học liệu trực quan"
      : null;

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center gap-3 border-b border-line bg-white px-5 lg:px-8">
      <button type="button" aria-label="Mở thanh điều hướng" onClick={onOpenSidebar}
        className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-ink transition hover:bg-canvas lg:hidden">
        <Menu className="size-5" />
      </button>
      <p className="min-w-0 truncate text-sm font-extrabold text-ink sm:text-lg"
        title={section ?? session?.name ?? "WebStudy"}>
        {section ?? (session?.name ? `Xin chào, ${session.name} 👋` : "WebStudy")}
      </p>
      <div className="ml-auto"><NotificationBell /></div>
    </header>
  );
}
