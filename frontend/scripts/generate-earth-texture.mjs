// Rebuilds the committed equirectangular texture offline with Node.js only.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const base = dirname(fileURLToPath(import.meta.url));
const source = resolve(base, "assets/ne_110m_land.geojson");
const destination = resolve(base, "../public/textures/earth-natural-earth-110m.png");
const width = 2048;
const height = 1024;
const earth = JSON.parse(await readFile(source, "utf8"));
const pixels = Buffer.alloc(width * height * 4);

function setPixel(x, y, color) {
  if (x < 0 || x >= width || y < 0 || y >= height) return;
  const index = (y * width + x) * 4;
  pixels[index] = color[0];
  pixels[index + 1] = color[1];
  pixels[index + 2] = color[2];
  pixels[index + 3] = 255;
}

for (let y = 0; y < height; y++) {
  const latitude = 90 - ((y + 0.5) * 180) / height;
  const polar = Math.min(1, Math.max(0, (Math.abs(latitude) - 50) / 40));
  const ocean = [Math.round(7 + 16 * polar), Math.round(88 + 25 * polar), Math.round(128 + 24 * polar)];
  for (let x = 0; x < width; x++) setPixel(x, y, ocean);
}

const project = ([longitude, latitude]) => [
  ((longitude + 180) / 360) * width,
  ((90 - latitude) / 180) * height,
];

for (const feature of earth.features) {
  const polygons = feature.geometry.type === "Polygon"
    ? [feature.geometry.coordinates]
    : feature.geometry.coordinates;
  for (const polygon of polygons) {
    const rings = polygon.map((ring) => ring.map(project));
    const antarctica = polygon.flat().every(([, latitude]) => latitude < -55);
    const fill = antarctica ? [232, 243, 237] : [77, 156, 103];
    const coast = antarctica ? [250, 253, 250] : [165, 214, 161];
    const minY = Math.max(0, Math.floor(Math.min(...rings.flat().map(([, y]) => y))));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(...rings.flat().map(([, y]) => y))));

    // Even-odd scanline fill handles islands and holes without runtime geometry.
    for (let y = minY; y <= maxY; y++) {
      const intersections = [];
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i++) {
          const [x1, y1] = ring[i];
          const [x2, y2] = ring[(i + 1) % ring.length];
          if ((y + 0.5 >= y1) !== (y + 0.5 >= y2)) {
            intersections.push(x1 + ((y + 0.5 - y1) * (x2 - x1)) / (y2 - y1));
          }
        }
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i + 1 < intersections.length; i += 2) {
        const start = Math.max(0, Math.ceil(intersections[i]));
        const end = Math.min(width, Math.ceil(intersections[i + 1]));
        for (let x = start; x < end; x++) setPixel(x, y, fill);
      }
    }

    // Thin coast stroke remains readable without a mesh per country.
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[(i + 1) % ring.length];
        const steps = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)));
        for (let step = 0; step <= steps; step++) {
          const t = steps === 0 ? 0 : step / steps;
          setPixel(Math.round(x1 + t * (x2 - x1)), Math.round(y1 + t * (y2 - y1)), coast);
        }
      }
    }
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crcInput = Buffer.concat([name, data]);
  let crc = 0xffffffff;
  for (const byte of crcInput) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, name, data, checksum]);
}
const scanlines = Buffer.alloc(height * (1 + width * 4));
for (let y = 0; y < height; y++) pixels.copy(scanlines, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
const header = Buffer.alloc(13);
header.writeUInt32BE(width, 0);
header.writeUInt32BE(height, 4);
header[8] = 8;
header[9] = 6;
await writeFile(destination, Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(scanlines, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]));
console.log(`Generated ${destination} from ${earth.features.length} Natural Earth features`);
