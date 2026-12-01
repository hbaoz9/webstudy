import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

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
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        {/* Điều hướng desktop */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-white px-5 py-6 lg:flex">
          <p className="text-sm font-bold text-primary">WebStudy</p>

          <h1 className="mt-2 text-xl font-bold">Quản trị hệ thống</h1>

          <nav aria-label="Điều hướng quản trị" className="mt-8 space-y-2">
            <NavLink
              to="/admin"
              end
              className={({ isActive }) =>
                `block rounded-xl px-4 py-3 text-sm font-semibold ${
                  isActive ? "bg-primary/10 text-primary" : "text-secondary hover:bg-primary/5"
                }`
              }
            >
              Tổng quan
            </NavLink>
            <NavLink
              to="/admin/teacher-verifications"
              className={({ isActive }) =>
                `block rounded-xl px-4 py-3 text-sm font-semibold ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-secondary hover:bg-primary/5"
                }`
              }
            >
              Xác minh giáo viên
            </NavLink>
            <NavLink to="/admin/users" className={({ isActive }) => `block rounded-xl px-4 py-3 text-sm font-semibold ${isActive ? "bg-primary/10 text-primary" : "text-secondary hover:bg-primary/5"}`}>
              Người dùng
            </NavLink>
            <NavLink to="/admin/audit-events" className={({ isActive }) => `block rounded-xl px-4 py-3 text-sm font-semibold ${isActive ? "bg-primary/10 text-primary" : "text-secondary hover:bg-primary/5"}`}>
              Nhật ký
            </NavLink>

          </nav>
        </aside>

        {/* Khu vực làm việc */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 sm:px-6">
            <div>
              <p className="font-bold text-slate-900">WebStudy Admin</p>

              <p className="text-xs text-slate-500">Khu vực quản trị</p>
            </div>

            <nav aria-label="Điều hướng quản trị trên điện thoại" className="order-3 flex w-full gap-2 overflow-x-auto whitespace-nowrap lg:hidden">
              <NavLink
                to="/admin"
                end
                className="min-h-11 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary"
              >
                Tổng quan
              </NavLink>
              <NavLink
                to="/admin/teacher-verifications"
                className="min-h-11 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary"
              >
                Xác minh giáo viên
              </NavLink>
              <NavLink to="/admin/users" className="min-h-11 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">Người dùng</NavLink>
              <NavLink to="/admin/audit-events" className="min-h-11 rounded-lg bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">Nhật ký</NavLink>

            </nav>
            <div className="flex items-center gap-2">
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
