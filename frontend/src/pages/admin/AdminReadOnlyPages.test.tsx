// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminUsersPage from "./AdminUsersPage";
import AdminAuditLogPage from "./AdminAuditLogPage";

const api = vi.hoisted(() => ({ get: vi.fn(), request: vi.fn() }));
vi.mock("../../service/api/client", () => ({ apiGet: api.get, apiRequest: api.request,
  ApiError: class extends Error { constructor(message: string, public status?: number) { super(message); } } }));

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  HTMLDialogElement.prototype.showModal = vi.fn(); HTMLDialogElement.prototype.close = vi.fn();
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.clearAllMocks(); });

it("renders server-paged users and sends role/status filters to the API", async () => {
  api.get.mockResolvedValue({ data: [{ id: 1, name: "Cô An", email: "an@example.test", role: "teacher",
    accountStatus: "active", verificationStatus: "pending", createdAt: "2026-12-01T00:00:00Z" }],
    meta: { currentPage: 1, lastPage: 2, total: 21, roleCounts: { student: 5, teacher: 21, admin: 1 } } });
  await act(async () => { root.render(<AdminUsersPage />); });
  await act(async () => { host.querySelectorAll<HTMLButtonElement>('nav[aria-label="Vai trò người dùng"] button')[1].click(); });
  expect(host.textContent).toContain("Cô An");
  expect(host.textContent).toContain("21 tài khoản phù hợp");
  expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("role=teacher"));
  await act(async () => { const select = host.querySelector<HTMLSelectElement>("#admin-user-status")!;
    select.value = "pending"; select.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("status=pending"));
  await act(async () => { host.querySelectorAll<HTMLButtonElement>("button").item(host.querySelectorAll("button").length - 1).click(); });
  expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("page=2"));
});

it("renders a sanitized audit entry and applies an action filter", async () => {
  api.get.mockResolvedValue({ data: [{ id: 1, actor: { id: 2, name: "Admin A" }, action: "teacher_verification.approved",
    target: { type: "teacher_verification_submission", id: 3 }, beforeState: { submission_status: "pending" },
    afterState: { submission_status: "verified" }, createdAt: "2026-12-01T00:00:00Z" }],
    meta: { currentPage: 1, lastPage: 1, total: 1 } });
  await act(async () => { root.render(<AdminAuditLogPage />); });
  expect(host.textContent).toContain("Admin A");
  expect(host.textContent).toContain("Chờ duyệt → Đã duyệt");
  await act(async () => { const select = host.querySelector<HTMLSelectElement>("#admin-audit-action")!;
    select.value = "teacher_verification.approved"; select.dispatchEvent(new Event("change", { bubbles: true })); });
  expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("action=teacher_verification.approved"));
});

it("distinguishes errors from empty results and retries", async () => {
  api.get.mockRejectedValueOnce(new Error("database secret"));
  api.get.mockResolvedValueOnce({ data: [], meta: { currentPage: 1, lastPage: 1, total: 0 } });
  await act(async () => { root.render(<AdminAuditLogPage />); });
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Không thể tải nhật ký");
  expect(host.textContent).not.toContain("database secret");
  await act(async () => { host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click(); });
  expect(host.textContent).toContain("Chưa có sự kiện phù hợp.");
});

it("requires a reason, confirms suspension, and refreshes only after server success", async () => {
  const user = { id: 7, name: "Bạn Bình", email: "binh@example.test", role: "student",
    accountStatus: "active", verificationStatus: null, createdAt: "2026-12-01T00:00:00Z" };
  api.get.mockResolvedValue({ data: [user], meta: { currentPage: 1, lastPage: 1, total: 1,
    roleCounts: { student: 1, teacher: 0, admin: 1 } } });
  api.request.mockResolvedValue({ data: { id: 7, accountStatus: "suspended" } });
  await act(async () => { root.render(<AdminUsersPage />); });
  await act(async () => { host.querySelector<HTMLButtonElement>('[aria-label="Thao tác cho Bạn Bình"]')!.click(); });
  await act(async () => { document.body.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click(); });
  await act(async () => { Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find(button => button.textContent === "Xác nhận khóa")!.click(); });
  expect(api.request).not.toHaveBeenCalled();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Vui lòng nhập lý do");
  await act(async () => { const textarea = host.querySelector<HTMLTextAreaElement>("#admin-suspend-reason")!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(textarea, "Kiểm tra tài khoản");
    textarea.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => { Array.from(host.querySelectorAll<HTMLButtonElement>("button")).find(button => button.textContent === "Xác nhận khóa")!.click(); });
  expect(api.request).toHaveBeenCalledWith("/admin/users/7/suspend", "POST", { reason: "Kiểm tra tài khoản" });
  expect(api.get).toHaveBeenCalledTimes(2);
});

it("opens an anchored menu outside the table without changing its rows, then closes on Escape and outside click", async () => {
  api.get.mockResolvedValue({ data: [{ id: 7, name: "Bạn Bình", email: "binh@example.test", role: "student",
    accountStatus: "active", verificationStatus: null, createdAt: "2026-12-01T00:00:00Z" }],
    meta: { currentPage: 1, lastPage: 1, total: 1, roleCounts: { student: 1, teacher: 0, admin: 0 } } });
  await act(async () => { root.render(<AdminUsersPage />); });
  const row = host.querySelector("tbody tr")!;
  const anchor = row.querySelector<HTMLButtonElement>('[aria-label="Thao tác cho Bạn Bình"]')!;
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue({ x: 350, y: 680, left: 350, right: 394,
    top: 680, bottom: 724, width: 44, height: 44, toJSON: () => ({}) });
  await act(async () => { anchor.click(); });
  const menu = document.body.querySelector<HTMLDivElement>('[role="menu"]')!;
  expect(menu.parentElement).toBe(document.body);
  expect(menu.style.position).toBe("fixed");
  expect(Number.parseFloat(menu.style.left)).toBeGreaterThanOrEqual(8);
  expect(Number.parseFloat(menu.style.left)).toBeLessThanOrEqual(window.innerWidth - 8);
  expect(Number.parseFloat(menu.style.top)).toBeLessThan(680);
  expect(row.contains(menu)).toBe(false);
  expect(document.activeElement).toBe(menu.querySelector('[role="menuitem"]'));
  await act(async () => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
  expect(document.body.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(anchor);
  await act(async () => { anchor.click(); });
  await act(async () => { document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
  expect(document.body.querySelector('[role="menu"]')).toBeNull();
  expect(host.querySelector("tbody tr")).toBe(row);
});
