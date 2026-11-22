// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import StudentInteractiveMapPage from "../../pages/student/StudentInteractiveMapPage";
import data from "./mapData.json";
import { ARCHIPELAGO_SOURCE, VIETNAM_ARCHIPELAGOS, archipelagoFeatures } from "./vietnamArchipelagos";
import { INITIAL_VIEW, formatCoordinate, geometryPath, project, unproject, zoomView, type Geometry } from "./mapMath";

describe("map coordinates and Natural Earth subset", () => {
  it("keeps two sourced archipelago reference positions separate from city filters", () => {
    expect(ARCHIPELAGO_SOURCE.sourceDatum).toBe("VN-2000");
    expect(ARCHIPELAGO_SOURCE.sourceScale).toBe("1:6.000.000");
    expect(VIETNAM_ARCHIPELAGOS.map((item) => item.sourceDms)).toEqual([
      "16°28′00″B, 112°13′30″Đ", "08°48′30″B, 114°00′18″Đ",
    ]);
    expect(archipelagoFeatures.features.map((feature) => feature.geometry.coordinates)).toEqual([
      [112.225, 16.4666666667], [114.005, 8.8083333333],
    ]);
  });
  it("preserves geographic coordinates through the linear map projection", () => {
    const hanoi = data.places.find((place) => place.id === "hanoi")!;
    expect(hanoi.coordinates).toEqual([105.848068, 21.035273]);
    const screen = project(hanoi.coordinates as [number, number]);
    expect(unproject(screen)[0]).toBeCloseTo(hanoi.coordinates[0], 8);
    expect(unproject(screen)[1]).toBeCloseTo(hanoi.coordinates[1], 8);
    expect(formatCoordinate(hanoi.coordinates as [number, number])).toBe("21.04°B, 105.85°Đ");
    expect(data.countries).toHaveLength(12);
    expect(data.rivers[0].name).toBe("Mekong");
    expect(data.places).toHaveLength(7);
  });

  it("renders real polygon and line geometry and keeps zoom within the map", () => {
    expect(geometryPath(data.countries.find((country) => country.id === "VNM")!.geometry as Geometry)).toContain(" Z");
    expect(geometryPath(data.rivers[0].geometry as Geometry)).toMatch(/^M/);
    const zoomed = zoomView(INITIAL_VIEW, 2, [480, 310]);
    expect(zoomed).toMatchObject({ x: 240, y: 155, width: 480, height: 310 });
    expect(zoomView(zoomed, 0.01, [480, 310])).toEqual(INITIAL_VIEW);
  });
});

describe("interactive geography map", () => {
  let root: Root;
  let host: HTMLDivElement;
  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
  const button = (host: HTMLElement, name: string) => [...host.querySelectorAll("button")].find((item) => item.textContent?.trim() === name);
  async function chooseOption(select: HTMLSelectElement, value: string) {
    await act(async () => { select.value = value; select.dispatchEvent(new Event("change", { bubbles: true })); });
  }

  it("toggles point, line and area layers with a matching legend and shows feature details", async () => {
    await act(async () => root.render(<MemoryRouter><StudentInteractiveMapPage /></MemoryRouter>));
    expect(host.querySelectorAll("[data-feature-id]")).toHaveLength(20);
    const select = host.querySelector("select")!;
    await chooseOption(select, "hanoi");
    expect(host.textContent).toContain("21.04°B, 105.85°Đ");
    expect(host.textContent).toContain("Điểm · đô thị");
    const checkboxes = host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    await act(async () => checkboxes[0].click());
    expect(host.querySelectorAll("[data-feature-id]")).toHaveLength(13);
    expect(host.querySelector('option[value="hanoi"]')).toBeNull();
    await act(async () => checkboxes[1].click());
    expect(host.querySelectorAll("[data-feature-id]")).toHaveLength(12);
    await act(async () => checkboxes[2].click());
    expect(host.querySelectorAll("[data-feature-id]")).toHaveLength(0);
    expect(host.querySelectorAll('svg path[fill="#e5eadb"]')).toHaveLength(12);
    expect(host.querySelectorAll("[data-archipelago-id]")).toHaveLength(2);
    await chooseOption(host.querySelector("select")!, "hoang-sa");
    expect(host.textContent).toContain("16°28′00″B, 112°13′30″Đ");
    expect(host.textContent).toContain("không phải tọa độ từng đảo");
  });

  it("zooms, resets and gives explanatory feedback for three practice tasks", async () => {
    await act(async () => root.render(<MemoryRouter><StudentInteractiveMapPage /></MemoryRouter>));
    const svg = host.querySelector('svg[role="img"]')!;
    await act(async () => (host.querySelector('button[aria-label="Phóng to bản đồ"]') as HTMLButtonElement).click());
    expect(svg.getAttribute("viewBox")).not.toBe("0 0 960 620");
    await act(async () => (host.querySelector('button[aria-label="Đặt lại khung nhìn"]') as HTMLButtonElement).click());
    expect(svg.getAttribute("viewBox")).toBe("0 0 960 620");
    await act(async () => button(host, "Luyện tập đọc bản đồ")?.click());
    await act(async () => button(host, "Sông")?.click());
    expect(host.textContent).toContain("Đáp án là Đô thị");
    await act(async () => button(host, "Đô thị")?.click());
    expect(host.textContent).toContain("Đúng!");
    await act(async () => button(host, "Nhiệm vụ tiếp theo →")?.click());
    await chooseOption(host.querySelector("select")!, "bangkok");
    expect(host.textContent).toContain("Em vừa chọn Bangkok");
    await chooseOption(host.querySelector("select")!, "hanoi");
    expect(host.textContent).toContain("Đúng!");
    await act(async () => button(host, "Nhiệm vụ tiếp theo →")?.click());
    await act(async () => button(host, "Đường")?.click());
    expect(host.textContent).toContain("Đã hoàn thành 3 nhiệm vụ");
    expect(host.textContent).toContain("không lưu điểm");
  });
});
