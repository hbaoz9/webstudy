import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, ClipboardCheck, Clock3, GraduationCap, RefreshCw, Users, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { apiGet } from "../../service/api/client";

export type AdminDashboard = {
  counts: {
    teachers: number;
    students: number;
    classrooms: number;
    verificationPending: number;
    verificationApproved: number;
    verificationRejected: number;
  };
  recentPending: Array<{ id: number; fullName: string; schoolName: string; submittedAt: string }>;
};

const metrics = [
  { key: "teachers", label: "Giáo viên", icon: GraduationCap },
  { key: "students", label: "Học sinh", icon: Users },
  { key: "classrooms", label: "Lớp học", icon: BookOpen },
  { key: "verificationPending", label: "Chờ xác minh", icon: Clock3 },
  { key: "verificationApproved", label: "Đã duyệt", icon: ClipboardCheck },
  { key: "verificationRejected", label: "Đã từ chối", icon: XCircle },
] as const;

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<AdminDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    void apiGet<{ data: AdminDashboard }>("/admin/dashboard").then(response => {
      if (live) setDashboard(response.data);
    }).catch(() => {
      if (live) setError("Không thể tải tổng quan hệ thống. Vui lòng thử lại.");
    }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [retry]);

  return <div className="mx-auto max-w-6xl space-y-6 text-ink">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-sm font-bold text-primary">Quản trị WebStudy</p>
        <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">Tổng quan hệ thống</h1>
        <p className="mt-2 text-sm text-secondary">Tài khoản, lớp học và hồ sơ xác minh hiện có.</p></div>
      <button type="button" onClick={() => setRetry(value => value + 1)} disabled={loading}
        aria-label="Tải lại tổng quan" title="Tải lại tổng quan"
        className="grid size-11 place-items-center rounded-xl border border-line bg-white text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50">
        <RefreshCw className={`size-5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
      </button>
    </div>

    {loading ? <p role="status" className="rounded-2xl border border-line bg-white p-6 text-sm text-secondary">Đang tải dữ liệu hệ thống...</p>
      : error ? <div role="alert" className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-700">
        <p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 min-h-11 font-bold underline">Thử lại</button>
      </div> : dashboard && <>
        <section aria-label="Số liệu hệ thống" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {metrics.map(({ key, label, icon: Icon }) => <article key={key} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-secondary">{label}</p>
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
            </div>
            <p className="mt-4 text-3xl font-extrabold tabular-nums">{dashboard.counts[key].toLocaleString("vi-VN")}</p>
          </article>)}
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-6" aria-label="Hồ sơ chờ duyệt gần đây">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-extrabold">Hồ sơ chờ duyệt gần đây</h2>
              <p className="mt-1 text-sm text-secondary">{dashboard.counts.verificationPending} hồ sơ đang chờ xác minh</p></div>
            <Link to="/admin/teacher-verifications" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-primary">
              Xem hồ sơ <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          {dashboard.recentPending.length === 0 ? <p className="mt-5 rounded-xl bg-canvas p-5 text-sm text-secondary">Hiện không có hồ sơ nào chờ duyệt.</p>
            : <ul className="mt-5 divide-y divide-line">{dashboard.recentPending.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0"><p className="truncate font-bold">{item.fullName}</p>
                <p className="text-sm text-secondary">{item.schoolName}</p></div>
              <time dateTime={item.submittedAt} className="text-xs text-secondary">{new Date(item.submittedAt).toLocaleString("vi-VN")}</time>
            </li>)}</ul>}
        </section>
      </>}
  </div>;
}
