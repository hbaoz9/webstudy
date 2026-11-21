export const MONTHS = ["Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"] as const;

export type ClimateRow = { temperature: string; rainfall: string };
export type ClimateSummary = {
  meanTemperature: number;
  temperatureRange: number;
  totalRainfall: number;
  warmestMonth: number;
  coolestMonth: number;
  wettestMonth: number;
  driestMonth: number;
};

export const emptyClimateRows = (): ClimateRow[] => MONTHS.map(() => ({ temperature: "", rainfall: "" }));

export function parseClimateTable(input: string): { rows: ClimateRow[] } | { error: string } {
  const lines = input.trim().split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const data = lines[0]?.toLowerCase().includes("nhiệt") || lines[0]?.toLowerCase().includes("temperature") ? lines.slice(1) : lines;
  if (data.length !== 12) return { error: "Bảng cần đúng 12 dòng số liệu, mỗi dòng ứng với một tháng." };
  const rows: ClimateRow[] = [];
  for (const [index, line] of data.entries()) {
    const separator = line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",";
    const fields = line.split(separator).map((field) => field.trim());
    if (fields.length !== 2 && fields.length !== 3) return { error: `Dòng tháng ${index + 1} cần nhiệt độ và lượng mưa, ngăn bằng Tab hoặc dấu chấm phẩy.` };
    if (fields.length === 3 && !new RegExp(`^(?:${index + 1}|t${index + 1}|tháng\\s*${index + 1})$`, "i").test(fields[0])) {
      return { error: `Dòng ${index + 1} có nhãn tháng không đúng thứ tự.` };
    }
    const [temperature, rainfall] = fields.slice(-2);
    if (parseClimateValue(temperature, "temperature") === null || parseClimateValue(rainfall, "rainfall") === null) {
      return { error: `Dòng tháng ${index + 1} có giá trị không hợp lệ.` };
    }
    rows.push({ temperature, rainfall });
  }
  return { rows };
}

export function parseClimateValue(raw: string, kind: "temperature" | "rainfall"): number | null {
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw.trim())) return null;
  const value = Number(raw.trim().replace(",", "."));
  if (!Number.isFinite(value) || (kind === "rainfall" && value < 0)) return null;
  return value;
}

export function analyzeClimate(rows: ClimateRow[]): ClimateSummary | null {
  if (rows.length !== 12) return null;
  const temperatures = rows.map((row) => parseClimateValue(row.temperature, "temperature"));
  const rainfall = rows.map((row) => parseClimateValue(row.rainfall, "rainfall"));
  if (temperatures.some((value) => value === null) || rainfall.some((value) => value === null)) return null;
  const t = temperatures as number[];
  const r = rainfall as number[];
  return {
    meanTemperature: t.reduce((sum, value) => sum + value, 0) / 12,
    temperatureRange: Math.max(...t) - Math.min(...t),
    totalRainfall: r.reduce((sum, value) => sum + value, 0),
    warmestMonth: t.indexOf(Math.max(...t)),
    coolestMonth: t.indexOf(Math.min(...t)),
    wettestMonth: r.indexOf(Math.max(...r)),
    driestMonth: r.indexOf(Math.min(...r)),
  };
}
