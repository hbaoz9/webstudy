export type MountainHeight = "low" | "medium" | "high";
export type Moisture = "low" | "medium" | "high";
export type WindDirection = "left" | "right";
export type Phase = 0 | 1 | 2 | 3;

export type OrographicSettings = {
  height: MountainHeight;
  moisture: Moisture;
  direction: WindDirection;
};

// Teaching heuristic only. These categories are not a weather forecast or measured thresholds.
export function describeOrographicConditions({ height, moisture, direction }: OrographicSettings) {
  const cloud = moisture === "high" || (moisture === "medium" && height !== "low");
  const rain = (moisture === "high" && height !== "low") || (moisture === "medium" && height === "high");
  const windward = direction === "right" ? "trái" : "phải";
  const leeward = direction === "right" ? "phải" : "trái";
  return {
    cloud,
    rain,
    windward,
    leeward,
    summary: rain
      ? `Không khí ẩm lên sườn ${windward}, lạnh đi và trong tình huống minh họa này có mưa. Sườn ${leeward} ở phía khuất gió khô hơn.`
      : cloud
        ? `Không khí lên sườn ${windward} có thể tạo mây, nhưng điều kiện minh họa chưa đủ để hiện mưa. Sườn ${leeward} ở phía khuất gió.`
        : `Không khí lên sườn ${windward} lạnh đi, nhưng độ ẩm minh họa chưa đủ để tạo mây và mưa. Sườn ${leeward} ở phía khuất gió.`,
  };
}

export const PHASES = [
  { title: "Không khí tiến đến núi", detail: "Gió đưa không khí về phía sườn đón gió." },
  { title: "Nâng lên và lạnh đi", detail: "Địa hình buộc khối khí đi lên; khi lên cao, không khí giãn nở và lạnh đi." },
  { title: "Mây và mưa có điều kiện", detail: "Nếu đủ ẩm và đủ lạnh, hơi nước ngưng tụ thành mây; mưa chỉ xuất hiện khi điều kiện phù hợp." },
  { title: "Hạ xuống ở sườn khuất gió", detail: "Không khí đi xuống, bị nén và ấm lên; phía khuất gió thường khô hơn trong tình huống này." },
] as const;

export function mountainPeak(height: MountainHeight) {
  return height === "low" ? 290 : height === "medium" ? 225 : 160;
}
