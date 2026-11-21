/** Coordinates match Three.js SphereGeometry's phi direction and our equirectangular texture. */
export function pointOnEarth(latitude: number, longitude: number, radius: number) {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  return {
    x: -radius * Math.cos(lat) * Math.cos(lon),
    y: radius * Math.sin(lat),
    z: radius * Math.cos(lat) * Math.sin(lon),
  };
}

/** Pixel coordinates in an image spanning 180W..180E and 90N..90S. */
export function earthTexturePixel(latitude: number, longitude: number, width: number, height: number) {
  const normalizedLongitude = ((((longitude + 180) % 360) + 360) % 360) / 360;
  return {
    x: Math.floor(normalizedLongitude * width) % width,
    y: Math.min(height - 1, Math.max(0, Math.floor(((90 - latitude) / 180) * height))),
  };
}
