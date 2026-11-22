export type BasemapStyle = "streets" | "light" | "terrain2d" | "terrain3d" | "hybrid";
export type MapPreset = "region" | "vietnam" | "hanoi" | "hoangLienSon" | "tayNguyen" | "mekongDelta";

export const MAP_PRESETS: Record<MapPreset, { label: string; center: [number, number]; zoom: number }> = {
  region: { label: "Đông Nam Á", center: [109.5, 12], zoom: 4.2 },
  vietnam: { label: "Việt Nam", center: [108.9, 16.2], zoom: 4.3 },
  hanoi: { label: "Hà Nội", center: [105.848068, 21.035273], zoom: 12 },
  hoangLienSon: { label: "Hoàng Liên Sơn", center: [103.8, 22.3], zoom: 9 },
  tayNguyen: { label: "Tây Nguyên", center: [108.2, 13.4], zoom: 8 },
  mekongDelta: { label: "Đồng bằng sông Cửu Long", center: [105.6, 10.2], zoom: 8 },
};

// TileJSON advertises XYZ, 512px WebP, Terrarium encoding and global bounds.
export const DEM_TILE_URL = "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp";
export const DEM_ATTRIBUTION = '<a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener noreferrer">© Mapterhorn · nguồn DEM</a>';
export const isTerrainStyle = (style: BasemapStyle) => style === "terrain2d" || style === "terrain3d";

export const mapTilerKey = (import.meta.env.VITE_MAPTILER_KEY ?? "").trim();

export function basemapUrl(style: BasemapStyle, key = mapTilerKey): string | null {
  if (style === "streets") return "https://tiles.openfreemap.org/styles/liberty";
  if (style === "light" || isTerrainStyle(style)) return "https://tiles.openfreemap.org/styles/positron";
  if (!key) return null;
  return `https://api.maptiler.com/maps/hybrid-v4/style.json?key=${encodeURIComponent(key)}`;
}
