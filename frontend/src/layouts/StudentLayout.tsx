import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { StudentBottomNav, StudentTopbar, isImmersiveStudentPath } from "../components/navigation/StudentTopbar";

export default function StudentLayout() {
  const { pathname } = useLocation();
  const immersive = isImmersiveStudentPath(pathname);
  return <div className="min-h-screen bg-canvas">
    <StudentTopbar />
    <div className={`min-w-0 ${immersive ? "pb-4" : "pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0"}`}>
      <Suspense key={pathname} fallback={<p role="status" className="mx-auto max-w-7xl p-5 text-sm text-secondary">Đang tải trang…</p>}><Outlet /></Suspense>
    </div>
    <StudentBottomNav />
  </div>;
}
