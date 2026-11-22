import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, LineChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsOption } from "echarts";

echarts.use([BarChart, LineChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

export type MonthlySeries = { label: string; color: string; kind: "bar" | "line"; values: (number | null)[]; unit: string };
export type MonthlySeriesChartHandle = { toPng: (captionLines?: string[]) => string | null };

export function climateChartOption(labels: readonly string[], series: [MonthlySeries, MonthlySeries], showGrid = true, showPoints = true, fontFamily = "sans-serif"): EChartsOption {
  const [rainfall, temperature] = series;
  return {
    animationDuration: 350,
    textStyle: { fontFamily },
    color: [rainfall.color, temperature.color],
    grid: { left: 50, right: 50, top: 66, bottom: 64, containLabel: false },
    legend: { top: 8, textStyle: { color: "#334155", fontSize: 12 } },
    tooltip: { trigger: "axis", confine: true, valueFormatter: (value) => value === null || value === undefined ? "Chưa có" : String(value) },
    xAxis: { type: "category", data: [...labels], axisTick: { alignWithLabel: true }, axisLabel: { color: "#475569", fontSize: 9, interval: 0, rotate: 60 }, axisLine: { lineStyle: { color: "#94a3b8" } } },
    yAxis: [
      { type: "value", name: "Lượng mưa (mm)", min: 0, nameTextStyle: { color: "#0369a1" }, axisLabel: { color: "#475569" }, splitLine: { show: showGrid, lineStyle: { color: "#e2e8f0" } } },
      { type: "value", name: "Nhiệt độ (°C)", nameTextStyle: { color: "#c2410c" }, axisLabel: { color: "#475569" }, splitLine: { show: false } },
    ],
    series: [
      { name: rainfall.label, type: "bar", yAxisIndex: 0, data: rainfall.values, barMaxWidth: 28, itemStyle: { borderRadius: [3, 3, 0, 0] } },
      { name: temperature.label, type: "line", yAxisIndex: 1, data: temperature.values, connectNulls: false, smooth: false, showSymbol: showPoints, symbolSize: 7, lineStyle: { width: 2.5 } },
    ],
  };
}

export const MonthlySeriesChart = forwardRef<MonthlySeriesChartHandle, {
  labels: readonly string[];
  series: [MonthlySeries, MonthlySeries];
  showGrid?: boolean;
  showPoints?: boolean;
}>(({ labels, series, showGrid = true, showPoints = true }, ref) => {
  const elementRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ReturnType<typeof echarts.init> | null>(null);
  const hasData = series.some((item) => item.values.some((value) => value !== null));

  useEffect(() => {
    if (!hasData || !elementRef.current) return;
    const chart = echarts.init(elementRef.current, undefined, { renderer: "canvas" });
    chartRef.current = chart;
    void document.fonts?.ready.then(() => { if (chartRef.current === chart) chart.resize(); });
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => chart.resize()) : null;
    observer?.observe(elementRef.current);
    return () => { observer?.disconnect(); chart.dispose(); chartRef.current = null; };
  }, [hasData]);

  useEffect(() => {
    chartRef.current?.setOption(climateChartOption(labels, series, showGrid, showPoints, getComputedStyle(elementRef.current ?? document.documentElement).fontFamily), true);
  }, [labels, series, showGrid, showPoints]);

  useImperativeHandle(ref, () => ({
    toPng: (captionLines = []) => {
      if (!chartRef.current) return null;
      const rendered = chartRef.current.getRenderedCanvas({ pixelRatio: 2, backgroundColor: "#ffffff" });
      if (!captionLines.length) return rendered.toDataURL("image/png");
      const output = document.createElement("canvas");
      output.width = rendered.width;
      const probe = document.createElement("canvas").getContext("2d");
      if (!probe) return null;
      const captionFont = getComputedStyle(elementRef.current ?? document.documentElement).fontFamily;
      probe.font = `24px ${captionFont}`;
      const lines: string[] = [];
      for (const caption of captionLines) {
        let line = "";
        for (const word of caption.split(/\s+/)) {
          const next = line ? `${line} ${word}` : word;
          if (line && probe.measureText(next).width > output.width - 56) { lines.push(line); line = word; }
          else line = next;
        }
        if (line) lines.push(line);
      }
      output.height = rendered.height + 32 + lines.length * 34;
      const context = output.getContext("2d");
      if (!context) return null;
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, output.width, output.height);
      context.drawImage(rendered, 0, 0);
      context.fillStyle = "#334155";
      context.font = `24px ${captionFont}`;
      lines.forEach((line, index) => context.fillText(line, 28, rendered.height + 40 + index * 34, output.width - 56));
      return output.toDataURL("image/png");
    },
  }), []);

  if (!hasData) return <div className="grid min-h-48 place-items-center rounded-2xl border border-dashed border-line bg-slate-50 p-6 text-center text-sm text-secondary">Biểu đồ sẽ xuất hiện khi bạn nhập số liệu hợp lệ.</div>;
  return <div className="min-w-0 rounded-2xl border border-line bg-white p-2 shadow-card sm:p-4">
    <div ref={elementRef} role="img" aria-label="Biểu đồ khí hậu: cột lượng mưa và đường nhiệt độ theo 12 tháng, hai trục tung riêng" className="h-[330px] w-full min-w-0 sm:h-[410px]" />
    <p className="sr-only">Cột đọc theo trục lượng mưa mm bên trái; đường đọc theo trục nhiệt độ °C bên phải. Bảng số liệu cùng trang cung cấp giá trị chính xác.</p>
  </div>;
});
MonthlySeriesChart.displayName = "MonthlySeriesChart";
