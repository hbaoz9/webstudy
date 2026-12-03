import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link, NavLink } from "react-router-dom";

import {
  BookOpen,
  ChartNoAxesCombined,
  ClipboardList,
  Box,
  Gamepad2,
  Globe2,
  GraduationCap,
  Image,
  LayoutDashboard,
  LogOut,
  Video,
  X,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";

type StudentSidebarProps = {
  isOpen: boolean;
  isDesktop: boolean;
  onClose: () => void;
};

const navigationItems = [
  {
    label: "Tổng quan",
    path: "/student/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Lớp học",
    path: "/student/classes",
    icon: GraduationCap,
  },
  {
    label: "Bài học",
    path: "/student/lessons",
    icon: BookOpen,
  },
  {
    label: "Video tương tác",
    path: "/student/videos",
    icon: Video,
  },
  {
    label: "Học liệu trực quan",
    path: "/student/infographics",
    icon: Image,
  },
  {
    label: "Bài tập & Kiểm tra",
    path: "/student/assessments",
    icon: ClipboardList,
  },
  { label: "Trò chơi Địa lí", path: "/student/games", icon: Gamepad2 },
  { label: "Phòng lab 3D", path: "/student/3d-lab", icon: Box },
  { label: "Phòng thực hành", path: "/student/practical-lab", icon: ChartNoAxesCombined },
];

export function StudentSidebar({ isOpen, isDesktop, onClose }: StudentSidebarProps) {
  const { session, signOut, error } = useAuth();
  const sidebarRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen || isDesktop) return;
    previouslyFocusedRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [isOpen, isDesktop, onClose]);

  const handleDrawerKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (!isOpen || isDesktop || event.key !== "Tab") return;
    const focusable = sidebarRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not(:disabled)',
    );
    const first = focusable?.[0];
    const last = focusable?.[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const displayName = session?.name || "Học sinh";

  return (
    <>
      {isOpen && !isDesktop && (
        <button
          type="button"
          aria-label="Đóng menu học sinh"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      <aside
        ref={sidebarRef}
        role={isDesktop ? "complementary" : "dialog"}
        aria-modal={isOpen && !isDesktop ? true : undefined}
        aria-hidden={!isDesktop && !isOpen}
        inert={!isDesktop && !isOpen}
        onKeyDown={handleDrawerKeyDown}
        aria-label="Thanh điều hướng học sinh"
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col bg-ink px-5 py-6 text-white transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}
        <div className="flex items-center justify-between">
          <Link
            to="/student"
            aria-label="WebStudy — Tổng quan học sinh"
            onClick={onClose}
            className="flex items-center gap-3"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-primary">
              <Globe2 className="size-5 text-white" />
            </span>

            <span className="text-lg font-extrabold text-white">
              Web<span className="text-primary-300">Study</span>
            </span>
          </Link>

          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Đóng thanh điều hướng"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-lg text-slate-300 hover:bg-white/10 lg:hidden"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Menu */}
        <nav aria-label="Điều hướng chính" className="mt-8 min-h-0 flex-1 space-y-2 overflow-y-auto">
          {navigationItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-xl px-4 text-sm font-semibold transition ${
                    isActive
                      ? "bg-primary text-white"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="size-[18px] shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Hồ sơ Student */}
        <div className="mt-5 shrink-0 border-t border-white/15 pt-5">
          <div className="flex items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-300/20 text-sm font-extrabold text-primary-300">
              HS
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">
                {displayName}
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Học sinh • Địa lí 10
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { signOut(); }}
            className="mt-3 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-4 shrink-0" />
            Đăng xuất
          </button>
          {error && <p role="alert" className="mt-2 text-xs text-red-300 [overflow-wrap:anywhere]">{error}</p>}
        </div>
      </aside>
    </>
  );
}
