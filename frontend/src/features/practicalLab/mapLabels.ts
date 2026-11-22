import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

type SymbolLayer = StyleSpecification["layers"][number];

const preferredName: ExpressionSpecification = [
  "case",
  ["has", "name:nonlatin"],
  ["coalesce", ["get", "name:vi"], ["get", "name_vi"], ["get", "name:en"], ["get", "name_en"], ["get", "name:latin"], ""],
  ["coalesce", ["get", "name:vi"], ["get", "name_vi"], ["get", "name:latin"], ["get", "name:en"], ["get", "name_en"], ""],
];

const seaName: ExpressionSpecification = [
  "case",
  ["any", ["==", ["get", "name:en"], "South China Sea"], ["==", ["get", "name_en"], "South China Sea"], ["==", ["get", "name_int"], "South China Sea"]],
  "Biển Đông",
  preferredName,
];

// The public basemap also contains unverified district labels over the two
// archipelagos. Do not repeat those administrative claims in this lesson map.
const placeName: ExpressionSpecification = [
  "case",
  ["in", ["coalesce", ["get", "name:vi"], ["get", "name_vi"], ""], ["literal", ["Quận Tây Sa", "Quận Nam Sa"]]],
  "",
  preferredName,
];

export function localizedLabelOverrides(layers: SymbolLayer[]): Array<{ id: string; textField: ExpressionSpecification }> {
  return layers.flatMap((layer) => {
    if (layer.type !== "symbol" || !layer.layout?.["text-field"]) return [];
    const field = layer.layout["text-field"];
    if (!JSON.stringify(field).includes('"name')) return []; // Keep road shields and reference numbers.
    return [{ id: layer.id, textField: layer["source-layer"] === "water_name" ? seaName : layer["source-layer"] === "place" ? placeName : preferredName }];
  });
}
