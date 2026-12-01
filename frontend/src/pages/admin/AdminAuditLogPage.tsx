import { useEffect, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { apiGet } from "../../service/api/client";

type AuditEvent = { id: number; actor: { id: number; name: string } | null; action: string;
  target: { type: string; id: number }; beforeState: Record<string, string> | null;
  afterState: Record<string, string> | null; createdAt: string };
type Result = { data: AuditEvent[]; meta: { currentPage: number; lastPage: number; total: number } };
const actions: Record<string, string> = {
  "teacher_verification.approved": "Duyệt giáo viên",
  "teacher_verification.rejected": "Từ chối giáo viên",
  "account.suspended": "Khóa tài khoản",
  "account.activated": "Mở khóa tài khoản",
};
const states: Record<string, string> = { unverified: "Chưa xác minh", pending: "Chờ duyệt", verified: "Đã duyệt", rejected: "Bị từ chối", active: "Hoạt động", suspended: "Đã khóa" };

export default function AdminAuditLogPage() {
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true); setError(false);
    const params = new URLSearchParams({ page: String(page) });
    if (q) params.set("q", q);
    if (action) params.set("action", action);
    void apiGet<Result>(`/admin/audit-events?${params}`).then(data => { if (live) setResult(data); })
      .catch(() => { if (live) setError(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [q, action, page, retry]);

  function search(event: FormEvent) { event.preventDefault(); setPage(1); setQ(input.trim()); }
  const status = (state: Record<string, string> | null) => {
    const value = state?.account_status ?? state?.submission_status;
    return value ? (states[value] ?? value) : "—";
  };

  return <div className="mx-auto max-w-6xl space-y-5 text-ink">
    <div><h1 className="text-2xl font-extrabold">Nhật ký quản trị</h1>
      <p className="mt-1 text-sm text-secondary">Lịch sử thao tác quản trị đã ghi nhận; chỉ có thể xem.</p></div>
    <div className="flex flex-wrap gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm">
      <form onSubmit={search} className="flex min-w-0 flex-1 gap-2 sm:min-w-64">
        <label className="sr-only" htmlFor="admin-audit-search">Tìm người thực hiện hoặc hành động</label>
        <input id="admin-audit-search" value={input} onChange={event => setInput(event.target.value)} maxLength={100}
          placeholder="Tìm người thực hiện hoặc hành động" className="min-h-11 min-w-0 flex-1 rounded-xl border border-line px-3 focus-visible:outline-2 focus-visible:outline-primary" />
        <button type="submit" aria-label="Tìm nhật ký" title="Tìm nhật ký" className="grid size-11 place-items-center rounded-xl bg-primary text-white hover:bg-primary/90"><Search size={18} /></button>
      </form>
      <label className="sr-only" htmlFor="admin-audit-action">Hành động</label>
      <select id="admin-audit-action" value={action} onChange={event => { setAction(event.target.value); setPage(1); }}
        className="min-h-11 rounded-xl border border-line bg-white px-3 focus-visible:outline-2 focus-visible:outline-primary">
        <option value="">Mọi hành động</option><option value="teacher_verification.approved">Duyệt giáo viên</option>
        <option value="teacher_verification.rejected">Từ chối giáo viên</option>
        <option value="account.suspended">Khóa tài khoản</option><option value="account.activated">Mở khóa tài khoản</option>
      </select>
    </div>
    {loading ? <p role="status" className="rounded-2xl border border-line bg-white p-6">Đang tải nhật ký...</p>
      : error ? <div role="alert" className="rounded-2xl border border-line bg-white p-6"><p>Không thể tải nhật ký quản trị.</p>
        <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 font-semibold text-primary underline">Thử lại</button></div>
      : result && <section aria-label="Danh sách sự kiện quản trị" className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <p className="mb-3 text-sm text-secondary">{result.meta.total} sự kiện</p>
        {result.data.length === 0 ? <p className="py-8 text-center text-secondary">Chưa có sự kiện phù hợp.</p>
          : <ul className="divide-y divide-line">{result.data.map(event => <li key={event.id} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0"><p className="font-bold">{actions[event.action] ?? event.action}</p>
              <p className="text-sm text-secondary">{event.actor?.name ?? "Tài khoản không còn tồn tại"} · {event.target.type === "teacher_verification_submission" ? "Hồ sơ xác minh" : event.target.type === "user" ? "Tài khoản" : event.target.type} #{event.target.id}</p>
              <p className="mt-1 text-sm">{status(event.beforeState)} → {status(event.afterState)}</p></div>
            <time dateTime={event.createdAt} className="text-xs text-secondary">{new Date(event.createdAt).toLocaleString("vi-VN")}</time>
          </li>)}</ul>}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="min-h-11 px-3 font-semibold text-primary disabled:opacity-40">Trang trước</button>
          <span>Trang {result.meta.currentPage}/{result.meta.lastPage}</span>
          <button type="button" disabled={page >= result.meta.lastPage} onClick={() => setPage(page + 1)} className="min-h-11 px-3 font-semibold text-primary disabled:opacity-40">Trang sau</button>
        </div>
      </section>}
  </div>;
}
