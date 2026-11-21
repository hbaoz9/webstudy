// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StudentPracticalLabPage, { buildClimateCsv } from "../../pages/student/StudentPracticalLabPage";
import { analyzeClimate, emptyClimateRows, parseClimateTable, parseClimateValue } from "./climate";
import { CLIMATE_STATIONS } from "./climateStations";
import { climateChartOption } from "./MonthlySeriesChart";

vi.mock("./MonthlySeriesChart", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./MonthlySeriesChart")>();
  return { ...actual, MonthlySeriesChart: () => <div data-testid="climate-chart">Biểu đồ khí hậu</div> };
});

describe("climate station calculations and input", () => {
  it("accepts decimal comma, rejects invalid values and negative rainfall", () => {
    expect(parseClimateValue(" 23,5 ", "temperature")).toBe(23.5);
    expect(parseClimateValue("-3.5", "temperature")).toBe(-3.5);
    expect(parseClimateValue("-1", "rainfall")).toBeNull();
    expect(parseClimateValue("12mm", "rainfall")).toBeNull();
  });

  it("calculates the official Hanoi series without inventing missing months", () => {
    const rows = CLIMATE_STATIONS[0].rows;
    const summary = analyzeClimate(rows);
    expect(summary?.meanTemperature).toBeCloseTo(23.9167, 3);
    // Tổng của 12 giá trị tháng đã làm tròn là 1670,0; cột năm trong QCVN là 1670,1.
    expect(summary?.totalRainfall).toBeCloseTo(1670, 4);
    expect(summary?.warmestMonth).toBe(6);
    expect(summary?.coolestMonth).toBe(0);
    expect(summary?.wettestMonth).toBe(7);
    expect(summary?.driestMonth).toBe(11);
    expect(analyzeClimate(emptyClimateRows())).toBeNull();
  });

  it("parses 12 pasted rows and rejects missing, misplaced or invalid data", () => {
    const lines = Array.from({ length: 12 }, (_, index) => `${index + 1};${20 + index},5;${index * 10}`);
    const valid = parseClimateTable(lines.join("\n"));
    expect("rows" in valid && valid.rows[0]).toEqual({ temperature: "20,5", rainfall: "0" });
    expect(parseClimateTable(lines.slice(1).join("\n"))).toHaveProperty("error");
    expect(parseClimateTable(lines.map((line, index) => index === 1 ? "3;21,5;10" : line).join("\n"))).toHaveProperty("error");
    expect(parseClimateTable(lines.map((line, index) => index === 1 ? "2;21,5;-10" : line).join("\n"))).toHaveProperty("error");
  });

  it("keeps two axes, all months, null gaps and selectable grid/points", () => {
    const option = climateChartOption(["T1", "T2"], [
      { label: "Lượng mưa", color: "#0284c7", kind: "bar", unit: "mm", values: [10, null] },
      { label: "Nhiệt độ", color: "#ea580c", kind: "line", unit: "°C", values: [20, null] },
    ], false, false);
    expect(option.xAxis).toMatchObject({ data: ["T1", "T2"] });
    expect(option.yAxis).toMatchObject([{ min: 0, splitLine: { show: false } }, { splitLine: { show: false } }]);
    expect(option.series).toMatchObject([{ yAxisIndex: 0, data: [10, null] }, { yAxisIndex: 1, data: [20, null], connectNulls: false, showSymbol: false }]);
  });

  it("exports CSV with source, period and every month", () => {
    const csv = buildClimateCsv(CLIMATE_STATIONS[0].rows, { place: "Hà Nội", period: "Không công bố", source: "QCVN 02:2022/BXD" });
    expect(csv).toContain("Giai đoạn;\"Không công bố\"");
    expect(csv).toContain("Nguồn;\"QCVN 02:2022/BXD\"");
    expect(csv.split("\r\n")).toHaveLength(16);
  });
});

describe("student Practical Lab", () => {
  let root: Root;
  let host: HTMLDivElement;
  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

  it("opens Explore with real station chart and metadata, then switches to editable Practice", async () => {
    await act(async () => root.render(<MemoryRouter><StudentPracticalLabPage /></MemoryRouter>));
    expect(host.querySelector('a[href="/student/practical-lab/orographic-rainfall"]')?.textContent).toContain("mưa địa hình");
    expect(host.textContent).toContain("Trạm Hà Nội");
    expect(host.textContent).toContain("QCVN 02:2022/BXD");
    expect(host.querySelector('[data-testid="climate-chart"]')).toBeTruthy();
    expect(host.textContent).toContain("1.670 mm");
    const practice = [...host.querySelectorAll("button")].find((button) => button.textContent === "Thực hành");
    await act(async () => practice?.click());
    expect(host.querySelectorAll('input[aria-label*="nhiệt độ"]')).toHaveLength(12);
    expect(host.textContent).toContain("0/12 tháng");
    expect([...host.querySelectorAll("button")].find((button) => button.textContent?.includes("PNG"))?.disabled).toBe(true);
  });

  it("copies verified data only on explicit action and keeps the chart visible", async () => {
    await act(async () => root.render(<MemoryRouter><StudentPracticalLabPage /></MemoryRouter>));
    const use = [...host.querySelectorAll("button")].find((button) => button.textContent?.includes("Dùng số liệu này"));
    await act(async () => use?.click());
    expect(host.textContent).toContain("12/12 tháng");
    expect((host.querySelector('input[aria-label="Tháng 1 nhiệt độ"]') as HTMLInputElement).value).toBe("16.6");
    expect(host.querySelector('[data-testid="climate-chart"]')).toBeTruthy();
  });
});
