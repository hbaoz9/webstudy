import { describe, expect, it } from "vitest";
import { basemapUrl, DEM_ATTRIBUTION, DEM_TILE_URL, isTerrainStyle, MAP_PRESETS } from "./mapStyles";

describe("interactive map providers and camera presets", () => {
  it("uses documented OpenFreeMap vector styles without a key", () => {
    expect(basemapUrl("streets", "")).toBe("https://tiles.openfreemap.org/styles/liberty");
    expect(basemapUrl("light", "")).toBe("https://tiles.openfreemap.org/styles/positron");
  });

  it("does not call satellite tiles until an explicit MapTiler key is configured", () => {
    expect(basemapUrl("hybrid", "")).toBeNull();
    expect(basemapUrl("hybrid", "test key")).toBe("https://api.maptiler.com/maps/hybrid-v4/style.json?key=test%20key");
  });

  it("uses an open light basemap and the verified Terrarium DEM for terrain modes", () => {
    expect(basemapUrl("terrain2d", "")).toBe(basemapUrl("light", ""));
    expect(basemapUrl("terrain3d", "")).toBe(basemapUrl("light", ""));
    expect(isTerrainStyle("terrain2d")).toBe(true);
    expect(isTerrainStyle("terrain3d")).toBe(true);
    expect(isTerrainStyle("streets")).toBe(false);
    expect(DEM_TILE_URL).toBe("https://tiles.mapterhorn.com/{z}/{x}/{y}.webp");
    expect(DEM_ATTRIBUTION).toContain("mapterhorn.com/attribution");
  });

  it("moves from the region to Vietnam and a real Hanoi coordinate", () => {
    expect(MAP_PRESETS.region.zoom).toBeLessThan(MAP_PRESETS.vietnam.zoom);
    expect(MAP_PRESETS.vietnam.zoom).toBeLessThan(MAP_PRESETS.hanoi.zoom);
    expect(MAP_PRESETS.hanoi.center).toEqual([105.848068, 21.035273]);
    for (const name of ["hoangLienSon", "tayNguyen", "mekongDelta"] as const) {
      expect(MAP_PRESETS[name].zoom).toBeGreaterThan(MAP_PRESETS.vietnam.zoom);
      expect(MAP_PRESETS[name].center[0]).toBeGreaterThan(100);
      expect(MAP_PRESETS[name].center[0]).toBeLessThan(120);
    }
  });
});
