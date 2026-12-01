import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Ellipsis, Search } from "lucide-react";
import Dialog from "../../components/common/Dialog";
import { ApiError, apiGet, apiRequest } from "../../service/api/client";

type Role = "student" | "teacher" | "admin";
type AdminUser = { id: number; name: string; email: string; role: Role; accountStatus: "active" | "suspended";
  verificationStatus: "unverified" | "pending" | "verified" | "rejected" | null; createdAt: string };
type Result = { data: AdminUser[]; meta: { currentPage: number; lastPage: number; total: number; roleCounts: Record<Role, number> } };
const tabs: Array<{ role: Role; label: string }> = [
  { role: "student", label: "Học sinh" }, { role: "teacher", label: "Giáo viên" }, { role: "admin", label: "Quản trị" },
];
const verificationLabels = { unverified: "Chưa xác minh", pending: "Chờ duyệt", verified: "Đã duyệt", rejected: "Bị từ chối" };

type OpenMenu = { user: AdminUser; anchor: HTMLButtonElement };

function UserActionMenu({ menu, close, act }: { menu: OpenMenu; close: (restoreFocus?: boolean) => void; act: (user: AdminUser) => void }) {
  const popover = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useLayoutEffect(() => {
    const updatePosition = () => {
      if (!menu.anchor.isConnected) { close(); return; }
      const anchor = menu.anchor.getBoundingClientRect();
      const width = popover.current?.offsetWidth || 192;
      const height = popover.current?.offsetHeight || 52;
      const gap = 4;
      const left = Math.max(8, Math.min(anchor.right - width, window.innerWidth - width - 8));
      const below = window.innerHeight - anchor.bottom >= height + gap + 8;
      const top = below ? anchor.bottom + gap : Math.max(8, anchor.top - height - gap);
      setPosition({ top, left });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [menu, close]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!popover.current?.contains(event.target as Node) && !menu.anchor.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(true); }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    (popover.current?.querySelector<HTMLButtonElement>("button") ?? popover.current)?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menu, close]);

  return createPortal(<div ref={popover} id="admin-user-action-menu" role="menu" tabIndex={-1} aria-label={`Thao tác cho ${menu.user.name}`}
    style={{ position: "fixed", top: position.top, left: position.left }}
    className="z-50 w-48 max-w-[calc(100vw-16px)] rounded-xl border border-line bg-white p-1 text-left text-sm shadow-lg">
    {menu.user.role === "admin" ? <p className="px-3 py-2 text-secondary">Chỉ xem</p> :
      <button type="button" role="menuitem" onClick={() => act(menu.user)}
        className="min-h-11 w-full rounded-lg px-3 text-left hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary">
        {menu.user.accountStatus === "active" ? "Khóa tài khoản" : "Mở khóa tài khoản"}
      </button>}
  </div>, document.body);
}

