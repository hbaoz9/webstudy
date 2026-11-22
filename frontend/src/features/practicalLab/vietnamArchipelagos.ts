import type { FeatureCollection, Point } from "geojson";

// Geographic names and representative positions from Annex to Circular
// 33/2024/TT-BTNMT. These are NOT island positions or maritime boundaries.
// The source lists VN-2000 coordinates at 1:6,000,000. Their decimal degree
// values are used only for small-scale educational symbols, not precise survey.
export const ARCHIPELAGO_SOURCE = {
  title: "Danh mục địa danh các đảo, đá, bãi cạn, bãi ngầm và một số đối tượng địa lý khác trên vùng biển Việt Nam",
  regulation: "33/2024/TT-BTNMT",
  issued: "2024-12-15",
  accessed: "2026-11-21",
  url: "https://www.mae.gov.vn/noidung/Lists/VBQPPL/Attachments/514/1_DanhMuc_TT_DiaDanh_BanHanh.pdf",
  referenceMap: "https://vnsdi.mae.gov.vn/downloads/hcvn_9tr_2025.pdf",
  sourceDatum: "VN-2000",
  sourceScale: "1:6.000.000",
  precision: "Vị trí đại diện quần đảo, không phải tọa độ đảo riêng lẻ; chưa chuyển đổi trắc địa sang WGS84.",
  license: "Phụ lục văn bản quy phạm pháp luật; Điều 15 Luật Sở hữu trí tuệ loại trừ văn bản quy phạm pháp luật và số liệu khỏi bảo hộ quyền tác giả. Không suy ra quyền sao chép bản đồ PDF 2025.",
  rightsBasisUrl: "https://datafiles.chinhphu.vn/cpp/files/vbpq/2025/9/155-vbhn-vpqh.pdf",
  reuse: "Chỉ trích hai địa danh và số liệu tọa độ từ phụ lục văn bản quy phạm pháp luật; không sao chép hoặc số hóa hình học bản đồ PDF.",
} as const;

export const VIETNAM_ARCHIPELAGOS = [
  { id: "hoang-sa", name: "Quần đảo Hoàng Sa (Việt Nam)", sourceDms: "16°28′00″B, 112°13′30″Đ", coordinate: [112.225, 16.4666666667] as [number, number] },
  { id: "truong-sa", name: "Quần đảo Trường Sa (Việt Nam)", sourceDms: "08°48′30″B, 114°00′18″Đ", coordinate: [114.005, 8.8083333333] as [number, number] },
] as const;

export const archipelagoFeatures: FeatureCollection<Point> = {
  type: "FeatureCollection",
  features: VIETNAM_ARCHIPELAGOS.map(({ id, name, coordinate }) => ({
    type: "Feature", id, properties: { id, name, label: name },
    geometry: { type: "Point", coordinates: coordinate },
  })),
};
