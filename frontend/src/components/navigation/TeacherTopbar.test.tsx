// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TeacherTopbar } from "./TeacherTopbar";

vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({ session: { userId: "teacher-b", name: "Cô Bình", role: "teacher" } }),
}));

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  localStorage.setItem("webstudy-teacher-account-v1", JSON.stringify({ profile: { name: "Cô An" } }));
  localStorage.setItem("webstudy-teacher-videos-v1", JSON.stringify([{ title: "Video của cô An" }]));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  localStorage.clear();
});

it("uses the authenticated teacher and never displays another device account", async () => {
  const read = vi.spyOn(Storage.prototype, "getItem");
  await act(async () => root.render(<MemoryRouter initialEntries={["/teacher/dashboard"]}>
    <TeacherTopbar onOpenSidebar={() => {}} />
  </MemoryRouter>));
  expect(host.textContent).toContain("Cô Bình");
  expect(host.textContent).not.toContain("Cô An");
  expect(read).not.toHaveBeenCalled();
  read.mockRestore();
});

it("does not show a local video title on the server video page", async () => {
  await act(async () => root.render(<MemoryRouter initialEntries={["/teacher/videos/video-2"]}>
    <TeacherTopbar onOpenSidebar={() => {}} />
  </MemoryRouter>));
  expect(host.textContent).toContain("Video tương tác");
  expect(host.textContent).not.toContain("Video của cô An");
});