export default function AdminUsersPage() {
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [verificationStatus, setVerificationStatus] = useState("");
  const [accountStatus, setAccountStatus] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [target, setTarget] = useState<AdminUser | null>(null);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true); setError(false);
    const params = new URLSearchParams({ page: String(page), role });
    if (q) params.set("q", q);
    if (role === "teacher" && verificationStatus) params.set("status", verificationStatus);
    if (accountStatus) params.set("accountStatus", accountStatus);
    void apiGet<Result>(`/admin/users?${params}`).then(data => { if (live) setResult(data); })
      .catch(() => { if (live) setError(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [q, role, verificationStatus, accountStatus, page, retry]);

  function search(event: FormEvent) { event.preventDefault(); setPage(1); setQ(input.trim()); }
  const closeMenu = useCallback((restoreFocus = false) => {
    if (restoreFocus) menu?.anchor.focus();
    setMenu(null);
  }, [menu]);
  function toggleMenu(user: AdminUser, anchor: HTMLButtonElement) {
    setMenu(current => current?.user.id === user.id && current.anchor === anchor ? null : { user, anchor });
  }
  function chooseRole(next: Role) { setRole(next); setPage(1); setVerificationStatus(""); setMenu(null); }
  function openAction(user: AdminUser) { setTarget(user); setReason(""); setActionError(""); setMenu(null); }
  async function confirmAction() {
    if (!target || busy) return;
    if (target.accountStatus === "active" && !reason.trim()) { setActionError("Vui lòng nhập lý do khóa tài khoản."); return; }
    setBusy(true); setActionError("");
    try {
      const operation = target.accountStatus === "active" ? "suspend" : "activate";
      await apiRequest(`/admin/users/${target.id}/${operation}`, "POST", operation === "suspend" ? { reason: reason.trim() } : {});
      setTarget(null); setRetry(value => value + 1);
    } catch (cause) {
      setActionError(cause instanceof ApiError && cause.status === 409
        ? "Trạng thái tài khoản đã thay đổi. Vui lòng tải lại danh sách."
        : "Không thể cập nhật tài khoản. Vui lòng thử lại.");
    } finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-6xl space-y-5 text-ink">
    <header><h1 className="text-2xl font-extrabold">Người dùng</h1>
      <p className="mt-1 text-sm text-secondary">Tra cứu tài khoản và quản lý trạng thái truy cập. Lớp học và bài làm vẫn được giữ khi khóa.</p></header>
    <nav aria-label="Vai trò người dùng" className="flex gap-2 overflow-x-auto border-b border-line">
      {tabs.map(tab => <button key={tab.role} type="button" onClick={() => chooseRole(tab.role)} aria-current={role === tab.role ? "page" : undefined}
        className={`shrink-0 border-b-2 px-4 py-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-primary ${role === tab.role ? "border-primary text-primary" : "border-transparent text-secondary hover:text-primary"}`}>
        {tab.label} <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 tabular-nums">{result?.meta.roleCounts?.[tab.role] ?? "—"}</span>
      </button>)}
    </nav>
    <div className="flex flex-wrap gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm">
      <form onSubmit={search} className="flex min-w-0 flex-1 gap-2 sm:min-w-64">
        <label className="sr-only" htmlFor="admin-user-search">Tìm theo tên hoặc email</label>
        <input id="admin-user-search" value={input} onChange={event => setInput(event.target.value)} maxLength={100}
          placeholder="Tìm tên hoặc email" className="min-h-11 min-w-0 flex-1 rounded-xl border border-line px-3 focus-visible:outline-2 focus-visible:outline-primary" />
        <button type="submit" aria-label="Tìm người dùng" title="Tìm người dùng" className="grid size-11 place-items-center rounded-xl bg-primary text-white hover:bg-primary/90"><Search size={18} /></button>
      </form>
      <label className="sr-only" htmlFor="admin-user-account-status">Trạng thái tài khoản</label>
      <select id="admin-user-account-status" value={accountStatus} onChange={event => { setAccountStatus(event.target.value); setPage(1); }}
        className="min-h-11 rounded-xl border border-line bg-white px-3 focus-visible:outline-2 focus-visible:outline-primary">
        <option value="">Mọi tài khoản</option><option value="active">Hoạt động</option><option value="suspended">Đã khóa</option>
      </select>
      {role === "teacher" && <><label className="sr-only" htmlFor="admin-user-status">Trạng thái xác minh giáo viên</label>
        <select id="admin-user-status" value={verificationStatus} onChange={event => { setVerificationStatus(event.target.value); setPage(1); }}
          className="min-h-11 rounded-xl border border-line bg-white px-3 focus-visible:outline-2 focus-visible:outline-primary">
          <option value="">Mọi trạng thái xác minh</option><option value="unverified">Chưa xác minh</option>
          <option value="pending">Chờ duyệt</option><option value="verified">Đã duyệt</option><option value="rejected">Bị từ chối</option>
        </select></>}
    </div>
    {loading ? <p role="status" className="rounded-2xl border border-line bg-white p-6">Đang tải người dùng...</p>
      : error ? <div role="alert" className="rounded-2xl border border-line bg-white p-6"><p>Không thể tải danh sách người dùng.</p>
        <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-3 font-semibold text-primary underline">Thử lại</button></div>
      : result && <section aria-label="Danh sách người dùng" className="rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
        <p className="mb-3 text-sm text-secondary">{result.meta.total} tài khoản phù hợp · Trang {result.meta.currentPage}/{result.meta.lastPage}</p>
        {result.data.length === 0 ? <p className="py-8 text-center text-secondary">Chưa có tài khoản phù hợp.</p>
          : <><ul className="divide-y divide-line sm:hidden">{result.data.map(user => <li key={user.id} className="py-4 text-sm">
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-bold">{user.name}</p>
              <p className="break-all text-secondary">{user.email}</p></div>
              <button type="button" aria-label={`Thao tác cho ${user.name}`} title={`Thao tác cho ${user.name}`}
                aria-haspopup="menu" aria-controls={menu?.user.id === user.id ? "admin-user-action-menu" : undefined}
                aria-expanded={menu?.user.id === user.id} onClick={event => toggleMenu(user, event.currentTarget)}
                className="grid size-11 shrink-0 place-items-center rounded-xl border border-line focus-visible:outline-2 focus-visible:outline-primary"><Ellipsis size={19} /></button></div>
            <p className="mt-2 text-secondary">{user.accountStatus === "active" ? "Hoạt động" : "Đã khóa"}
              {role === "teacher" && <> · {user.verificationStatus ? verificationLabels[user.verificationStatus] : "Chưa xác minh"}</>}</p>
          </li>)}</ul><div className="hidden overflow-x-auto sm:block"><table className="w-full min-w-[620px] text-left text-sm">
            <thead className="border-b border-line text-secondary"><tr><th className="py-3 font-semibold">Tài khoản</th><th className="py-3 font-semibold">Truy cập</th>
              {role === "teacher" && <th className="py-3 font-semibold">Xác minh</th>}<th className="py-3 font-semibold">Ngày tham gia</th><th className="py-3 text-right font-semibold">Thao tác</th></tr></thead>
            <tbody className="divide-y divide-line">{result.data.map(user => <tr key={user.id}>
              <td className="py-3 pr-3"><span className="block font-bold">{user.name}</span><span className="break-all text-secondary">{user.email}</span></td>
              <td className="py-3 pr-3"><span className={user.accountStatus === "active" ? "text-primary" : "text-red-700"}>{user.accountStatus === "active" ? "Hoạt động" : "Đã khóa"}</span></td>
              {role === "teacher" && <td className="py-3 pr-3 text-secondary">{user.verificationStatus ? verificationLabels[user.verificationStatus] : "Chưa xác minh"}</td>}
              <td className="py-3 pr-3 text-secondary">{new Date(user.createdAt).toLocaleDateString("vi-VN")}</td>
              <td className="py-3 text-right"><button type="button" aria-label={`Thao tác cho ${user.name}`} title={`Thao tác cho ${user.name}`}
                aria-haspopup="menu" aria-controls={menu?.user.id === user.id ? "admin-user-action-menu" : undefined}
                aria-expanded={menu?.user.id === user.id} onClick={event => toggleMenu(user, event.currentTarget)}
                className="inline-grid size-11 place-items-center rounded-xl border border-line hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"><Ellipsis size={19} /></button>
              </td></tr>)}</tbody>
          </table></div></>}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="min-h-11 px-3 font-semibold text-primary disabled:opacity-40">Trang trước</button>
          <span>Trang {result.meta.currentPage}/{result.meta.lastPage}</span>
          <button type="button" disabled={page >= result.meta.lastPage} onClick={() => setPage(page + 1)} className="min-h-11 px-3 font-semibold text-primary disabled:opacity-40">Trang sau</button>
        </div>
      </section>}
    {menu && <UserActionMenu menu={menu} close={closeMenu} act={openAction} />}
    {target && <Dialog title={target.accountStatus === "active" ? `Khóa ${target.name}?` : `Mở khóa ${target.name}?`} onClose={() => { if (!busy) setTarget(null); }}>
      <p className="text-sm text-secondary">{target.accountStatus === "active"
        ? "Tài khoản sẽ không thể đăng nhập hoặc dùng phiên hiện tại. Lớp học và bài làm vẫn được giữ."
        : "Tài khoản có thể đăng nhập lại sau khi mở khóa."}</p>
      {target.accountStatus === "active" && <><label htmlFor="admin-suspend-reason" className="mt-4 block text-sm font-semibold">Lý do khóa</label>
        <textarea id="admin-suspend-reason" value={reason} onChange={event => setReason(event.target.value)} maxLength={1000} rows={3}
          className="mt-1 w-full rounded-xl border border-line p-3 focus-visible:outline-2 focus-visible:outline-primary" /></>}
      {actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}
      <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => setTarget(null)} className="min-h-11 rounded-xl border border-line px-4 font-semibold">Hủy</button>
        <button type="button" disabled={busy} onClick={() => void confirmAction()} className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-white disabled:opacity-50">
          {busy ? "Đang lưu..." : target.accountStatus === "active" ? "Xác nhận khóa" : "Xác nhận mở khóa"}</button></div>
    </Dialog>}
  </div>;
}
