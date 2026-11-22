import { useEffect, useRef } from "react";
import { Map, NavigationControl, setWorkerUrl, type MapLayerMouseEvent } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection, Geometry } from "geojson";
import data from "./mapData.json";
import { basemapUrl, DEM_ATTRIBUTION, DEM_TILE_URL, isTerrainStyle, MAP_PRESETS, type BasemapStyle, type MapPreset } from "./mapStyles";
import { localizedLabelOverrides } from "./mapLabels";
import { archipelagoFeatures, VIETNAM_ARCHIPELAGOS } from "./vietnamArchipelagos";
import type { Coordinate } from "./mapMath";

setWorkerUrl(workerUrl);

type Kind = "point" | "line" | "area" | "archipelago";
type Selection = { id: string; name: string; kind: Kind; coordinate: Coordinate };
type Props = {
  style: BasemapStyle;
  layers: Record<"point" | "line" | "area", boolean>;
  focus: { id: string; coordinate: Coordinate } | null;
  preset: { id: number; name: MapPreset };
  onChoose: (selection: Selection) => void;
  onCursor: (coordinate: Coordinate | null) => void;
  onReady: () => void;
  onError: () => void;
  onTerrainStatus: (status: "loading" | "ready" | "error") => void;
};

const sourceIds = { point: "learning-places", line: "learning-river", area: "learning-countries" } as const;
const layerIds = { point: "learning-place-symbols", line: "learning-river-line", area: "learning-country-fill" } as const;
const archipelagoSourceId = "vietnam-archipelago-references";
const archipelagoPointLayerId = "vietnam-archipelago-points";
const archipelagoLabelLayerId = "vietnam-archipelago-labels";
const demSourceId = "mapterhorn-dem";
const terrainSourceId = "mapterhorn-terrain";
const hillshadeLayerId = "mapterhorn-hillshade";
const countryNames: Record<string, string> = { Vietnam: "Việt Nam", Laos: "Lào", Cambodia: "Campuchia", Thailand: "Thái Lan", Myanmar: "Myanmar", Malaysia: "Malaysia", Philippines: "Philippines", Indonesia: "Indonesia", Brunei: "Brunei", India: "Ấn Độ", China: "Trung Quốc", Bangladesh: "Bangladesh" };
const placeNames: Record<string, string> = { Hanoi: "Hà Nội", Bangkok: "Bangkok", Vientiane: "Viêng Chăn", "Phnom Penh": "Phnôm Pênh", Manila: "Manila", "Kuala Lumpur": "Kuala Lumpur", Jakarta: "Jakarta" };

function collection(features: Array<{ id: string; name: string; geometry: Geometry }>): FeatureCollection {
  return { type: "FeatureCollection", features: features.map((feature) => ({ type: "Feature", id: feature.id, properties: { id: feature.id, name: feature.name }, geometry: feature.geometry })) };
}

const countries = collection(data.countries.map((item) => ({ ...item, name: countryNames[item.name] ?? item.name, geometry: item.geometry as Geometry })));
const river = collection(data.rivers.map((item) => ({ ...item, name: "Sông Mê Công", geometry: item.geometry as Geometry })));
const places = collection(data.places.map((item) => ({ id: item.id, name: placeNames[item.name] ?? item.name, geometry: { type: "Point", coordinates: item.coordinates } })));

function moveToPreset(map: Map, name: MapPreset) {
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1200;
  if (name === "vietnam") map.fitBounds([[101, 5.5], [120, 25]], { padding: 26, duration });
  else { const target = MAP_PRESETS[name]; map.flyTo({ center: target.center, zoom: target.zoom, duration }); }
}

