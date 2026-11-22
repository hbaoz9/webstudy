// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StudentExplorePage from "./StudentExplorePage";

vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => ({ session: { userId: "student-1" } }) }));
vi.mock("../../service/api/infographics", () => ({ listStudentInfographics: vi.fn().mockResolvedValue({ data: [], meta: { lastPage: 1 } }), infographicImageUrl: vi.fn() }));

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => { root.unmount(); }); host.remove(); });

describe("student exploration library", () => {
  it("opens real learning routes and filters resource types", async () => {
    await act(async () => { root.render(<MemoryRouter><StudentExplorePage /></MemoryRouter>); });
    expect(host.querySelector('a[href="/student/3d-lab/earth-rotation"]')).not.toBeNull();
    expect(host.querySelector('a[href="/student/practical-lab/interactive-map"]')).not.toBeNull();
    expect(host.querySelector('a[href="/student/practical-lab/orographic-rainfall"]')).not.toBeNull();
    await act(async () => { [...host.querySelectorAll("button")].find(item => item.textContent === "Bản đồ")?.click(); });
    expect(host.querySelector('a[href="/student/practical-lab/interactive-map"]')).not.toBeNull();
    expect(host.querySelector('a[href="/student/3d-lab/earth-rotation"]')).toBeNull();
  });
});
