// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import StudentOrographicRainfallPage from "../../pages/student/StudentOrographicRainfallPage";
import { describeOrographicConditions, mountainPeak } from "./orographicModel";

describe("orographic teaching model", () => {
  it("does not turn every ascent into rain", () => {
    expect(describeOrographicConditions({ height: "high", moisture: "low", direction: "right" })).toMatchObject({ cloud: false, rain: false });
    expect(describeOrographicConditions({ height: "low", moisture: "high", direction: "right" })).toMatchObject({ cloud: true, rain: false });
    expect(describeOrographicConditions({ height: "high", moisture: "medium", direction: "right" })).toMatchObject({ cloud: true, rain: true });
    expect(describeOrographicConditions({ height: "medium", moisture: "high", direction: "right" })).toMatchObject({ cloud: true, rain: true });
  });

  it("moves the windward and leeward sides when wind reverses, and changes mountain geometry", () => {
    expect(describeOrographicConditions({ height: "medium", moisture: "high", direction: "right" }).windward).toBe("trái");
    expect(describeOrographicConditions({ height: "medium", moisture: "high", direction: "left" }).windward).toBe("phải");
    expect(mountainPeak("high")).toBeLessThan(mountainPeak("low"));
  });
});

describe("student orographic simulation", () => {
  let root: Root;
  let host: HTMLDivElement;
  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

  async function render() { await act(async () => root.render(<MemoryRouter><StudentOrographicRainfallPage /></MemoryRouter>)); }
  function button(text: string) { return [...host.querySelectorAll("button")].find((item) => item.textContent?.trim() === text); }

  it("starts with a meaningful rainy case and responds to moisture, height and wind", async () => {
    await render();
    expect(host.textContent).toContain("Mưa ở sườn đón gió");
    expect(host.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toContain("sườn đón gió ở bên trái");
    const moisture = host.querySelectorAll("fieldset")[1];
    await act(async () => (moisture.querySelector("button") as HTMLButtonElement).click());
    expect(host.textContent).toContain("Không phải lần vượt núi nào cũng mưa");
    expect(host.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toContain("chưa có mây hoặc mưa");
    await act(async () => button("Đảo hướng gió")?.click());
    expect(host.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toContain("sườn đón gió ở bên phải");
    const height = host.querySelectorAll("fieldset")[0];
    await act(async () => (height.querySelectorAll("button")[2] as HTMLButtonElement).click());
    expect(height.querySelectorAll("button")[2].getAttribute("aria-pressed")).toBe("true");
  });

  it("supports step, pause/play and reset without a scoring workflow", async () => {
    await render();
    expect(host.textContent).toContain("Bước 3:");
    await act(async () => button("Từng bước")?.click());
    expect(host.textContent).toContain("Bước 4:");
    await act(async () => button("Phát")?.click());
    expect(button("Tạm dừng")).toBeTruthy();
    await act(async () => button("Tạm dừng")?.click());
    expect(button("Phát")).toBeTruthy();
    await act(async () => button("Đặt lại")?.click());
    expect(host.textContent).toContain("Bước 1:");
    expect(host.textContent).toContain("trái → phải");
    expect(host.querySelectorAll("ol li")).toHaveLength(7);
  });
});
