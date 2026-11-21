import type { ClimateRow } from "./climate";

export type ClimateStation = {
  id: string;
  name: string;
  location: string;
  period: string;
  source: string;
  sourceUrl: string;
  temperatureUnit: "°C";
  rainfallUnit: "mm";
  rows: ClimateRow[];
};

// QCVN 02:2022/BXD, Phụ lục A, trạm số 72 Hà Nội:
// Bảng A.2 (nhiệt độ không khí trung bình tháng) và A.25 (lượng mưa trung bình tháng).
// Quy chuẩn không ghi rõ các năm quan trắc dùng để tính hai hàng này.
export const CLIMATE_STATIONS: ClimateStation[] = [
  {
    id: "hanoi-qcvn-2022",
    name: "Trạm Hà Nội",
    location: "Hà Nội, Việt Nam",
    period: "Số liệu trung bình nhiều năm; quy chuẩn 2022 không nêu kỳ quan trắc cụ thể",
    source: "QCVN 02:2022/BXD, Phụ lục A, bảng A.2 và A.25, trạm số 72 Hà Nội",
    sourceUrl: "https://datafiles.chinhphu.vn/cpp/files/vbpq/2022/10/02-bxd.pdf",
    temperatureUnit: "°C",
    rainfallUnit: "mm",
    rows: [
      [16.6, 22.5], [17.7, 24.6], [20.3, 47.0], [24.2, 91.8],
      [27.6, 185.4], [29.3, 253.3], [29.4, 280.1], [28.7, 309.4],
      [27.7, 228.3], [25.3, 140.7], [21.9, 66.7], [18.3, 20.2],
    ].map(([temperature, rainfall]) => ({ temperature: String(temperature), rainfall: String(rainfall) })),
  },
];
