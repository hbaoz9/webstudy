export type Coordinate = [longitude: number, latitude: number];
export type ViewBox = { x: number; y: number; width: number; height: number };
export const MAP_WIDTH = 960;
export const MAP_HEIGHT = 620;
export const MAP_BOUNDS = { west: 82, east: 136, south: -10, north: 25 } as const;
export const INITIAL_VIEW: ViewBox = { x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT };

export function project([longitude, latitude]: Coordinate): [number, number] {
  return [
    (longitude - MAP_BOUNDS.west) / (MAP_BOUNDS.east - MAP_BOUNDS.west) * MAP_WIDTH,
    (MAP_BOUNDS.north - latitude) / (MAP_BOUNDS.north - MAP_BOUNDS.south) * MAP_HEIGHT,
  ];
}

export function unproject([x, y]: [number, number]): Coordinate {
  return [
    MAP_BOUNDS.west + x / MAP_WIDTH * (MAP_BOUNDS.east - MAP_BOUNDS.west),
    MAP_BOUNDS.north - y / MAP_HEIGHT * (MAP_BOUNDS.north - MAP_BOUNDS.south),
  ];
}

export function clampView(view: ViewBox): ViewBox {
  const width = Math.max(MAP_WIDTH / 5, Math.min(MAP_WIDTH, view.width));
  const height = width * MAP_HEIGHT / MAP_WIDTH;
  return {
    x: Math.max(0, Math.min(MAP_WIDTH - width, view.x)),
    y: Math.max(0, Math.min(MAP_HEIGHT - height, view.y)),
    width, height,
  };
}

export function zoomView(view: ViewBox, factor: number, anchor: [number, number]): ViewBox {
  const width = view.width / factor;
  const height = view.height / factor;
  const relativeX = (anchor[0] - view.x) / view.width;
  const relativeY = (anchor[1] - view.y) / view.height;
  return clampView({ x: anchor[0] - width * relativeX, y: anchor[1] - height * relativeY, width, height });
}

export function formatCoordinate([longitude, latitude]: Coordinate) {
  return `${Math.abs(latitude).toFixed(2)}°${latitude >= 0 ? "B" : "N"}, ${Math.abs(longitude).toFixed(2)}°${longitude >= 0 ? "Đ" : "T"}`;
}

export type Geometry =
  | { type: "Polygon"; coordinates: Coordinate[][] }
  | { type: "MultiPolygon"; coordinates: Coordinate[][][] }
  | { type: "LineString"; coordinates: Coordinate[] }
  | { type: "MultiLineString"; coordinates: Coordinate[][] };

function linePath(points: Coordinate[], close: boolean) {
  return points.map((point, index) => {
    const [x, y] = project(point);
    return `${index ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join(" ") + (close ? " Z" : "");
}

export function geometryPath(geometry: Geometry): string {
  if (geometry.type === "Polygon") return geometry.coordinates.map((ring) => linePath(ring, true)).join(" ");
  if (geometry.type === "MultiPolygon") return geometry.coordinates.flatMap((polygon) => polygon.map((ring) => linePath(ring, true))).join(" ");
  if (geometry.type === "LineString") return linePath(geometry.coordinates, false);
  return geometry.coordinates.map((line) => linePath(line, false)).join(" ");
}
