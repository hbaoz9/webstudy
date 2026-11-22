import { Bell, Compass, GraduationCap, House, ClipboardList, LogOut, ArrowLeft } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";

const destinations = [
  { label: "Hôm nay", path: "/student/dashboard", icon: House },
  { label: "Lớp học", path: "/student/classes", icon: GraduationCap },
  { label: "Bài tập", path: "/student/assessments", icon: ClipboardList },
  { label: "Khám phá", path: "/student/explore", icon: Compass },
] as const;

export function studentSection(pathname: string) {
  if (/^\/student\/(classes|join-class|lessons)(\/|$)/.test(pathname)) return "/student/classes";
  if (/^\/student\/(assessments|assignments)(\/|$)/.test(pathname)) return "/student/assessments";
  if (/^\/student\/(explore|games|3d-lab|practical-lab|infographics|videos)(\/|$)/.test(pathname)) return "/student/explore";
  return "/student/dashboard";
}

export function isImmersiveStudentPath(pathname: string) {
  return /^\/student\/(3d-lab\/[^/]+|practical-lab\/(interactive-map|orographic-rainfall)|games\/[^/]+)$/.test(pathname);
}

export function StudentTopbar() {
  const { pathname } = useLocation();
  const { session, signOut, error } = useAuth();
  const active = studentSection(pathname);
  const immersive = isImmersiveStudentPath(pathname);
  return <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur-sm">
    <div className="mx-auto flex min-h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
      <Link to="/student/dashboard" className="inline-flex shrink-0 items-center gap-2 rounded-lg text-base font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-emerald"><span className="grid size-9 place-items-center rounded-xl bg-emerald text-white"><Compass className="size-5" /></span><span>Web<span className="text-emerald">Study</span></span></Link>
      {immersive ? <Link to="/student/explore" className="ml-2 inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-bold text-emerald hover:bg-emerald/10"><ArrowLeft className="size-4" /> Khám phá</Link>
        : <nav aria-label="Điều hướng học sinh" className="ml-8 hidden flex-1 items-center gap-1 lg:flex">{destinations.map(({ label, path, icon: Icon }) => <Link key={path} to={path} aria-current={active === path ? "page" : undefined} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold focus-visible:outline-2 focus-visible:outline-emerald ${active === path ? "bg-emerald/10 text-emerald" : "text-secondary hover:bg-canvas hover:text-ink"}`}><Icon className="size-[18px]" />{label}</Link>)}</nav>}
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <Link to="/student/dashboard#notifications" aria-label="Thông báo" className="grid size-11 place-items-center rounded-xl text-secondary hover:bg-canvas focus-visible:outline-2 focus-visible:outline-emerald"><Bell className="size-5" /></Link>
        <span className="hidden max-w-28 truncate text-xs font-bold text-ink sm:block" title={session?.name}>{session?.name || "Học sinh"}</span>
        <button type="button" onClick={() => { void signOut(); }} aria-label="Đăng xuất" title="Đăng xuất" className="grid size-11 place-items-center rounded-xl text-secondary hover:bg-canvas focus-visible:outline-2 focus-visible:outline-emerald"><LogOut className="size-5" /></button>
      </div>
    </div>
    {error && <p role="alert" className="mx-auto max-w-7xl px-4 pb-2 text-xs text-red-700">{error}</p>}
  </header>;
}

export function StudentBottomNav() {
  const { pathname } = useLocation();
  const active = studentSection(pathname);
  if (isImmersiveStudentPath(pathname)) return null;
  return <nav aria-label="Điều hướng học sinh trên điện thoại" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur-sm lg:hidden">
    {destinations.map(({ label, path, icon: Icon }) => <Link key={path} to={path} aria-current={active === path ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-bold focus-visible:outline-2 focus-visible:outline-emerald ${active === path ? "text-emerald" : "text-secondary"}`}><Icon className="size-5" aria-hidden="true" />{label}</Link>)}
  </nav>;
}
