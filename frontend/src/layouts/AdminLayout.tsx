import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const upcomingPages = ["Tổng quan", "Người dùng", "Nhật ký"];

export default function AdminLayout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;

    setSigningOut(true);

    try {
      const success = await signOut();

      if (success) {
        navigate("/auth", { replace: true });
      }
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        {/* Điều hướng desktop */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-5 py-6 lg:flex">
          <p className="text-sm font-bold text-emerald-700">WebStudy</p>

          <h1 className="mt-2 text-xl font-bold">Quản trị hệ thống</h1>

          <nav aria-label="Điều hướng quản trị" className="mt-8 space-y-2">
            <NavLink
              to="/admin/teacher-verifications"
              className={({ isActive }) =>
                `block rounded-xl px-4 py-3 text-sm font-semibold ${
                  isActive
                    ? "bg-emerald-50 text-emerald-800"
                    : "text-slate-600 hover:bg-slate-100"
                }`
              }
            >
              Xác minh giáo viên
            </NavLink>

            <p className="px-4 pt-5 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Sắp phát triển
            </p>

            {upcomingPages.map((label) => (
              <span
                key={label}
                className="block cursor-default rounded-xl px-4 py-3 text-sm text-slate-400"
              >
                {label}
              </span>
            ))}
          </nav>
        </aside>

        {/* Khu vực làm việc */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <div>
              <p className="font-bold text-slate-900">WebStudy Admin</p>

              <p className="text-xs text-slate-500">Khu vực quản trị</p>
            </div>

            <div className="flex items-center gap-2">
              <NavLink
                to="/admin/teacher-verifications"
                className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 lg:hidden"
              >
                Xác minh giáo viên
              </NavLink>

              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50"
              >
                {signingOut ? "Đang đăng xuất…" : "Đăng xuất"}
              </button>
            </div>
          </header>

          <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
