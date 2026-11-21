// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { inflateSync } from "node:zlib";
import { SphereGeometry, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { earthTexturePixel, pointOnEarth } from "../src/features/lab3d/utils/earthCoordinates";

const png = readFileSync(resolve(process.cwd(), "public/textures/earth-natural-earth-110m.png"));
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
const idat: Buffer[] = [];
for (let offset = 8; offset < png.length;) {
  const length = png.readUInt32BE(offset);
  const name = png.toString("ascii", offset + 4, offset + 8);
  if (name === "IDAT") idat.push(png.subarray(offset + 8, offset + 8 + length));
  offset += 12 + length;
}
const pixels = inflateSync(Buffer.concat(idat));

function colorAt(latitude: number, longitude: number) {
  const { x, y } = earthTexturePixel(latitude, longitude, width, height);
  expect(pixels[y * (1 + width * 4)]).toBe(0); // PNG filter type 0
  const index = y * (1 + width * 4) + 1 + x * 4;
  return [...pixels.subarray(index, index + 3)];
}

describe("Natural Earth texture and globe coordinates", () => {
  it("uses the specified lightweight equirectangular dimensions", () => {
    expect([width, height]).toEqual([2048, 1024]);
    expect(png.length).toBeLessThan(100_000);
  });

  it.each([
    ["Vietnam", 16, 106],
    ["Europe", 50, 10],
    ["Africa", 0, 20],
    ["North America", 40, -100],
    ["South America", -15, -60],
    ["Australia", -25, 135],
  ])("places %s on land", (_name, latitude, longitude) => {
    const [red, green, blue] = colorAt(latitude as number, longitude as number);
    expect(green).toBeGreaterThan(red);
    expect(green).toBeGreaterThan(blue);
  });

  it.each([
    ["Pacific", 0, -150],
    ["Atlantic", 0, -30],
    ["west of date line", 0, 179],
    ["east of date line", 0, -179],
  ])("places %s in the ocean", (_name, latitude, longitude) => {
    const [red, green, blue] = colorAt(latitude as number, longitude as number);
    expect(blue).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(red);
  });

  it("renders Antarctica at the southern pole", () => {
    const [red, green, blue] = colorAt(-80, 0);
    expect(red).toBeGreaterThan(200);
    expect(green).toBeGreaterThan(200);
    expect(blue).toBeGreaterThan(200);
  });

  it("aligns the Vietnam marker with SphereGeometry UV plus the half-turn texture offset", () => {
    const marker = pointOnEarth(16, 106, 1.82);
    const target = new Vector3(marker.x, marker.y, marker.z).normalize();
    const geometry = new SphereGeometry(1.78, 112, 84);
    const positions = geometry.getAttribute("position");
    const uvs = geometry.getAttribute("uv");
    let bestIndex = 0;
    let bestDot = -1;
    for (let i = 0; i < positions.count; i++) {
      const dot = target.dot(new Vector3().fromBufferAttribute(positions, i).normalize());
      if (dot > bestDot) { bestDot = dot; bestIndex = i; }
    }
    const mapU = (uvs.getX(bestIndex) + 0.5) % 1;
    const mapV = 1 - uvs.getY(bestIndex);
    const image = earthTexturePixel(16, 106, width, height);
    expect(Math.abs(mapU - image.x / width)).toBeLessThan(0.01);
    expect(Math.abs(mapV - image.y / height)).toBeLessThan(0.01);
    geometry.dispose();
  });
});
