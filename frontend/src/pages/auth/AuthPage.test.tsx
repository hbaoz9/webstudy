// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthPage from "./AuthPage";

const auth = vi.hoisted(() => ({
  session: null as null | { role: "student" | "teacher" | "admin"; userId: string; name: string; email: string; teacherVerificationStatus: null | "unverified" | "pending" | "verified" | "rejected" },
  status: "ready" as "loading" | "ready" | "error",
  error: "",
  signIn: vi.fn(),
  registerAccount: vi.fn(),
  refreshSession: vi.fn(),
}));

vi.mock("../../contexts/AuthContext", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../contexts/AuthContext")>(),
  useAuth: () => auth,
}));

let host: HTMLDivElement;
let root: Root;

async function render(entry: string) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/admin/teacher-verifications" element={<p>ADMIN_HOME</p>} />
          <Route path="/teacher/verification" element={<p>TEACHER_VERIFICATION</p>} />
        </Routes>
      </MemoryRouter>,
    );
  });
}

async function input(selector: string, value: string) {
  const element = host.querySelector<HTMLInputElement>(selector);
  if (!element) throw new Error(`Input not found: ${selector}`);
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setter?.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("shared authentication entry", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    auth.session = null;
    auth.status = "ready";
    auth.error = "";
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  it("renders the legacy admin query as the shared login without advertising admin access", async () => {
    await render("/auth?role=admin");

    expect(host.textContent).toContain("Chào mừng trở lại!");
    expect(host.textContent).toContain("Đăng nhập bằng tài khoản WebStudy để tiếp tục.");
    expect(host.textContent).not.toContain("Đăng nhập quản trị");
    expect(host.textContent).not.toContain("Dành cho quản trị viên");
    expect(host.textContent).not.toContain("Vai trò");
    expect(host.querySelector('a[href*="role=admin"]')).toBeNull();
  });

  it("redirects from the shared login using the role returned by the backend", async () => {
    auth.signIn.mockResolvedValue({
      role: "admin", userId: "7", name: "Admin", email: "admin@example.test", teacherVerificationStatus: null,
    });
    await render("/auth");
    await input('input[type="email"]', "ADMIN@EXAMPLE.TEST");
    await input('input[type="password"]', "secret-password");

    await act(async () => {
      host.querySelector<HTMLFormElement>("form")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(auth.signIn).toHaveBeenCalledWith("admin@example.test", "secret-password");
    expect(host.textContent).toContain("ADMIN_HOME");
    expect(auth.registerAccount).not.toHaveBeenCalled();
  });

  it("preserves the teacher registration deep link and keeps role selection registration-only", async () => {
    await render("/auth?tab=register&role=teacher");

    expect(host.textContent).toContain("Tạo tài khoản giáo viên");
    expect(host.textContent).toContain("Vai trò");
    const teacher = [...host.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Giáo viên");
    expect(teacher?.getAttribute("aria-pressed")).toBe("true");
  });
});
