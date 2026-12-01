// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminDashboardPage from "./AdminDashboardPage";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("../../service/api/client", () => ({ apiGet: api.get }));

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.clearAllMocks(); });

async function render() {
  await act(async () => { root.render(<MemoryRouter><AdminDashboardPage /></MemoryRouter>); });
}

it("shows global counts and only the recent pending records returned by the API", async () => {
  api.get.mockResolvedValue({ data: {
    counts: { teachers: 26, students: 23, classrooms: 2, verificationPending: 22, verificationApproved: 1, verificationRejected: 1 },
    recentPending: [{ id: 4, fullName: "Cô An", schoolName: "Trường A", submittedAt: "2026-12-01T02:00:00Z" }],
  } });
  await render();
  expect(api.get).toHaveBeenCalledWith("/admin/dashboard");
  expect(host.querySelectorAll('section[aria-label="Số liệu hệ thống"] article')).toHaveLength(6);
  expect(host.textContent).toContain("Cô An");
  expect(host.textContent).toContain("22 hồ sơ đang chờ xác minh");
  expect(host.querySelector('a[href="/admin/teacher-verifications"]')).not.toBeNull();
});

it("shows a clean empty state without inventing records", async () => {
  api.get.mockResolvedValue({ data: {
    counts: { teachers: 0, students: 0, classrooms: 0, verificationPending: 0, verificationApproved: 0, verificationRejected: 0 },
    recentPending: [],
  } });
  await render();
  expect(host.textContent).toContain("Hiện không có hồ sơ nào chờ duyệt.");
  expect(host.querySelectorAll('section[aria-label="Số liệu hệ thống"] article')).toHaveLength(6);
});

it("keeps API errors separate from an empty dashboard and allows retry", async () => {
  api.get.mockRejectedValueOnce(new Error("SQLSTATE secret"));
  api.get.mockResolvedValueOnce({ data: {
    counts: { teachers: 1, students: 0, classrooms: 0, verificationPending: 0, verificationApproved: 0, verificationRejected: 0 },
    recentPending: [],
  } });
  await render();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Không thể tải tổng quan hệ thống");
  expect(host.textContent).not.toContain("SQLSTATE");
  await act(async () => { host.querySelector<HTMLButtonElement>('[role="alert"] button')?.click(); });
  expect(api.get).toHaveBeenCalledTimes(2);
  expect(host.querySelector('[role="alert"]')).toBeNull();
});
