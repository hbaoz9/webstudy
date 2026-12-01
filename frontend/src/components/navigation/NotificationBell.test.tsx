// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NotificationBell } from "./NotificationBell";
import { listNotifications, markNotificationRead, unreadNotificationCount } from "../../service/api/notifications";

vi.mock("../../service/api/notifications", () => ({
  listNotifications: vi.fn(), unreadNotificationCount: vi.fn(),
  markNotificationRead: vi.fn(), markAllNotificationsRead: vi.fn(),
}));
let account = { role: "student", userId: "1" };
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => ({ session: account }) }));

function Location() {
  const location = useLocation();
  return <span data-path={location.pathname} />;
}

let host: HTMLDivElement;
let root: Root;
const item = { id: "notice-1", type: "distribution_assigned", title: "Có bài tập mới", body: "Bài Địa lí",
  targetPath: "/student/assessments/distribution-1", createdAt: "2026-12-01T10:00:00Z", readAt: null };

beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  account = { role: "student", userId: "1" };
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  vi.mocked(unreadNotificationCount).mockResolvedValue({ data: { count: 1 } });
  vi.mocked(listNotifications).mockResolvedValue({ data: [item], meta: { currentPage: 1, lastPage: 1, total: 1 } } as never);
  vi.mocked(markNotificationRead).mockResolvedValue({ data: { ...item, readAt: "2026-12-01T11:00:00Z" } } as never);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.clearAllMocks(); });

it("shows unread count, marks a selected notice, and navigates to the authorized student route", async () => {
  await act(async () => root.render(<MemoryRouter><NotificationBell /><Location /></MemoryRouter>));
  expect(host.querySelector('button[aria-label="Thông báo, 1 chưa đọc"]')).not.toBeNull();
  await act(async () => { host.querySelector<HTMLButtonElement>('button[title="Thông báo"]')?.click(); });
  expect(host.textContent).toContain("Có bài tập mới");
  await act(async () => { host.querySelector<HTMLButtonElement>("li button")?.click(); });
  expect(markNotificationRead).toHaveBeenCalledWith("notice-1");
  expect(host.querySelector("[data-path]")?.getAttribute("data-path")).toBe(item.targetPath);
  expect(host.querySelector('button[aria-label="Thông báo"]')).not.toBeNull();
});

it("distinguishes empty inbox from loading and API failure", async () => {
  vi.mocked(unreadNotificationCount).mockResolvedValue({ data: { count: 0 } });
  vi.mocked(listNotifications).mockResolvedValue({ data: [], meta: { currentPage: 1, lastPage: 1, total: 0 } } as never);
  await act(async () => root.render(<MemoryRouter><NotificationBell /></MemoryRouter>));
  await act(async () => { host.querySelector<HTMLButtonElement>('button[title="Thông báo"]')?.click(); });
  expect(host.textContent).toContain("Chưa có thông báo.");
  vi.mocked(listNotifications).mockRejectedValueOnce(new Error("network"));
  await act(async () => { host.querySelector<HTMLButtonElement>('button[title="Thông báo"]')?.click(); });
  await act(async () => { host.querySelector<HTMLButtonElement>('button[title="Thông báo"]')?.click(); });
  expect(host.querySelector('[role="alert"]')?.textContent).toContain("Không thể tải thông báo");
});

it("ignores a pending response from the previous account", async () => {
  let resolveOld: ((value: { data: { count: number } }) => void) | undefined;
  vi.mocked(unreadNotificationCount).mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
  await act(async () => root.render(<MemoryRouter><NotificationBell /></MemoryRouter>));
  account = { role: "student", userId: "2" };
  vi.mocked(unreadNotificationCount).mockResolvedValue({ data: { count: 0 } });
  await act(async () => root.render(<MemoryRouter><NotificationBell /></MemoryRouter>));
  await act(async () => { resolveOld?.({ data: { count: 9 } }); });
  expect(host.querySelector('button[aria-label="Thông báo, 9 chưa đọc"]')).toBeNull();
});
