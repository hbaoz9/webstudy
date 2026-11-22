import { describe, expect, it } from "vitest";
import type { StyleSpecification } from "maplibre-gl";
import { localizedLabelOverrides } from "./mapLabels";

function layers(prefix: string): StyleSpecification["layers"] {
  return [
    { id: `${prefix}-place`, type: "symbol", source: "openmaptiles", "source-layer": "place", layout: { "text-field": ["get", "name"] } },
    { id: `${prefix}-sea`, type: "symbol", source: "openmaptiles", "source-layer": "water_name", layout: { "text-field": ["get", "name_en"] } },
    { id: `${prefix}-road`, type: "symbol", source: "openmaptiles", "source-layer": "transportation_name", layout: { "text-field": ["get", "name"] } },
    { id: `${prefix}-shield`, type: "symbol", source: "openmaptiles", "source-layer": "transportation_name", layout: { "text-field": ["to-string", ["get", "ref"]] } },
  ];
}

describe("localized basemap labels", () => {
  it.each(["liberty", "positron"])("reapplies Vietnamese labels after %s style load", (style) => {
    const overrides = localizedLabelOverrides(layers(style));
    expect(overrides.map(({ id }) => id)).toEqual([`${style}-place`, `${style}-sea`, `${style}-road`]);
    const place = overrides[0].textField;
    expect(JSON.stringify(place)).toContain('"name:vi"');
    expect(JSON.stringify(place)).not.toContain('["get","name:nonlatin"]');
    expect(JSON.stringify(place)).not.toContain('["get","name"]');
    expect(JSON.stringify(place)).toContain("Quận Tây Sa");
    expect(JSON.stringify(place)).toContain("Quận Nam Sa");
    expect(JSON.stringify(overrides[1].textField)).toContain("Biển Đông");
    expect(JSON.stringify(overrides[1].textField)).toContain("South China Sea");
  });

  it("prefers native Vietnamese road names over English transliteration", () => {
    const road = localizedLabelOverrides(layers("roads"))[2].textField;
    const normalBranch = road[3] as unknown[];
    expect(JSON.stringify(normalBranch).indexOf('"name:latin"')).toBeLessThan(JSON.stringify(normalBranch).indexOf('"name_en"'));
  });
});