export default function MapLibreLearningMap({ style, layers, focus, preset, onChoose, onCursor, onReady, onError, onTerrainStatus }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const callbacksRef = useRef({ onChoose, onCursor, onReady, onError, onTerrainStatus });
  callbacksRef.current = { onChoose, onCursor, onReady, onError, onTerrainStatus };
  const initialStyle = useRef(style);
  const activeStyle = useRef(style);
  const initialLayers = useRef(layers);
  const pendingPreset = useRef(preset);
  pendingPreset.current = preset;
  const appliedPresetId = useRef(0);

  useEffect(() => {
    if (!containerRef.current) return;
    const url = basemapUrl(initialStyle.current);
    if (!url) { callbacksRef.current.onError(); return; }
    let loaded = false;
    let terrainTimer: number | undefined;
    const map = new Map({
      container: containerRef.current, style: url,
      center: MAP_PRESETS.region.center, zoom: MAP_PRESETS.region.zoom,
      minZoom: 3, maxZoom: 18, maxPitch: 0, dragRotate: false,
      attributionControl: {},
    });
    map.addControl(new NavigationControl({ showCompass: true }), "top-right");
    map.touchZoomRotate.disableRotation();
    mapRef.current = map;
    const placeArchipelagoLabels = () => {
      if (!map.getLayer(archipelagoLabelLayerId)) return;
      const compact = map.getContainer().clientWidth < 500;
      map.setLayoutProperty(archipelagoLabelLayerId, "text-anchor", compact ? "right" : "left");
      map.setLayoutProperty(archipelagoLabelLayerId, "text-offset", compact ? [-1.1, 0] : [1.1, 0]);
    };
    const resizeObserver = new ResizeObserver(() => { map.resize(); placeArchipelagoLabels(); });
    resizeObserver.observe(containerRef.current);
    const resizeFrame = requestAnimationFrame(() => map.resize());

    const addOverlays = () => {
      localizedLabelOverrides(map.getStyle().layers).forEach(({ id, textField }) => map.setLayoutProperty(id, "text-field", textField));
      const terrainMode = activeStyle.current;
      if (isTerrainStyle(terrainMode)) {
        callbacksRef.current.onTerrainStatus("loading");
        map.addSource(demSourceId, { type: "raster-dem", tiles: [DEM_TILE_URL], tileSize: 512, maxzoom: 12, encoding: "terrarium", attribution: DEM_ATTRIBUTION });
        const firstSymbol = map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
        map.addLayer({ id: hillshadeLayerId, type: "hillshade", source: demSourceId, paint: { "hillshade-exaggeration": 0.55, "hillshade-shadow-color": "#334155", "hillshade-highlight-color": "#fff7e3", "hillshade-accent-color": "#567566" } }, firstSymbol);
        if (terrainMode === "terrain3d") {
          map.addSource(terrainSourceId, { type: "raster-dem", tiles: [DEM_TILE_URL], tileSize: 512, maxzoom: 12, encoding: "terrarium" });
          map.setTerrain({ source: terrainSourceId, exaggeration: 1 });
        }
        window.clearTimeout(terrainTimer);
        terrainTimer = window.setTimeout(() => callbacksRef.current.onTerrainStatus("error"), 16000);
      }
      map.setMaxPitch(terrainMode === "terrain3d" ? 75 : 0);
      if (terrainMode === "terrain3d") { map.dragRotate.enable(); map.touchZoomRotate.enableRotation(); map.easeTo({ pitch: 55, duration: 700 }); }
      else { map.dragRotate.disable(); map.touchZoomRotate.disableRotation(); map.easeTo({ pitch: 0, bearing: 0, duration: 500 }); }
      if (!map.getSource(sourceIds.area)) map.addSource(sourceIds.area, { type: "geojson", data: countries });
      if (!map.getSource(sourceIds.line)) map.addSource(sourceIds.line, { type: "geojson", data: river });
      if (!map.getSource(sourceIds.point)) map.addSource(sourceIds.point, { type: "geojson", data: places });
      if (!map.getSource(archipelagoSourceId)) map.addSource(archipelagoSourceId, { type: "geojson", data: archipelagoFeatures });
      if (!map.getLayer(layerIds.area)) map.addLayer({ id: layerIds.area, type: "fill", source: sourceIds.area, maxzoom: 7, paint: { "fill-color": "#63b4a1", "fill-opacity": 0.18, "fill-outline-color": "#227e74" } });
      if (!map.getLayer(layerIds.line)) map.addLayer({ id: layerIds.line, type: "line", source: sourceIds.line, maxzoom: 9, paint: { "line-color": "#08799e", "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.5, 8, 3], "line-opacity": 0.8 } });
      if (!map.getLayer(layerIds.point)) map.addLayer({ id: layerIds.point, type: "circle", source: sourceIds.point, maxzoom: 11, paint: { "circle-color": "#075f83", "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 3.5, 10, 6], "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 } });
      if (!map.getLayer(archipelagoPointLayerId)) map.addLayer({ id: archipelagoPointLayerId, type: "circle", source: archipelagoSourceId, maxzoom: 9, paint: { "circle-color": "#ad5d26", "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 5, 9, 7], "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
      if (!map.getLayer(archipelagoLabelLayerId)) map.addLayer({ id: archipelagoLabelLayerId, type: "symbol", source: archipelagoSourceId, maxzoom: 9, layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Regular"], "text-size": ["interpolate", ["linear"], ["zoom"], 3, 11, 7, 13], "text-anchor": "left", "text-offset": [1.1, 0], "text-allow-overlap": true }, paint: { "text-color": "#744018", "text-halo-color": "#fff", "text-halo-width": 2 } });
      placeArchipelagoLabels();
      (Object.keys(layerIds) as Array<keyof typeof layerIds>).forEach((kind) => map.setLayoutProperty(layerIds[kind], "visibility", initialLayers.current[kind] ? "visible" : "none"));
      loaded = true;
      callbacksRef.current.onReady();
      if (pendingPreset.current.id > appliedPresetId.current) {
        appliedPresetId.current = pendingPreset.current.id;
        moveToPreset(map, pendingPreset.current.name);
      }
    };
    const choose = (kind: Kind, event: MapLayerMouseEvent) => {
      const properties = event.features?.[0]?.properties;
      if (!properties?.id) return;
      const coordinate: Coordinate = kind === "archipelago"
        ? VIETNAM_ARCHIPELAGOS.find((item) => item.id === properties.id)!.coordinate
        : kind === "point"
        ? data.places.find((place) => place.id === properties.id)!.coordinates as Coordinate
        : [event.lngLat.lng, event.lngLat.lat];
      callbacksRef.current.onChoose({ id: properties.id, name: properties.name, kind, coordinate });
    };
    const handleSourceData = (event: { sourceId?: string; isSourceLoaded?: boolean }) => {
      if ((event.sourceId === demSourceId || event.sourceId === terrainSourceId) && event.isSourceLoaded && map.isSourceLoaded(demSourceId) && (activeStyle.current !== "terrain3d" || map.isSourceLoaded(terrainSourceId))) { window.clearTimeout(terrainTimer); callbacksRef.current.onTerrainStatus("ready"); }
    };
    const handleOffline = () => callbacksRef.current.onError();
    map.on("style.load", addOverlays);
    map.on("error", (event) => {
      if (event.error.message.includes("mapterhorn.com")) { window.clearTimeout(terrainTimer); callbacksRef.current.onTerrainStatus("error"); }
      else if (!map.isStyleLoaded()) callbacksRef.current.onError();
    });
    map.on("sourcedata", handleSourceData);
    map.on("mousemove", (event) => callbacksRef.current.onCursor([event.lngLat.lng, event.lngLat.lat]));
    map.on("mouseout", () => callbacksRef.current.onCursor(null));
    (Object.keys(layerIds) as Array<keyof typeof layerIds>).forEach((kind) => map.on("click", layerIds[kind], (event) => choose(kind, event)));
    map.on("click", archipelagoPointLayerId, (event) => choose("archipelago", event));
    map.on("click", archipelagoLabelLayerId, (event) => choose("archipelago", event));
    window.addEventListener("offline", handleOffline);
    const timer = window.setTimeout(() => { if (!loaded) callbacksRef.current.onError(); }, 12000);
    return () => { window.clearTimeout(timer); window.clearTimeout(terrainTimer); window.removeEventListener("offline", handleOffline); cancelAnimationFrame(resizeFrame); resizeObserver.disconnect(); map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => { const map = mapRef.current; const url = basemapUrl(style); if (map && url && activeStyle.current !== style) { if (map.getTerrain()) map.setTerrain(null); activeStyle.current = style; map.setStyle(url); } }, [style]);
  useEffect(() => { const map = mapRef.current; if (!map) return; (Object.keys(layerIds) as Array<keyof typeof layerIds>).forEach((kind) => { if (map.getLayer(layerIds[kind])) map.setLayoutProperty(layerIds[kind], "visibility", layers[kind] ? "visible" : "none"); }); initialLayers.current = layers; }, [layers]);
  useEffect(() => { const map = mapRef.current; if (preset.id > appliedPresetId.current && map?.isStyleLoaded()) { appliedPresetId.current = preset.id; moveToPreset(map, preset.name); } }, [preset]);
  useEffect(() => { if (focus) { const map = mapRef.current; if (!map) return; const representative = VIETNAM_ARCHIPELAGOS.some((item) => item.id === focus.id); map.flyTo({ center: focus.coordinate, zoom: representative ? Math.min(Math.max(map.getZoom(), 6), 8) : Math.max(map.getZoom(), focus.id === "hanoi" ? 8 : 6), duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 800 }); } }, [focus]);

  return <div ref={containerRef} className="h-[360px] w-full bg-sky-100 sm:h-[520px]" aria-label="Bản đồ MapLibre tương tác" />;
}
