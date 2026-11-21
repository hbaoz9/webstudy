// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AtmosphereExplainer } from "./components/AtmosphereExplainer";
import { createAnnularCutFace, CUT_LENGTH, CUT_START } from "./utils/cutawayGeometry";
import { buildPlateScenes } from "./utils/plateTerrain";

describe("scientific visualization V3", () => {
  let root: Root;
  let host: HTMLDivElement;
  beforeEach(() => {
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  it("shows five curved atmosphere bands and lets keyboard-accessible layer buttons update selection", async () => {
    let selected = "troposphere";
    const render = async () => act(async () => root.render(<AtmosphereExplainer activeHotspotId={selected} onSelectHotspot={(id) => { selected = id; }} />));
    await render();
    expect(host.querySelectorAll("svg path[stroke-dasharray]")).toHaveLength(5);
    const layer = [...host.querySelectorAll("button")].find((button) => button.textContent?.includes("Tầng nhiệt"));
    expect(layer).toBeDefined();
    await act(async () => layer?.click());
    await render();
    expect(selected).toBe("thermosphere");
    expect(layer?.getAttribute("aria-pressed")).toBe("true");
    const focus = [...host.querySelectorAll("button")].find((button) => button.textContent?.includes("Tập trung tầng"));
    await act(async () => focus?.click());
    expect(host.textContent).toContain("Xem toàn cảnh");
  });

  it("seals both smooth radial cut faces at each layer's exact inner and outer radii", () => {
    for (const azimuth of [CUT_START, CUT_START + CUT_LENGTH]) {
      const geometry = createAnnularCutFace(1.75, 1.949, azimuth, 0xb47a80);
      const positions = geometry.getAttribute("position");
      const radii = Array.from({ length: positions.count }, (_, index) => Math.hypot(positions.getX(index), positions.getY(index), positions.getZ(index)));
      expect(Math.min(...radii)).toBeCloseTo(1.75, 5);
      expect(Math.max(...radii)).toBeCloseTo(1.949, 5);
      expect(geometry.index?.count).toBeGreaterThan(1000);
      geometry.dispose();
    }
  });

  it("builds separate continuous terrain for all three plate boundaries without box or cone mountains", () => {
    const rootGroup = new THREE.Group();
    const { scenes, moving } = buildPlateScenes(rootGroup, () => undefined);
    expect(Object.keys(scenes).sort()).toEqual(["convergent", "divergent", "transform"]);
    for (const mode of ["convergent", "divergent", "transform"] as const) {
      expect(moving[mode]).toHaveLength(2);
      const geometries: THREE.BufferGeometry[] = [];
      scenes[mode]?.traverse((object) => {
        if (object instanceof THREE.Mesh) geometries.push(object.geometry);
      });
      expect(geometries.length).toBeGreaterThan(5);
      expect(geometries.some((geometry) => geometry instanceof THREE.BoxGeometry)).toBe(false);
    }
    rootGroup.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line) object.geometry.dispose();
    });
  });
});
